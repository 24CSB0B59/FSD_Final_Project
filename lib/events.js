import { ObjectId } from "mongodb";
import { getDb } from "./mongodb";
import { reconcileEventSpots, releaseExpiredReservations } from "./reservations";
import { isWalkInRegistration } from "./event-registration";
import { EVENT_CATEGORIES } from "./event-constants";

export { EVENT_CATEGORIES };

const COLLECTION = "events";

function mapEvent(doc) {
  return {
    id: doc._id.toString(),
    title: doc.title,
    category: doc.category,
    date: doc.date,
    time: doc.time,
    location: doc.location,
    description: doc.description,
    spots: doc.spots,
    image: doc.image,
  };
}

export async function getEvents() {
  try {
    await releaseExpiredReservations();
  } catch (err) {
    console.error("Error releasing expired reservations in getEvents:", err);
  }

  const db = await getDb();
  const docs = await db.collection(COLLECTION).find({}).toArray();
  return docs.map(mapEvent);
}

export async function getEventById(id) {
  if (!id || !ObjectId.isValid(id)) {
    return null;
  }

  try {
    await reconcileEventSpots(id);
  } catch (err) {
    console.error("Error reconciling event spots in getEventById:", err);
  }

  const db = await getDb();
  const doc = await db.collection(COLLECTION).findOne({
    _id: new ObjectId(id),
  });

  if (!doc) {
    return null;
  }

  return mapEvent(doc);
}

export async function createEvent(eventData) {
  const {
    title,
    category = "Academic",
    date,
    time,
    location,
    description,
    spots,
    image,
  } = eventData;

  if (!title?.trim()) throw new Error("Event title is required.");
  if (!date?.trim()) throw new Error("Event date is required.");
  if (!time?.trim()) throw new Error("Event time is required.");
  if (!location?.trim()) throw new Error("Event location is required.");
  if (!description?.trim()) throw new Error("Event description is required.");

  let parsedSpots;
  if (typeof spots === "string" && isWalkInRegistration(spots)) {
    parsedSpots = "Walk-in registration";
  } else {
    const num = Number(spots);
    if (!Number.isFinite(num) || num < 0) {
      throw new Error("Spots must be a non-negative number or 'Walk-in registration'.");
    }
    parsedSpots = Math.floor(num);
  }

  const db = await getDb();
  const isNumeric = typeof parsedSpots === "number";
  const newEventDoc = {
    title: title.trim(),
    category: EVENT_CATEGORIES.includes(category) ? category : "Academic",
    date: date.trim(),
    time: time.trim(),
    location: location.trim(),
    description: description.trim(),
    spots: parsedSpots,
    totalSpots: isNumeric ? parsedSpots : null,
    image: image?.trim() || null,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  const result = await db.collection(COLLECTION).insertOne(newEventDoc);
  if (isNumeric) {
    await reconcileEventSpots(result.insertedId.toString());
  }
  return mapEvent({ _id: result.insertedId, ...newEventDoc });
}

export async function updateEvent(id, eventData) {
  if (!id || !ObjectId.isValid(id)) {
    throw new Error("Invalid event ID.");
  }

  const db = await getDb();
  const existing = await db.collection(COLLECTION).findOne({ _id: new ObjectId(id) });
  if (!existing) {
    throw new Error("Event not found.");
  }

  const updates = { updatedAt: new Date() };

  if (eventData.title !== undefined) {
    if (!eventData.title?.trim()) throw new Error("Title cannot be empty.");
    updates.title = eventData.title.trim();
  }

  if (eventData.category !== undefined) {
    updates.category = EVENT_CATEGORIES.includes(eventData.category)
      ? eventData.category
      : existing.category;
  }

  if (eventData.date !== undefined) {
    if (!eventData.date?.trim()) throw new Error("Date cannot be empty.");
    updates.date = eventData.date.trim();
  }

  if (eventData.time !== undefined) {
    if (!eventData.time?.trim()) throw new Error("Time cannot be empty.");
    updates.time = eventData.time.trim();
  }

  if (eventData.location !== undefined) {
    if (!eventData.location?.trim()) throw new Error("Location cannot be empty.");
    updates.location = eventData.location.trim();
  }

  if (eventData.description !== undefined) {
    if (!eventData.description?.trim()) throw new Error("Description cannot be empty.");
    updates.description = eventData.description.trim();
  }

  if (eventData.spots !== undefined) {
    if (typeof eventData.spots === "string" && isWalkInRegistration(eventData.spots)) {
      updates.spots = "Walk-in registration";
      updates.totalSpots = null;
    } else {
      const num = Number(eventData.spots);
      if (!Number.isFinite(num) || num < 0) {
        throw new Error("Spots must be a non-negative number or 'Walk-in registration'.");
      }
      const newTotal = Math.floor(num);
      updates.spots = newTotal;
      updates.totalSpots = newTotal;
    }
  }

  if (eventData.image !== undefined) {
    updates.image = eventData.image?.trim() || null;
  }

  await db.collection(COLLECTION).updateOne(
    { _id: new ObjectId(id) },
    { $set: updates }
  );

  await reconcileEventSpots(id);

  const updatedDoc = await db.collection(COLLECTION).findOne({ _id: new ObjectId(id) });
  return mapEvent(updatedDoc);
}

export async function deleteEvent(id) {
  if (!id || !ObjectId.isValid(id)) {
    throw new Error("Invalid event ID.");
  }

  const db = await getDb();
  const eventObjectId = new ObjectId(id);

  const existing = await db.collection(COLLECTION).findOne({ _id: eventObjectId });
  if (!existing) {
    throw new Error("Event not found.");
  }

  // Release any active reservation holds for this event
  await db.collection("reservations").updateMany(
    { eventId: eventObjectId, status: "active" },
    { $set: { status: "released", releasedAt: new Date() } }
  );

  // Delete the event document
  const deleteResult = await db.collection(COLLECTION).deleteOne({ _id: eventObjectId });

  return {
    deleted: deleteResult.deletedCount > 0,
    id,
    title: existing.title,
  };
}

export async function getAdminEventsWithStats() {
  await releaseExpiredReservations();

  const db = await getDb();
  const events = await db.collection(COLLECTION).find({}).sort({ createdAt: -1 }).toArray();

  const stats = await Promise.all(
    events.map(async (event) => {
      const bookingsCount = await db.collection("bookings").countDocuments({
        eventId: event._id,
        status: "confirmed",
      });

      const activeHoldsCount = await db.collection("reservations").countDocuments({
        eventId: event._id,
        status: "active",
        expiresAt: { $gt: new Date() },
      });

      const bookings = await db
        .collection("bookings")
        .find({ eventId: event._id, status: "confirmed" }, { projection: { price: 1 } })
        .toArray();

      const revenue = bookings.reduce((sum, b) => sum + (Number(b.price) || 0), 0);

      return {
        ...mapEvent(event),
        bookingsCount,
        activeHoldsCount,
        revenue,
      };
    })
  );

  return stats;
}
