import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { isAdmin } from "@/lib/rbac";
import { getDb } from "@/lib/mongodb";

export async function GET() {
  try {
    const session = await auth();

    if (!session?.user) {
      return NextResponse.json({ error: "Authentication required." }, { status: 401 });
    }

    if (!isAdmin(session)) {
      return NextResponse.json({ error: "Forbidden: Admin access required." }, { status: 403 });
    }

    const db = await getDb();
    const docs = await db
      .collection("bookings")
      .find({})
      .sort({ createdAt: -1 })
      .toArray();

    const bookings = docs.map((doc) => ({
      id: doc._id.toString(),
      eventId: doc.eventId?.toString() || null,
      eventTitle: doc.eventTitle ?? "Untitled Event",
      userId: doc.userId,
      userName: doc.userName ?? "Anonymous",
      userEmail: doc.userEmail ?? "No email",
      ticketType: doc.ticketType ?? "student",
      price: Number(doc.price ?? 0),
      isWalkIn: Boolean(doc.isWalkIn),
      status: doc.status ?? "confirmed",
      paymentStatus: doc.paymentStatus ?? "free",
      studentIdUrl: doc.studentIdUrl ?? null,
      passId: doc.passId ?? null,
      createdAt: doc.createdAt?.toISOString?.() ?? null,
    }));

    return NextResponse.json({ bookings });
  } catch (error) {
    console.error("GET /api/admin/bookings error:", error);
    return NextResponse.json({ error: "Could not load bookings." }, { status: 500 });
  }
}

