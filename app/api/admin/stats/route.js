import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { isAdmin } from "@/lib/rbac";
import { getDb } from "@/lib/mongodb";
import { releaseExpiredReservations } from "@/lib/reservations";

export async function GET() {
  try {
    const session = await auth();

    if (!session?.user) {
      return NextResponse.json({ error: "Authentication required." }, { status: 401 });
    }

    if (!isAdmin(session)) {
      return NextResponse.json({ error: "Forbidden: Admin access required." }, { status: 403 });
    }

    await releaseExpiredReservations();

    const db = await getDb();
    const totalEvents = await db.collection("events").countDocuments({});
    const totalBookings = await db.collection("bookings").countDocuments({ status: "confirmed" });
    const totalUsers = await db.collection("users").countDocuments({});

    const allBookings = await db
      .collection("bookings")
      .find({ status: "confirmed" }, { projection: { price: 1, ticketType: 1 } })
      .toArray();

    const totalRevenue = allBookings.reduce((sum, b) => sum + (Number(b.price) || 0), 0);
    const studentTickets = allBookings.filter((b) => b.ticketType === "student").length;
    const nonStudentTickets = allBookings.filter((b) => b.ticketType === "non-student").length;

    const events = await db.collection("events").find({}).toArray();
    const soldOutCount = events.filter((e) => typeof e.spots === "number" && e.spots <= 0).length;

    return NextResponse.json({
      stats: {
        totalEvents,
        totalBookings,
        totalUsers,
        totalRevenue,
        studentTickets,
        nonStudentTickets,
        soldOutCount,
      },
    });
  } catch (error) {
    console.error("GET /api/admin/stats error:", error);
    return NextResponse.json({ error: "Could not load stats." }, { status: 500 });
  }
}

