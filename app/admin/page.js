import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { isAdmin } from "@/lib/rbac";
import PageShell from "@/components/layout/PageShell";
import AdminDashboard from "@/components/admin/AdminDashboard";
import { getAdminEventsWithStats } from "@/lib/events";
import { getDb } from "@/lib/mongodb";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Admin Panel | CampusEvents",
  description: "Manage events and attendees on CampusEvents.",
};

export default async function AdminPage() {
  const session = await auth();

  if (!session?.user || !isAdmin(session)) {
    redirect("/");
  }

  let events = [];
  let bookings = [];
  let stats = {
    totalEvents: 0,
    totalBookings: 0,
    totalRevenue: 0,
    totalUsers: 0,
  };

  try {
    events = await getAdminEventsWithStats();
    const db = await getDb();

    const bookingDocs = await db
      .collection("bookings")
      .find({})
      .sort({ createdAt: -1 })
      .toArray();

    bookings = bookingDocs.map((doc) => ({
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

    const totalRevenue = bookings.reduce(
      (sum, b) => sum + (Number(b.price) || 0),
      0
    );
    const totalUsers = await db.collection("users").countDocuments({});

    stats = {
      totalEvents: events.length,
      totalBookings: bookings.length,
      totalRevenue,
      totalUsers,
    };
  } catch (error) {
    console.error("AdminPage data loading error:", error);
  }

  return (
    <PageShell>
      <AdminDashboard
        initialEvents={events}
        initialBookings={bookings}
        stats={stats}
      />
    </PageShell>
  );
}

