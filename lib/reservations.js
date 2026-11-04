import { ObjectId } from "mongodb";
import { getDb } from "@/lib/mongodb";
import { getReservationTtlMs } from "@/lib/reservation-session";

const RESERVATIONS = "reservations";
const EVENTS = "events";

export class ReservationError extends Error {
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}

/**
 * Release reservations whose holds have expired.
 * Uses atomic conditional update so concurrent runs never double-increment event spots.
 */
export async function releaseExpiredReservations(eventId = null) {
  const db = await getDb();
  const query = {
    status: "active",
    expiresAt: { $lte: new Date() },
  };

  if (eventId && ObjectId.isValid(eventId)) {
    query.eventId = new ObjectId(eventId);
  }

  const expired = await db.collection(RESERVATIONS).find(query).toArray();
  let releasedCount = 0;

  for (const reservation of expired) {
    // Atomic status transition: only the process that changes 'active' -> 'expired'
    // will increment the spots on the event.
    const res = await db.collection(RESERVATIONS).updateOne(
      { _id: reservation._id, status: "active" },
      { $set: { status: "expired", expiredAt: new Date() } }
    );

    if (res.modifiedCount > 0) {
      await db.collection(EVENTS).updateOne(
        { _id: reservation.eventId },
        { $inc: { spots: 1 } }
      );
      releasedCount++;
    }
  }

  return releasedCount;
}

/**
 * Create a reservation hold for a session.
 * Uses atomic findOneAndUpdate on the events collection to guarantee race-free concurrency:
 * Spots can never fall below 0 and only 1 user can claim the last spot even with concurrent requests.
 */
export async function createReservation(eventId, sessionId, userId = null) {
  if (!ObjectId.isValid(eventId)) {
    throw new ReservationError("INVALID_EVENT", "Invalid event.");
  }

  await releaseExpiredReservations(eventId);

  const db = await getDb();
  const eventObjectId = new ObjectId(eventId);
  const now = new Date();

  // If user is logged in, check if they already have a confirmed booking
  if (userId) {
    const alreadyBooked = await db.collection("bookings").findOne({
      eventId: eventObjectId,
      userId,
      status: "confirmed",
    });
    if (alreadyBooked) {
      throw new ReservationError("ALREADY_BOOKED", "You have already booked a spot for this event.");
    }
  }

  // Check if session already holds an active reservation for this event
  const existing = await db.collection(RESERVATIONS).findOne({
    eventId: eventObjectId,
    sessionId,
    status: "active",
    expiresAt: { $gt: now },
  });

  const event = await db.collection(EVENTS).findOne({ _id: eventObjectId });

  if (!event) {
    throw new ReservationError("NOT_FOUND", "Event not found.");
  }

  if (typeof event.spots !== "number") {
    throw new ReservationError("NOT_NUMERIC", "This event does not use spot holds.");
  }

  if (existing) {
    return {
      reservationId: existing._id.toString(),
      expiresAt: existing.expiresAt.toISOString(),
      spots: event.spots,
      renewed: false,
    };
  }

  // Atomically decrement spot ONLY IF spots > 0
  const updatedEvent = await db.collection(EVENTS).findOneAndUpdate(
    { _id: eventObjectId, spots: { $gt: 0 } },
    { $inc: { spots: -1 } },
    { returnDocument: "after" }
  );

  if (!updatedEvent) {
    throw new ReservationError("NO_SPOTS", "No spots available.");
  }

  const expiresAt = new Date(Date.now() + getReservationTtlMs());

  try {
    const insertResult = await db.collection(RESERVATIONS).insertOne({
      eventId: eventObjectId,
      sessionId,
      userId: userId ?? null,
      status: "active",
      expiresAt,
      createdAt: now,
    });

    return {
      reservationId: insertResult.insertedId.toString(),
      expiresAt: expiresAt.toISOString(),
      spots: updatedEvent.spots,
      renewed: true,
    };
  } catch (err) {
    // If inserting reservation document fails, rollback the decremented spot atomically
    await db.collection(EVENTS).updateOne(
      { _id: eventObjectId },
      { $inc: { spots: 1 } }
    );
    throw err;
  }
}

/**
 * Release a reservation hold (e.g. user navigates away or timer expires).
 * Atomically transitions status to 'released' and restores 1 spot.
 */
