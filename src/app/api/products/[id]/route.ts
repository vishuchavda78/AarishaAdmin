import { NextRequest, NextResponse } from "next/server";
import { dbQuery, DbProduct, normalizeProduct } from "@/lib/db";

/**
 * Helper to parse Google Drive URLs and convert them to the thumbnail preview format.
 */
function formatGoogleDriveUrl(url: string): string {
  if (!url) return "";

  const trimmed = url.trim();

  const fileDMatch = trimmed.match(/\/file\/d\/([a-zA-Z0-9_-]{25,50})[/\?]?/);
  if (fileDMatch && fileDMatch[1]) {
    return `https://drive.google.com/thumbnail?id=${fileDMatch[1]}&sz=w1000`;
  }

  const queryMatch = trimmed.match(/[?&]id=([a-zA-Z0-9_-]{25,50})/);
  if (queryMatch && queryMatch[1]) {
    return `https://drive.google.com/thumbnail?id=${queryMatch[1]}&sz=w1000`;
  }

  if (trimmed.match(/^[a-zA-Z0-9_-]{25,50}$/)) {
    return `https://drive.google.com/thumbnail?id=${trimmed}&sz=w1000`;
  }

  if (trimmed.startsWith("https://drive.google.com/thumbnail")) {
    return trimmed;
  }

  return trimmed;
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
    const addField = (column: string, value: unknown) => {
      values.push(value);
      setClauses.push(`${column} = $${values.length}`);
    };

    if (body.name !== undefined) addField("name", String(body.name).trim());

    if (body.price !== undefined) {
      const parsedPrice = parseFloat(body.price);
      if (isNaN(parsedPrice) || parsedPrice < 0) {
        return NextResponse.json(
          { error: "Price must be a valid non-negative number." },
          { status: 400 }
        );
      }
      addField("price", parsedPrice);
      addField("original_price", parsedPrice);
    }

    if (body.category !== undefined) {
      const validCategories = ["rings", "neckpieces", "necklaces", "necklace", "bracelets", "earrings"];
      const rawCategory = String(body.category).toLowerCase().trim();
      if (!validCategories.includes(rawCategory)) {
        return NextResponse.json(
          { error: "Invalid category. Must be one of: rings, neckpieces, necklaces, bracelets, earrings" },
          { status: 400 }
        );
      }
      addField("category", rawCategory);
    }

    if (body.image_url !== undefined) {
      addField("image_url", formatGoogleDriveUrl(String(body.image_url)));
    }

    if (body.description !== undefined) {
      addField("description", typeof body.description === "string" ? body.description.trim() : "");
    }

    if (body.in_stock !== undefined) {
      addField("in_stock", !!body.in_stock);
    }

    if (body.original_price !== undefined) {
      const parsedOriginal = body.original_price === null ? null : parseFloat(body.original_price);
      if (parsedOriginal !== null && (isNaN(parsedOriginal) || parsedOriginal < 0)) {
        return NextResponse.json(
          { error: "Original price must be a valid non-negative number or null." },
          { status: 400 }
        );
      }
      addField("original_price", parsedOriginal);
    }

    if (setClauses.length === 0) {
      return NextResponse.json(
        { error: "No fields provided to update." },
        { status: 400 }
      );
    }

    values.push(id);
    const rows = await dbQuery<DbProduct>(
      `UPDATE products SET ${setClauses.join(", ")} WHERE id::text = $${values.length} RETURNING *`,
      values
    );

    if (!rows[0]) {
      return NextResponse.json({ error: "Product not found." }, { status: 404 });
    }

    return NextResponse.json({ success: true, product: normalizeProduct(rows[0]) });
  } catch (error) {
    console.error("Product PATCH API error:", error);
    const message =
      error instanceof Error ? error.message : "An unexpected error occurred while updating the product.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(_request: NextRequest, { params }: RouteParams) {
  try {
    const { id } = await params;

    await dbQuery("DELETE FROM products WHERE id::text = $1", [id]);

    return NextResponse.json({ success: true, message: "Product deleted successfully" });
  } catch (error) {
    console.error("Product DELETE API error:", error);
    const message =
      error instanceof Error ? error.message : "An unexpected error occurred while deleting the product.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
