import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { getOrCreateSessionId } from "@/lib/reservation-session";
import { getEventAvailability } from "@/lib/reservations";

export async function GET(_req, { params }) {
  try {
    const { id } = await params;
    const session = await auth();
    const sessionId = await getOrCreateSessionId();
    const availability = await getEventAvailability(id, sessionId, session?.user?.id ?? null);

    if (!availability) {
      return NextResponse.json({ error: "Event not found." }, { status: 404 });
    }

    return NextResponse.json(availability);
  } catch (error) {
    console.error("Availability error:", error);
    return NextResponse.json({ error: "Could not load availability." }, { status: 500 });
  }
}
