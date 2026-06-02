import { NextResponse } from "next/server";
import { getBulkAvailability } from "@/lib/reservations";

export async function GET(req) {
  try {
    const { searchParams } = new URL(req.url);
    const idsParam = searchParams.get("ids");

    if (!idsParam) {
      return NextResponse.json({ error: "ids query parameter is required." }, { status: 400 });
    }

    const eventIds = idsParam.split(",").map((id) => id.trim()).filter(Boolean);
    const spots = await getBulkAvailability(eventIds);

    return NextResponse.json({ spots });
  } catch (error) {
    console.error("Bulk availability error:", error);
    return NextResponse.json({ error: "Could not load availability." }, { status: 500 });
  }
}
