export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { dbQuery, DbProduct, normalizeProduct } from "@/lib/db";

/**
 * Helper to parse Google Drive URLs and convert them to the thumbnail preview format.
 */
function formatGoogleDriveUrl(url: string): string {
  if (!url) return "";

  const trimmed = url.trim();

  // Format 1: https://drive.google.com/file/d/FILE_ID/view?usp=sharing
  const fileDMatch = trimmed.match(/\/file\/d\/([a-zA-Z0-9_-]{25,50})[/\?]?/);
  if (fileDMatch && fileDMatch[1]) {
    return `https://drive.google.com/thumbnail?id=${fileDMatch[1]}&sz=w1000`;
  }

  // Format 2: https://drive.google.com/open?id=FILE_ID
  const queryMatch = trimmed.match(/[?&]id=([a-zA-Z0-9_-]{25,50})/);
  if (queryMatch && queryMatch[1]) {
    return `https://drive.google.com/thumbnail?id=${queryMatch[1]}&sz=w1000`;
  }

  // Format 3: Raw file ID
  if (trimmed.match(/^[a-zA-Z0-9_-]{25,50}$/)) {
    return `https://drive.google.com/thumbnail?id=${trimmed}&sz=w1000`;
  }

  if (trimmed.startsWith("https://drive.google.com/thumbnail")) {
    return trimmed;
  }

  return trimmed;
}

export async function GET() {
  try {
    const rows = await dbQuery<DbProduct>(
      "SELECT * FROM products ORDER BY created_at DESC"
    );
    return NextResponse.json({ products: rows.map(normalizeProduct) });
  } catch (error) {
    console.error("Products GET API error:", error);
    const message =
      error instanceof Error ? error.message : "An unexpected error occurred while fetching products.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { name, price, category, image_url, description, in_stock } = body;

    if (!name || price === undefined || !category || !image_url) {
      return NextResponse.json(
        { error: "Missing required fields: name, price, category, and image_url are required." },
        { status: 400 }
      );
    }

    const parsedPrice = parseFloat(price);
    if (isNaN(parsedPrice) || parsedPrice < 0) {
      return NextResponse.json(
        { error: "Price must be a valid non-negative number." },
        { status: 400 }
      );
    }

    const validCategories = ["rings", "neckpieces", "necklaces", "necklace", "bracelets", "earrings"];
    const rawCategory = String(category).toLowerCase().trim();
    if (!validCategories.includes(rawCategory)) {
      return NextResponse.json(
        { error: "Invalid category. Must be one of: rings, neckpieces, necklaces, bracelets, earrings" },
        { status: 400 }
      );
    }

    const formattedImageUrl = formatGoogleDriveUrl(String(image_url));
    const trimmedName = String(name).trim();
    const trimmedDesc = typeof description === "string" ? description.trim() : "";
    const inStockValue = in_stock !== false;

    const rows = await dbQuery<DbProduct>(
      `INSERT INTO products (name, price, original_price, category, image_url, description, in_stock)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING *`,
      [trimmedName, parsedPrice, parsedPrice, rawCategory, formattedImageUrl, trimmedDesc, inStockValue]
    );

    if (!rows[0]) {
      return NextResponse.json({ error: "Failed to insert product." }, { status: 500 });
    }

    return NextResponse.json({ success: true, product: normalizeProduct(rows[0]) });
  } catch (error) {
    console.error("Products POST API error:", error);
    const message =
      error instanceof Error ? error.message : "An unexpected error occurred while adding the product.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
