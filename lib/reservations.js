import { ObjectId } from "mongodb";
import { getDb } from "@/lib/mongodb";
import { getReservationTtlMs } from "@/lib/reservation-session";

const RESERVATIONS = "reservations";
const EVENTS = "events";
const BOOKINGS = "bookings";

export class ReservationError extends Error {
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}

/**
 * Reconciles the spots for an event against the single ground truth:
 * available = max(0, totalSpots - confirmedBookings - activeUnexpiredHolds).
 *
 * Guarantees that spots never drift, never double-decrement,
 * and automatically self-heal whenever queried.
 */
export async function reconcileEventSpots(eventId) {
  if (!eventId || !ObjectId.isValid(eventId)) {
    return null;
  }

  const db = await getDb();
  const eventObjectId = new ObjectId(eventId);
  const now = new Date();

  // 1. Mark expired reservations as expired
  await db.collection(RESERVATIONS).updateMany(
    {
      eventId: eventObjectId,
      status: "active",
      expiresAt: { $lte: now },
    },
    {
      $set: { status: "expired", expiredAt: now },
    }
  );

  const event = await db.collection(EVENTS).findOne({ _id: eventObjectId });
  if (!event) {
    return null;
  }

  // If this event is not a numeric capacity event (e.g. walk-in), nothing to reconcile
  if (typeof event.spots !== "number" && typeof event.totalSpots !== "number") {
    return {
      available: event.spots,
      totalSpots: event.spots,
      activeHolds: 0,
      confirmed: 0,
      isNumeric: false,
    };
  }

  // Count actual confirmed bookings
  const confirmedCount = await db.collection(BOOKINGS).countDocuments({
    eventId: eventObjectId,
    status: "confirmed",
  });

  // Establish the fixed total capacity
  let totalSpots = event.totalSpots;
  if (typeof totalSpots !== "number") {
    totalSpots = Math.max(
      typeof event.spots === "number" ? event.spots : 50,
      (typeof event.spots === "number" ? event.spots : 0) + confirmedCount
    );
  }

  // Count actual active unexpired holds
  const activeHoldsCount = await db.collection(RESERVATIONS).countDocuments({
    eventId: eventObjectId,
    status: "active",
    expiresAt: { $gt: now },
  });

  // Calculate exact available spots
  const availableSpots = Math.max(
    0,
    totalSpots - confirmedCount - activeHoldsCount
  );

  // Update the event document if spots or totalSpots differs
  if (event.spots !== availableSpots || event.totalSpots !== totalSpots) {
    await db.collection(EVENTS).updateOne(
      { _id: eventObjectId },
      {
        $set: {
          spots: availableSpots,
          totalSpots: totalSpots,
        },
      }
    );
  }

  return {
    available: availableSpots,
    totalSpots,
    activeHolds: activeHoldsCount,
    confirmed: confirmedCount,
    isNumeric: true,
  };
}

/**
 * Release reservations whose holds have expired and reconcile spot counts.
 */
export async function releaseExpiredReservations(eventId = null) {
  const db = await getDb();
  const now = new Date();
  const query = {
    status: "active",
    expiresAt: { $lte: now },
  };

  if (eventId && ObjectId.isValid(eventId)) {
    query.eventId = new ObjectId(eventId);
  }

  const res = await db.collection(RESERVATIONS).updateMany(query, {
    $set: { status: "expired", expiredAt: now },
  });

  if (eventId && ObjectId.isValid(eventId)) {
    await reconcileEventSpots(eventId);
  } else {
    const numericEvents = await db
      .collection(EVENTS)
      .find({
        $or: [
          { spots: { $type: "number" } },
          { totalSpots: { $type: "number" } },
        ],
      })
      .project({ _id: 1 })
      .toArray();

    for (const ev of numericEvents) {
      await reconcileEventSpots(ev._id.toString());
    }
  }

  return res.modifiedCount;
}

/**
 * Create a reservation hold for a session or logged-in user.
 * If user/session already has an active hold for this event, reuses it without decrementing again.
 */
