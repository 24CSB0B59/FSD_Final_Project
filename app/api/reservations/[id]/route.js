import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { getOrCreateSessionId } from "@/lib/reservation-session";
import { releaseReservation, ReservationError } from "@/lib/reservations";

export async function DELETE(_req, { params }) {
  try {
    const { id } = await params;
    const session = await auth();
    const sessionId = await getOrCreateSessionId();

    const result = await releaseReservation(id, sessionId, session?.user?.id ?? null);

    if (!result.released) {
      return NextResponse.json({ error: "Reservation not found or already released." }, { status: 404 });
    }

    return NextResponse.json({ released: true, spots: result.spots });
  } catch (error) {
    if (error instanceof ReservationError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    console.error("Reservation release error:", error);
    return NextResponse.json({ error: "Could not release reservation." }, { status: 500 });
  }
}