export async function releaseReservation(reservationId, sessionId) {
  if (!ObjectId.isValid(reservationId)) {
    throw new ReservationError("INVALID", "Invalid reservation.");
  }

  const db = await getDb();
  const query = {
    _id: new ObjectId(reservationId),
    status: "active",
  };
  if (sessionId) {
    query.sessionId = sessionId;
  }

  const updatedReservation = await db.collection(RESERVATIONS).findOneAndUpdate(
    query,
    { $set: { status: "released", releasedAt: new Date() } },
    { returnDocument: "after" }
  );

  if (!updatedReservation) {
    return { released: false };
  }

  const updatedEvent = await db.collection(EVENTS).findOneAndUpdate(
    { _id: updatedReservation.eventId },
    { $inc: { spots: 1 } },
    { returnDocument: "after" }
  );

  return {
    released: true,
    spots: updatedEvent?.spots ?? null,
  };
}

/**
 * Consume a reservation hold upon successful booking.
 * Atomically transitions status to 'consumed' so it cannot be double-consumed or expired.
 */
export async function consumeReservation(reservationId, sessionId, eventId = null) {
  if (!ObjectId.isValid(reservationId)) {
    throw new ReservationError("INVALID", "Invalid reservation.");
  }

  const db = await getDb();
  const now = new Date();

  const query = {
    _id: new ObjectId(reservationId),
    status: "active",
    expiresAt: { $gt: now },
  };
  if (sessionId) {
    query.sessionId = sessionId;
  }
  if (eventId && ObjectId.isValid(eventId)) {
    query.eventId = new ObjectId(eventId);
  }

  const reservation = await db.collection(RESERVATIONS).findOneAndUpdate(
    query,
    { $set: { status: "consumed", consumedAt: now } },
    { returnDocument: "after" }
  );

  if (!reservation) {
    throw new ReservationError("EXPIRED", "Your spot hold expired. Refresh and try again.");
  }

  return { consumed: true, eventId: reservation.eventId };
}

const PAYMENT_HOLD_EXTENSION_MS = 10 * 60 * 1000;

export async function extendReservationForPayment(reservationId, sessionId) {
  if (!ObjectId.isValid(reservationId)) {
    return false;
  }

  const db = await getDb();
  const newExpiry = new Date(Date.now() + PAYMENT_HOLD_EXTENSION_MS);

  const query = {
    _id: new ObjectId(reservationId),
    status: "active",
    expiresAt: { $gt: new Date() }, // only extend if hold hasn't expired yet
  };
  if (sessionId) {
    query.sessionId = sessionId;
  }

  const result = await db.collection(RESERVATIONS).updateOne(
    query,
    { $set: { expiresAt: newExpiry } }
  );

  return result.modifiedCount > 0;
}

export async function getActiveReservationForSession(eventId, sessionId) {
  if (!ObjectId.isValid(eventId)) {
    return null;
  }

  await releaseExpiredReservations(eventId);

  const db = await getDb();
  return db.collection(RESERVATIONS).findOne({
    eventId: new ObjectId(eventId),
    sessionId,
    status: "active",
    expiresAt: { $gt: new Date() },
  });
}

export async function getEventAvailability(eventId, sessionId) {
  if (!ObjectId.isValid(eventId)) {
    return null;
  }

  await releaseExpiredReservations(eventId);

  const db = await getDb();
  const event = await db.collection(EVENTS).findOne({ _id: new ObjectId(eventId) });

  if (!event) {
    return null;
  }

  const numericSpots = typeof event.spots === "number";
  let activeHold = null;

  if (sessionId && numericSpots) {
    activeHold = await db.collection(RESERVATIONS).findOne({
      eventId: event._id,
      sessionId,
      status: "active",
      expiresAt: { $gt: new Date() },
    });
  }

  return {
    eventId: event._id.toString(),
    spots: event.spots,
    numericSpots,
    reservationId: activeHold?._id?.toString() ?? null,
    expiresAt: activeHold?.expiresAt?.toISOString() ?? null,
    hasActiveHold: Boolean(activeHold),
  };
}

export async function getBulkAvailability(eventIds) {
  await releaseExpiredReservations();

  const db = await getDb();
  const validIds = eventIds.filter((id) => ObjectId.isValid(id)).map((id) => new ObjectId(id));

  if (validIds.length === 0) {
    return {};
  }

  const events = await db
    .collection(EVENTS)
    .find({ _id: { $in: validIds } })
    .toArray();

  const result = {};
  for (const event of events) {
    result[event._id.toString()] = event.spots;
  }
  return result;
}
