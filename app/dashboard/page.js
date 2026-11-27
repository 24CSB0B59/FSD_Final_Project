import { ObjectId } from "mongodb";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import PageShell from "@/components/layout/PageShell";
import BookingsDashboard from "@/components/dashboard/BookingsDashboard";
import { getDb } from "@/lib/mongodb";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "My bookings",
  description: "View your previous bookings and download event passes.",
};

function mapTicketType(ticketType) {
  return ticketType === "student" ? "Student" : "Non-student";
}

function mapStatus(status) {
  if (!status) {
    return "Unknown";
  }
  return status.charAt(0).toUpperCase() + status.slice(1);
}

function mapPaymentStatus(status) {
  if (!status) {
    return "Unknown";
  }
  return status.charAt(0).toUpperCase() + status.slice(1);
}

function toIdString(value) {
  if (!value) {
    return null;
  }
  if (typeof value === "string") {
    return value;
  }
  if (value instanceof ObjectId) {
    return value.toString();
  }
  if (typeof value.toString === "function") {
    return value.toString();
  }
  return null;
}

export default async function DashboardPage() {
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/login?callbackUrl=%2Fdashboard");
  }

  const db = await getDb();
  const docs = await db
    .collection("bookings")
    .find({ userId: session.user.id })
    .sort({ createdAt: -1 })
    .toArray();

  // Check which events still exist in the database
  const validEventObjectIds = docs
    .map((doc) => doc.eventId)
    .filter((id) => id && ObjectId.isValid(id))
    .map((id) => new ObjectId(id));

  let existingEventIds = new Set();
  if (validEventObjectIds.length > 0) {
    const existingEvents = await db
      .collection("events")
      .find({ _id: { $in: validEventObjectIds } }, { projection: { _id: 1 } })
      .toArray();
    existingEventIds = new Set(existingEvents.map((e) => e._id.toString()));
  }

  const bookings = docs.map((doc) => {
    const eventIdStr = toIdString(doc.eventId);
    const eventExists = eventIdStr ? existingEventIds.has(eventIdStr) : false;

    return {
      id: doc._id.toString(),
      eventId: eventIdStr,
      eventTitle: doc.eventTitle ?? "Event",
      eventExists,
      ticketType: doc.ticketType ?? "non-student",
      ticketTypeLabel: mapTicketType(doc.ticketType),
      price: Number(doc.price ?? 0),
      status: !eventExists ? "Event Deleted" : mapStatus(doc.status),
      paymentStatus: mapPaymentStatus(doc.paymentStatus),
      userName: doc.userName ?? session.user.name ?? null,
      userEmail: doc.userEmail ?? session.user.email ?? null,
      createdAt: doc.createdAt?.toISOString?.() ?? null,
      pass: doc.passId
        ? {
            id: doc.passId,
            issuedAt: doc.passIssuedAt?.toISOString?.() ?? null,
            qrImageUrl: doc.passQrImageUrl ?? null,
            qrValue: doc.passQrValue ?? null,
          }
        : null,
    };
  });

  return (
    <PageShell>
      <BookingsDashboard bookings={bookings} />
    </PageShell>
  );
}
