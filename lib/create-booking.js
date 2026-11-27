import { ObjectId } from "mongodb";
import { getDb } from "@/lib/mongodb";
import { getEventById } from "@/lib/events";
import { isWalkInRegistration } from "@/lib/event-registration";
import { getTicketPrice } from "@/lib/ticket-pricing";
import { uploadStudentIdPdf, validateStudentIdPdf } from "@/lib/cloudinary";
import {
  consumeReservation,
  rollbackConsumedReservation,
  reconcileEventSpots,
  ReservationError,
} from "@/lib/reservations";
import { isNumericSpots } from "@/lib/format-spots";
import { buildPassData, createQrImageUrl } from "@/lib/passes";

export async function createBooking({
  user,
  eventId,
  ticketType,
  browserSessionId,
  reservationId,
  studentIdFile = null,
  studentIdUrl: presetStudentIdUrl = null,
  studentIdPublicId: presetStudentIdPublicId = null,
  razorpayOrderId = null,
  razorpayPaymentId = null,
  allowGraceExpiry = false,
}) {
  const event = await getEventById(eventId);
  if (!event) {
    throw new BookingError("NOT_FOUND", "Event not found.");
  }

  const db = await getDb();
  const existingBooking = await db.collection("bookings").findOne({
    eventId: new ObjectId(eventId),
    userId: user.id,
    status: "confirmed",
  });
  if (existingBooking) {
    throw new BookingError("ALREADY_BOOKED", "You have already booked a slot for this event.");
  }

  const walkIn = isWalkInRegistration(event.spots);
  const price = getTicketPrice(ticketType, walkIn);

  if (walkIn) {
    return {
      bookingId: null,
      price: 0,
      isWalkIn: true,
      walkInOnly: true,
      pass: null,
    };
  }

  let studentIdUrl = presetStudentIdUrl;
  let studentIdPublicId = presetStudentIdPublicId;

  // Validate and upload PDF BEFORE consuming the reservation hold
  if (ticketType === "student" && !studentIdUrl) {
    const pdfError = validateStudentIdPdf(studentIdFile);
    if (pdfError) {
      throw new BookingError("INVALID_PDF", pdfError);
    }

    const uploaded = await uploadStudentIdPdf(studentIdFile, user.id);
    studentIdUrl = uploaded.url;
    studentIdPublicId = uploaded.publicId;
  }

  let resolvedReservationId = reservationId;

  if (isNumericSpots(event.spots)) {
    if (!resolvedReservationId) {
      throw new BookingError(
        "NO_HOLD",
        "Open the event page first to hold a spot before booking."
      );
    }

    try {
      await consumeReservation(
        resolvedReservationId,
        browserSessionId,
        eventId,
        user.id,
        allowGraceExpiry
      );
    } catch (err) {
      if (err instanceof ReservationError) {
        throw new BookingError("HOLD_EXPIRED", err.message);
      }
      throw err;
    }
  }

  const createdAt = new Date();
  const booking = {
    eventId: new ObjectId(eventId),
    eventTitle: event.title,
    userId: user.id,
    userName: user.name ?? null,
    userEmail: user.email ?? null,
    ticketType,
    price,
    isWalkIn: false,
    studentIdUrl,
    studentIdPublicId,
    reservationId: resolvedReservationId ?? null,
    razorpayOrderId,
    razorpayPaymentId,
    paymentStatus: price > 0 ? "paid" : "free",
    status: "confirmed",
    createdAt,
  };

  let result;
  try {
    result = await db.collection("bookings").insertOne(booking);
  } catch (err) {
    // If insertion failed, rollback consumed reservation so the spot isn't lost
    if (resolvedReservationId && isNumericSpots(event.spots)) {
      await rollbackConsumedReservation(resolvedReservationId);
    }
    if (err?.code === 11000) {
      throw new BookingError("ALREADY_BOOKED", "You have already booked a slot for this event.");
    }
    throw err;
  }

  const bookingId = result.insertedId.toString();
  const pass = buildPassData({
    bookingId,
    eventId,
    userId: user.id,
    ticketType,
    createdAt: createdAt.toISOString(),
  });

  await db.collection("bookings").updateOne(
    { _id: result.insertedId },
    {
      $set: {
        passId: pass.passId,
        passIssuedAt: new Date(pass.issuedAt),
        passSignature: pass.signature,
        passQrValue: pass.qrValue,
        passQrImageUrl: createQrImageUrl(pass.qrValue),
      },
    }
  );

  await reconcileEventSpots(eventId);

  return {
    bookingId,
    price,
    isWalkIn: false,
    walkInOnly: false,
    pass: {
      id: pass.passId,
      issuedAt: pass.issuedAt,
      qrValue: pass.qrValue,
      qrImageUrl: createQrImageUrl(pass.qrValue),
      eventTitle: event.title,
      ticketType,
      attendeeName: user.name ?? null,
      attendeeEmail: user.email ?? null,
    },
  };
}

export class BookingError extends Error {
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}
