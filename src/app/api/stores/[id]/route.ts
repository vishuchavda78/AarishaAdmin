import { NextRequest, NextResponse } from "next/server";
import { dbQuery } from "@/lib/db";
import { isValidGoogleMapsUrl, normalizeMapsUrl } from "@/lib/maps";

interface StoreRow {
  id: string;
  landmark: string;
  maps_url: string;
  created_at: string;
}

interface RouteParams {
  params: Promise<{ id: string }>;
}

export async function PATCH(request: NextRequest, { params }: RouteParams) {
  try {
    const { id } = await params;
    const body = await request.json();

    const setClauses: string[] = [];
    const values: unknown[] = [];

    if (body.landmark !== undefined) {
      const landmark = typeof body.landmark === "string" ? body.landmark.trim() : "";
      if (!landmark) {
        return NextResponse.json({ error: "Landmark cannot be empty." }, { status: 400 });
      }
      if (landmark.length > 200) {
        return NextResponse.json(
          { error: "Landmark must be 200 characters or fewer." },
          { status: 400 }
        );
      }
      values.push(landmark);
      setClauses.push(`landmark = $${values.length}`);
    }

    if (body.maps_url !== undefined) {
      const mapsUrl = typeof body.maps_url === "string" ? normalizeMapsUrl(body.maps_url) : "";
      if (!mapsUrl || !isValidGoogleMapsUrl(mapsUrl)) {
        return NextResponse.json(
          {
            error:
              "Please provide a valid Google Maps link (e.g. https://maps.app.goo.gl/... or https://www.google.com/maps/...).",
          },
          { status: 400 }
        );
      }
      values.push(mapsUrl);
      setClauses.push(`maps_url = $${values.length}`);
    }

    if (setClauses.length === 0) {
      return NextResponse.json({ error: "No fields provided to update." }, { status: 400 });
    }

    values.push(id);
    const rows = await dbQuery<StoreRow>(
      `UPDATE stores SET ${setClauses.join(", ")} WHERE id::text = $${values.length}
       RETURNING id, landmark, maps_url, created_at`,
      values
    );

    if (!rows[0]) {
      return NextResponse.json({ error: "Store not found." }, { status: 404 });
    }

    return NextResponse.json({ success: true, store: rows[0] });
  } catch (error) {
    console.error("Store PATCH API error:", error);
    const message =
      error instanceof Error ? error.message : "An unexpected error occurred while updating the store.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(_request: NextRequest, { params }: RouteParams) {
  try {
    const { id } = await params;

    await dbQuery("DELETE FROM stores WHERE id::text = $1", [id]);

    return NextResponse.json({ success: true, message: "Store deleted successfully." });
  } catch (error) {
    console.error("Store DELETE API error:", error);
    const message =
      error instanceof Error ? error.message : "An unexpected error occurred while deleting the store.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
