import { NextRequest, NextResponse } from "next/server";
import { dbQuery, DbProduct } from "@/lib/db";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { action, category, value, productIds } = body;

    if (!action || (action !== "apply" && action !== "clear")) {
      return NextResponse.json(
        { error: "Missing or invalid action. Must be 'apply' or 'clear'." },
        { status: 400 }
      );
    }

    const validCategories = ["all", "rings", "neckpieces", "necklaces", "necklace", "bracelets", "earrings"];
    const NECKLACE_VARIANTS = ["neckpieces", "necklaces", "necklace"];

    const hasProductIds = Array.isArray(productIds) && productIds.length > 0;
    if (hasProductIds) {
      if (!productIds.every((id: unknown) => typeof id === "string" && (id as string).length > 0)) {
        return NextResponse.json(
          { error: "productIds must be an array of non-empty strings." },
          { status: 400 }
        );
      }
    } else if (!category || !validCategories.includes(String(category).toLowerCase())) {
      return NextResponse.json(
        { error: `Missing or invalid category. Must be one of: ${validCategories.join(", ")}` },
        { status: 400 }
      );
    }

    let products: DbProduct[];
    if (hasProductIds) {
      products = await dbQuery<DbProduct>(
        "SELECT * FROM products WHERE id::text = ANY($1::text[])",
        [productIds as string[]]
      );
    } else if (String(category).toLowerCase() !== "all") {
      const lowerCat = String(category).toLowerCase();
      if (NECKLACE_VARIANTS.includes(lowerCat)) {
        products = await dbQuery<DbProduct>(
          "SELECT * FROM products WHERE category = ANY($1::text[])",
          [NECKLACE_VARIANTS]
        );
      } else {
        products = await dbQuery<DbProduct>(
          "SELECT * FROM products WHERE category = $1",
          [lowerCat]
        );
      }
    } else {
      products = await dbQuery<DbProduct>("SELECT * FROM products");
    }

    const target = hasProductIds ? "selected products" : `category '${category}'`;

    if (products.length === 0) {
      return NextResponse.json({
        success: true,
        message: `No products found for ${target} to update.`,
        updatedCount: 0,
      });
    }

    let updatePayloads: Array<{ id: string; price: number; original_price: number }> = [];

    if (action === "apply") {
      const discountValue = parseFloat(value);
      if (isNaN(discountValue) || discountValue <= 0 || discountValue > 100) {
        return NextResponse.json(
          { error: "Discount percentage must be a valid number between 0 and 100." },
          { status: 400 }
        );
      }

      updatePayloads = products.map((product) => {
        const basePrice =
          product.original_price !== null && product.original_price !== undefined
            ? Number(product.original_price)
            : Number(product.price);

        const newPrice = Math.round(basePrice * (1 - discountValue / 100) * 100) / 100;

        return {
          id: product.id,
          price: newPrice,
          original_price: basePrice,
        };
      });
    }

    if (action === "clear") {
      const discountedProducts = products.filter((p) => {
        if (p.original_price === null || p.original_price === undefined) return false;
        return Number(p.price) !== Number(p.original_price);
      });

      if (discountedProducts.length === 0) {
        return NextResponse.json({
          success: true,
          message: `No active discounts to clear for ${target}.`,
          updatedCount: 0,
        });
      }

      updatePayloads = discountedProducts.map((product) => ({
        id: product.id,
        price: Number(product.original_price!),
        original_price: Number(product.original_price!),
      }));
    }

    if (updatePayloads.length > 0) {
      await Promise.all(
        updatePayloads.map((payload) =>
          dbQuery(
            "UPDATE products SET price = $1, original_price = $2 WHERE id::text = $3",
            [payload.price, payload.original_price, payload.id]
          )
        )
      );
    }

    const verb = action === "apply" ? `applied ${value}% discount to` : "cleared discounts for";

    return NextResponse.json({
      success: true,
      message: `Successfully ${verb} ${updatePayloads.length} product(s) for ${target}.`,
      updatedCount: updatePayloads.length,
    });
  } catch (error) {
    console.error("Discounts API error:", error);
    const message =
      error instanceof Error
        ? error.message
        : "An unexpected error occurred while processing bulk discounts.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
