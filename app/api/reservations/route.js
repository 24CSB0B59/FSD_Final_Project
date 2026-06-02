import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { getOrCreateSessionId } from "@/lib/reservation-session";
import { createReservation, ReservationError } from "@/lib/reservations";

export async function POST(req) {
  try {
    const { eventId } = await req.json();

    if (!eventId || typeof eventId !== "string") {
      return NextResponse.json({ error: "Event ID is required." }, { status: 400 });
    }

    const session = await auth();
    const sessionId = await getOrCreateSessionId();

    const result = await createReservation(eventId, sessionId, session?.user?.id ?? null);

    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    if (error instanceof ReservationError) {
      const status =
        error.code === "NO_SPOTS" ? 409 : error.code === "NOT_FOUND" ? 404 : 400;
      return NextResponse.json({ error: error.message, code: error.code }, { status });
    }
    console.error("Reservation create error:", error);
    return NextResponse.json({ error: "Could not reserve spot." }, { status: 500 });
  }
}
