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

  for (const reservation of expired) {
    await db.collection(RESERVATIONS).updateOne(
      { _id: reservation._id },
      { $set: { status: "expired" } }
    );
    await db.collection(EVENTS).updateOne(
      { _id: reservation.eventId },
      { $inc: { spots: 1 } }
    );
  }

  return expired.length;
}

export async function createReservation(eventId, sessionId, userId = null) {
  if (!ObjectId.isValid(eventId)) {
    throw new ReservationError("INVALID_EVENT", "Invalid event.");
  }

  await releaseExpiredReservations(eventId);

  const db = await getDb();
  const eventObjectId = new ObjectId(eventId);
  const now = new Date();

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

  if (event.spots < 1) {
    throw new ReservationError("NO_SPOTS", "No spots available.");
  }

  const expiresAt = new Date(Date.now() + getReservationTtlMs());

  const insertResult = await db.collection(RESERVATIONS).insertOne({
    eventId: eventObjectId,
    sessionId,
    userId: userId ?? null,
    status: "active",
    expiresAt,
    createdAt: now,
  });

  await db.collection(EVENTS).updateOne(
    { _id: eventObjectId, spots: { $gt: 0 } },
    { $inc: { spots: -1 } }
  );

  const updated = await db.collection(EVENTS).findOne({ _id: eventObjectId });

  return {
    reservationId: insertResult.insertedId.toString(),
    expiresAt: expiresAt.toISOString(),
    spots: updated?.spots ?? 0,
    renewed: true,
  };
}

export async function releaseReservation(reservationId, sessionId) {
  if (!ObjectId.isValid(reservationId)) {
    throw new ReservationError("INVALID", "Invalid reservation.");
  }

  const db = await getDb();
  const reservation = await db.collection(RESERVATIONS).findOne({
    _id: new ObjectId(reservationId),
    sessionId,
    status: "active",
  });

  if (!reservation) {
    return { released: false };
  }

  await db.collection(RESERVATIONS).updateOne(
    { _id: reservation._id },
    { $set: { status: "released" } }
  );

  await db.collection(EVENTS).updateOne(
    { _id: reservation.eventId },
    { $inc: { spots: 1 } }
  );

  const event = await db.collection(EVENTS).findOne({ _id: reservation.eventId });

  return {
    released: true,
    spots: event?.spots ?? null,
  };
}

export async function consumeReservation(reservationId, sessionId) {
  if (!ObjectId.isValid(reservationId)) {
    throw new ReservationError("INVALID", "Invalid reservation.");
  }

  const db = await getDb();
  const now = new Date();

  const reservation = await db.collection(RESERVATIONS).findOne({
    _id: new ObjectId(reservationId),
    sessionId,
    status: "active",
    expiresAt: { $gt: now },
  });

  if (!reservation) {
    throw new ReservationError("EXPIRED", "Your spot hold expired. Refresh and try again.");
  }

  await db.collection(RESERVATIONS).updateOne(
    { _id: reservation._id },
    { $set: { status: "consumed" } }
  );

  return { consumed: true };
}

const PAYMENT_HOLD_EXTENSION_MS = 10 * 60 * 1000;

export async function extendReservationForPayment(reservationId, sessionId) {
  if (!ObjectId.isValid(reservationId)) {
    return false;
  }

  const db = await getDb();
  const newExpiry = new Date(Date.now() + PAYMENT_HOLD_EXTENSION_MS);

  const result = await db.collection(RESERVATIONS).updateOne(
    {
      _id: new ObjectId(reservationId),
      sessionId,
      status: "active",
    },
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
