/**
 * The search catalog as static JSON, fetched once by the search box when
 * someone starts typing and matched in their browser. Built from the repo's
 * data files at build time and revalidated daily; no database, no model.
 */
import { NextResponse } from "next/server";
import { buildSearchCatalog } from "@/lib/search/catalog";

export const revalidate = 86400;

export async function GET() {
  const entries = await buildSearchCatalog();
  return NextResponse.json(
    { version: 1, entries },
    { headers: { "Cache-Control": "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800" } }
  );
}
