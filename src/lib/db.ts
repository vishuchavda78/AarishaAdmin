import { neon } from "@neondatabase/serverless";

export function getSql() {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error("Missing DATABASE_URL in environment variables.");
  }
  return neon(databaseUrl);
}

export async function dbQuery<T = Record<string, unknown>>(
  text: string,
  params: unknown[] = []
): Promise<T[]> {
  const sql = getSql();
  const rows = await sql.query(text, params);
  return rows as T[];
}

export interface DbProduct {
  id: string;
  name: string;
  price: number | string;
  original_price: number | string | null;
  category: string;
  image_url: string;
  description: string | null;
  in_stock: boolean;
  created_at: string;
}

export function normalizeProduct<T extends DbProduct>(row: T) {
  return {
    ...row,
    price: Number(row.price),
    original_price:
      row.original_price === null || row.original_price === undefined
        ? null
        : Number(row.original_price),
  };
}