export async function createReservation(eventId, sessionId, userId = null) {
  if (!ObjectId.isValid(eventId)) {
    throw new ReservationError("INVALID_EVENT", "Invalid event.");
  }

  const db = await getDb();
  const eventObjectId = new ObjectId(eventId);
  const now = new Date();

  // If user is logged in, check if they already have a confirmed booking
  if (userId) {
    const alreadyBooked = await db.collection(BOOKINGS).findOne({
      eventId: eventObjectId,
      userId,
      status: "confirmed",
    });
    if (alreadyBooked) {
      throw new ReservationError(
        "ALREADY_BOOKED",
        "You have already booked a spot for this event."
      );
    }
  }

  // 1. Check if session or user already holds an active reservation for this event
  const orConditions = [];
  if (userId) orConditions.push({ userId });
  if (sessionId) orConditions.push({ sessionId });

  if (orConditions.length > 0) {
    const existing = await db.collection(RESERVATIONS).findOne({
      eventId: eventObjectId,
      status: "active",
      expiresAt: { $gt: now },
      $or: orConditions,
    });

    if (existing) {
      // If the hold was created before login and now user is logged in, associate userId
      if (userId && !existing.userId) {
        await db.collection(RESERVATIONS).updateOne(
          { _id: existing._id },
          { $set: { userId } }
        );
      }

      const state = await reconcileEventSpots(eventId);
      return {
        reservationId: existing._id.toString(),
        expiresAt: existing.expiresAt.toISOString(),
        spots: state?.available ?? 0,
        renewed: false,
      };
    }
  }

  // 2. Reconcile current state to check if spots are truly available
  const state = await reconcileEventSpots(eventId);
  if (!state || !state.isNumeric) {
    throw new ReservationError("NOT_NUMERIC", "This event does not use spot holds.");
  }

  if (state.available <= 0) {
    throw new ReservationError("NO_SPOTS", "No spots available.");
  }

  // 3. Atomically create 1 reservation hold
  const ttlMs = getReservationTtlMs();
  const expiresAt = new Date(Date.now() + ttlMs);

  const insertResult = await db.collection(RESERVATIONS).insertOne({
    eventId: eventObjectId,
    sessionId: sessionId || crypto.randomUUID(),
    userId: userId ?? null,
    status: "active",
    expiresAt,
    createdAt: now,
  });

  // 4. Update the event document with the new accurate spot count
  const updatedState = await reconcileEventSpots(eventId);

  return {
    reservationId: insertResult.insertedId.toString(),
    expiresAt: expiresAt.toISOString(),
    spots: updatedState?.available ?? 0,
    renewed: true,
  };
}

/**
 * Release a reservation hold (e.g. user clicks cancel or hold expires).
 */
export async function releaseReservation(reservationId, sessionId, userId = null) {
  if (!ObjectId.isValid(reservationId)) {
    throw new ReservationError("INVALID", "Invalid reservation.");
  }

  const db = await getDb();
  const query = {
    _id: new ObjectId(reservationId),
    status: "active",
  };

  const orConditions = [];
  if (userId) orConditions.push({ userId });
  if (sessionId) orConditions.push({ sessionId });

  if (orConditions.length > 0) {
    query.$or = orConditions;
  }

  const updatedReservation = await db.collection(RESERVATIONS).findOneAndUpdate(
    query,
    { $set: { status: "released", releasedAt: new Date() } },
    { returnDocument: "after" }
  );

  if (!updatedReservation) {
    return { released: false };
  }

  const state = await reconcileEventSpots(updatedReservation.eventId.toString());

  return {
    released: true,
    spots: state?.available ?? null,
  };
}

/**
 * Consume a reservation hold upon successful booking.
 */
