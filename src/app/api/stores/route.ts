export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { dbQuery } from "@/lib/db";
import { isValidGoogleMapsUrl, normalizeMapsUrl } from "@/lib/maps";

interface StoreRow {
  id: string;
  landmark: string;
  maps_url: string;
  created_at: string;
}

export async function GET() {
  try {
    const stores = await dbQuery<StoreRow>(
      "SELECT id, landmark, maps_url, created_at FROM stores ORDER BY created_at DESC"
    );
    return NextResponse.json({ stores });
  } catch (error) {
    console.error("Stores GET API error:", error);
    const message =
      error instanceof Error ? error.message : "An unexpected error occurred while fetching stores.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const landmark = typeof body.landmark === "string" ? body.landmark.trim() : "";
    const mapsUrl = typeof body.maps_url === "string" ? normalizeMapsUrl(body.maps_url) : "";

    if (!landmark) {
      return NextResponse.json({ error: "Landmark is required." }, { status: 400 });
    }

    if (landmark.length > 200) {
      return NextResponse.json(
        { error: "Landmark must be 200 characters or fewer." },
        { status: 400 }
      );
    }

    if (!mapsUrl || !isValidGoogleMapsUrl(mapsUrl)) {
      return NextResponse.json(
        {
          error:
            "Please provide a valid Google Maps link (e.g. https://maps.app.goo.gl/... or https://www.google.com/maps/...).",
        },
        { status: 400 }
      );
    }

    const rows = await dbQuery<StoreRow>(
      `INSERT INTO stores (landmark, maps_url)
       VALUES ($1, $2)
       RETURNING id, landmark, maps_url, created_at`,
      [landmark, mapsUrl]
    );

    if (!rows[0]) {
      return NextResponse.json({ error: "Failed to add store." }, { status: 500 });
    }

    return NextResponse.json({ success: true, store: rows[0] }, { status: 201 });
  } catch (error) {
    console.error("Stores POST API error:", error);
    const message =
      error instanceof Error ? error.message : "An unexpected error occurred while adding the store.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
