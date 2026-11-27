import { NextResponse } from "next/server";
import { ObjectId } from "mongodb";
import { auth } from "@/auth";
import { getDb } from "@/lib/mongodb";
import { getEventById } from "@/lib/events";
import { isWalkInRegistration } from "@/lib/event-registration";
import { getTicketPrice, requiresPayment, toPaise } from "@/lib/ticket-pricing";
import { uploadStudentIdPdf, validateStudentIdPdf } from "@/lib/cloudinary";
import { getOrCreateSessionId } from "@/lib/reservation-session";
import {
  extendReservationForPayment,
  getActiveReservationForSession,
} from "@/lib/reservations";
import { isNumericSpots } from "@/lib/format-spots";
import { createRazorpayOrder, getRazorpayKeyId } from "@/lib/razorpay";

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
      return NextResponse.json(
        { error: "You have already booked a slot for this event." },
        { status: 400 }
      );
    }

    const walkIn = isWalkInRegistration(event.spots);
    const price = getTicketPrice(ticketType, walkIn);

    if (!requiresPayment(price)) {
      return NextResponse.json({ skipPayment: true });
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

      const extended = await extendReservationForPayment(reservationId, browserSessionId, session.user.id);
      if (!extended) {
        return NextResponse.json(
          { error: "Your spot hold expired. Refresh the page to reserve again." },
          { status: 409 }
        );
      }
    }

    let studentIdUrl = null;
    let studentIdPublicId = null;

    if (ticketType === "student" && !walkIn) {
      const pdfError = validateStudentIdPdf(studentIdFile);
      if (pdfError) {
        return NextResponse.json({ error: pdfError }, { status: 400 });
      }

      if (
        !process.env.CLOUDINARY_CLOUD_NAME ||
        !process.env.CLOUDINARY_API_KEY ||
        !process.env.CLOUDINARY_API_SECRET
      ) {
        return NextResponse.json(
          { error: "File upload is not configured. Add Cloudinary env variables." },
          { status: 503 }
        );
      }

      const uploaded = await uploadStudentIdPdf(studentIdFile, session.user.id);
      studentIdUrl = uploaded.url;
      studentIdPublicId = uploaded.publicId;
    }

    const amountPaise = toPaise(price);
    if (amountPaise < 100) {
      return NextResponse.json(
        { error: "Minimum payment amount is ₹1." },
        { status: 400 }
      );
    }

    // Razorpay receipt max length is 40 characters
    const receipt = `bk_${Date.now().toString(36)}`.slice(0, 40);

    let order;
    try {
      order = await createRazorpayOrder({
        amountPaise,
        receipt,
        notes: {
          eventId,
          userId: session.user.id,
          ticketType,
          reservationId: reservationId ?? "",
        },
      });
    } catch (err) {
      console.error("Razorpay order error:", err);
      return NextResponse.json(
        { error: "Payment is not configured. Check Razorpay keys in .env.local." },
        { status: 503 }
      );
    }

    await db.collection("payments").insertOne({
      eventId: new ObjectId(eventId),
      eventTitle: event.title,
      userId: session.user.id,
      reservationId:
        reservationId && typeof reservationId === "string" ? reservationId : null,
      ticketType,
      amountInr: price,
      amountPaise,
      razorpayOrderId: order.id,
      razorpayPaymentId: null,
      studentIdUrl,
      studentIdPublicId,
      status: "created",
      bookingId: null,
      createdAt: new Date(),
      paidAt: null,
    });

    const keyId = getRazorpayKeyId();

    return NextResponse.json({
      keyId,
      orderId: order.id,
      amountPaise,
      currency: "INR",
      testMode: keyId.startsWith("rzp_test_"),
    });
  } catch (error) {
    console.error("Create order error:", error);
    return NextResponse.json({ error: "Could not start payment." }, { status: 500 });
  }
}
