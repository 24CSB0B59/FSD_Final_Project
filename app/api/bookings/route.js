import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { getDb } from "@/lib/mongodb";
import { ObjectId } from "mongodb";
import { getEventById } from "@/lib/events";
import { isWalkInRegistration } from "@/lib/event-registration";
import { getTicketPrice, requiresPayment } from "@/lib/ticket-pricing";
import { getOrCreateSessionId } from "@/lib/reservation-session";
import {
  getActiveReservationForSession,
} from "@/lib/reservations";
import { isNumericSpots } from "@/lib/format-spots";
import { createBooking, BookingError } from "@/lib/create-booking";

export async function POST(req) {
  try {
    const session = await auth();

    if (!session?.user?.id) {
      return NextResponse.json({ error: "Please log in to book a spot." }, { status: 401 });
    }

    const formData = await req.formData();
    const eventId = formData.get("eventId");
    const ticketType = formData.get("ticketType");
    const studentIdFile = formData.get("studentId");
    let reservationId = formData.get("reservationId");

    if (!eventId || typeof eventId !== "string") {
      return NextResponse.json({ error: "Event is required." }, { status: 400 });
    }

    if (ticketType !== "student" && ticketType !== "non-student") {
      return NextResponse.json({ error: "Invalid ticket type." }, { status: 400 });
    }

    const event = await getEventById(eventId);
    if (!event) {
      return NextResponse.json({ error: "Event not found." }, { status: 404 });
    }

    const db = await getDb();
    const existingBooking = await db.collection("bookings").findOne({
      eventId: new ObjectId(eventId),
      userId: session.user.id,
      status: "confirmed",
    });
    if (existingBooking) {
      return NextResponse.json({ error: "You have already booked a slot for this event." }, { status: 400 });
    }

    const walkIn = isWalkInRegistration(event.spots);
    const price = getTicketPrice(ticketType, walkIn);

    if (requiresPayment(price)) {
      return NextResponse.json(
        { error: "Payment required. Use Pay & book to complete checkout." },
        { status: 402 }
      );
    }

    const browserSessionId = await getOrCreateSessionId();

    if (isNumericSpots(event.spots) && !walkIn) {
      if (!reservationId || typeof reservationId !== "string") {
        const active = await getActiveReservationForSession(eventId, browserSessionId, session.user.id);
        if (active) {
          reservationId = active._id.toString();
        }
      }

      if (!reservationId) {
        return NextResponse.json(
          { error: "Open the event page first to hold a spot before booking." },
          { status: 400 }
        );
      }
    }

    let bookingResult;
    try {
      bookingResult = await createBooking({
        user: session.user,
        eventId,
        ticketType,
        browserSessionId,
        reservationId:
          reservationId && typeof reservationId === "string" ? reservationId : null,
        studentIdFile,
      });
    } catch (err) {
      if (err instanceof BookingError) {
        const status =
          err.code === "HOLD_EXPIRED" || err.code === "NO_HOLD"
            ? 409
            : err.code === "NOT_FOUND"
              ? 404
              : 400;
        return NextResponse.json({ error: err.message }, { status });
      }
      throw err;
    }

    return NextResponse.json(
      {
        message: bookingResult.walkInOnly
          ? "Walk-in event. No booking required."
          : "Booking confirmed",
        bookingId: bookingResult.bookingId,
        price: bookingResult.price,
        isWalkIn: bookingResult.isWalkIn,
        walkInOnly: bookingResult.walkInOnly ?? false,
        pass: bookingResult.pass ?? null,
      },
      { status: bookingResult.walkInOnly ? 200 : 201 }
    );
  } catch (error) {
    console.error("Booking error:", error);
    return NextResponse.json({ error: "Could not complete booking." }, { status: 500 });
  }
}
