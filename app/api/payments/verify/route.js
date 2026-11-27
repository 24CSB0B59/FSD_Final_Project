import { NextResponse } from "next/server";
import { ObjectId } from "mongodb";
import { auth } from "@/auth";
import { getDb } from "@/lib/mongodb";
import { verifyRazorpaySignature } from "@/lib/razorpay";
import { createBooking, BookingError } from "@/lib/create-booking";
import { getOrCreateSessionId } from "@/lib/reservation-session";

async function getPassFromBooking(db, bookingId) {
  if (!bookingId || !ObjectId.isValid(bookingId)) {
    return null;
  }
  const booking = await db.collection("bookings").findOne(
    { _id: new ObjectId(bookingId) },
    {
      projection: {
        passId: 1,
        passIssuedAt: 1,
        passQrValue: 1,
        passQrImageUrl: 1,
      },
    }
  );
  if (!booking?.passId) {
    return null;
  }
  return {
    id: booking.passId,
    issuedAt: booking.passIssuedAt?.toISOString?.() ?? null,
    qrValue: booking.passQrValue ?? null,
    qrImageUrl: booking.passQrImageUrl ?? null,
  };
}

export async function POST(req) {
  try {
    const session = await auth();

    if (!session?.user?.id) {
      return NextResponse.json({ error: "Please log in." }, { status: 401 });
    }

    const body = await req.json();
    const orderId = body.razorpay_order_id;
    const paymentId = body.razorpay_payment_id;
    const signature = body.razorpay_signature;
    const eventId = body.eventId;
    const ticketType = body.ticketType;
    const reservationId = body.reservationId ?? null;

    if (!orderId || !paymentId || !signature) {
      return NextResponse.json(
        { status: "failed", error: "Missing payment details." },
        { status: 400 }
      );
    }

    if (!eventId || (ticketType !== "student" && ticketType !== "non-student")) {
      return NextResponse.json(
        { status: "failed", error: "Invalid booking details." },
        { status: 400 }
      );
    }

    const valid = verifyRazorpaySignature({
      orderId,
      paymentId,
      signature,
    });

    if (!valid) {
      return NextResponse.json(
        { status: "failed", error: "Payment verification failed." },
        { status: 400 }
      );
    }

    const db = await getDb();
    const payment = await db.collection("payments").findOne({
      razorpayOrderId: orderId,
      userId: session.user.id,
    });

    if (!payment) {
      return NextResponse.json(
        { status: "failed", error: "Payment record not found." },
        { status: 404 }
      );
    }

    if (payment.status === "paid" && payment.bookingId) {
      const pass = await getPassFromBooking(db, payment.bookingId.toString());
      return NextResponse.json({
        status: "success",
        bookingId: payment.bookingId.toString(),
        price: payment.amountInr,
        isWalkIn: false,
        walkInOnly: false,
        pass,
      });
    }

    if (payment.status !== "created") {
      return NextResponse.json(
        { status: "failed", error: "This payment was already processed." },
        { status: 409 }
      );
    }

    if (payment.eventId.toString() !== eventId || payment.ticketType !== ticketType) {
      return NextResponse.json(
        { status: "failed", error: "Booking details do not match payment." },
        { status: 400 }
      );
    }

    const browserSessionId = await getOrCreateSessionId();
    const resolvedReservationId =
      reservationId || payment.reservationId?.toString() || null;

    let bookingResult;
    try {
      bookingResult = await createBooking({
        user: session.user,
        eventId,
        ticketType,
        browserSessionId,
        reservationId: resolvedReservationId,
        studentIdUrl: payment.studentIdUrl,
        studentIdPublicId: payment.studentIdPublicId,
        razorpayOrderId: orderId,
        razorpayPaymentId: paymentId,
        allowGraceExpiry: true, // Payment succeeded, grace period for hold consumption
      });
    } catch (err) {
      if (err instanceof BookingError) {
        const status =
          err.code === "HOLD_EXPIRED" || err.code === "NO_HOLD" ? 409 : 400;
        return NextResponse.json({ status: "failed", error: err.message }, { status });
      }
      throw err;
    }

    await db.collection("payments").updateOne(
      { razorpayOrderId: orderId },
      {
        $set: {
          status: "paid",
          razorpayPaymentId: paymentId,
          bookingId: bookingResult.bookingId,
          paidAt: new Date(),
        },
      }
    );

    return NextResponse.json({
      status: "success",
      bookingId: bookingResult.bookingId,
      price: bookingResult.price,
      isWalkIn: bookingResult.isWalkIn,
      walkInOnly: bookingResult.walkInOnly ?? false,
      pass: bookingResult.pass ?? null,
    });
  } catch (error) {
    console.error("Verify payment error:", error);
    return NextResponse.json(
      { status: "failed", error: "Could not confirm booking after payment." },
      { status: 500 }
    );
  }
}