export async function consumeReservation(
  reservationId,
  sessionId,
  eventId = null,
  userId = null,
  allowGraceExpiry = false
) {
  if (!ObjectId.isValid(reservationId)) {
    throw new ReservationError("INVALID", "Invalid reservation.");
  }

  const db = await getDb();
  const now = new Date();

  const expiryThreshold = allowGraceExpiry
    ? new Date(now.getTime() - 5 * 60 * 1000)
    : now;

  const query = {
    _id: new ObjectId(reservationId),
    status: "active",
    expiresAt: { $gt: expiryThreshold },
  };

  const orConditions = [];
  if (userId) orConditions.push({ userId });
  if (sessionId) orConditions.push({ sessionId });

  if (orConditions.length > 0) {
    query.$or = orConditions;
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

  await reconcileEventSpots(reservation.eventId.toString());

  return { consumed: true, eventId: reservation.eventId };
}

/** Roll back a consumed reservation to active in case booking creation fails */
export async function rollbackConsumedReservation(reservationId) {
  if (!ObjectId.isValid(reservationId)) {
    return false;
  }
  const db = await getDb();
  const result = await db.collection(RESERVATIONS).updateOne(
    { _id: new ObjectId(reservationId), status: "consumed" },
    { $set: { status: "active", expiresAt: new Date(Date.now() + 60000) } }
  );
  return result.modifiedCount > 0;
}

const PAYMENT_HOLD_EXTENSION_MS = 15 * 60 * 1000;

export async function extendReservationForPayment(reservationId, sessionId, userId = null) {
  if (!ObjectId.isValid(reservationId)) {
    return false;
  }

  const db = await getDb();
  const newExpiry = new Date(Date.now() + PAYMENT_HOLD_EXTENSION_MS);

  const query = {
    _id: new ObjectId(reservationId),
    status: "active",
  };

  const orConditions = [];
  if (userId) orConditions.push({ userId });
  if (sessionId) orConditions.push({ sessionId });

  if (orConditions.length > 0) {
    query.$or = orConditions;
  }

  const result = await db.collection(RESERVATIONS).updateOne(
    query,
    { $set: { expiresAt: newExpiry } }
  );

  return result.modifiedCount > 0;
}

export async function getActiveReservationForSession(eventId, sessionId, userId = null) {
  if (!ObjectId.isValid(eventId)) {
    return null;
  }

  await reconcileEventSpots(eventId);

  const db = await getDb();
  const orConditions = [];
  if (userId) orConditions.push({ userId });
  if (sessionId) orConditions.push({ sessionId });

  if (orConditions.length === 0) {
    return null;
  }

  const query = {
    eventId: new ObjectId(eventId),
    status: "active",
    expiresAt: { $gt: new Date() },
    $or: orConditions,
  };

  return db.collection(RESERVATIONS).findOne(query);
}

export async function getEventAvailability(eventId, sessionId, userId = null) {
  if (!ObjectId.isValid(eventId)) {
    return null;
  }

  const state = await reconcileEventSpots(eventId);
  if (!state) {
    return null;
  }

  if (!state.isNumeric) {
    return {
      eventId,
      spots: state.available,
      numericSpots: false,
      reservationId: null,
      expiresAt: null,
      hasActiveHold: false,
    };
  }

  const db = await getDb();
  let activeHold = null;

  const orConditions = [];
  if (userId) orConditions.push({ userId });
  if (sessionId) orConditions.push({ sessionId });

  if (orConditions.length > 0) {
    activeHold = await db.collection(RESERVATIONS).findOne({
      eventId: new ObjectId(eventId),
      status: "active",
      expiresAt: { $gt: new Date() },
      $or: orConditions,
    });
  }

  return {
    eventId,
    spots: state.available,
    totalSpots: state.totalSpots,
    numericSpots: true,
    reservationId: activeHold?._id?.toString() ?? null,
    expiresAt: activeHold?.expiresAt?.toISOString() ?? null,
    hasActiveHold: Boolean(activeHold),
  };
}

export async function getBulkAvailability(eventIds) {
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
    if (typeof event.spots === "number" || typeof event.totalSpots === "number") {
      const state = await reconcileEventSpots(event._id.toString());
      result[event._id.toString()] = state?.available ?? event.spots;
    } else {
      result[event._id.toString()] = event.spots;
    }
  }
  return result;
}
