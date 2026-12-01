import { NextResponse } from "next/server";
import { and, asc, eq, sql } from "drizzle-orm";

import { db } from "@/db";
import { equipment } from "@/db/schema";

const PAGE_SIZE = 24;

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const query = params.get("q")?.trim().slice(0, 150).toLowerCase();
  const category = params.get("category");
  const page = Math.min(Math.max(parseInt(params.get("page") ?? "0", 10) || 0, 0), 10_000);

  const started = performance.now();
  try {
    const [rows, categories] = await Promise.all([
      db.select({
        id: equipment.id,
        name: equipment.name,
        brand: sql<string>`coalesce(nullif(${equipment.brand}, ''), 'KIPSMTHN')`,
        category: equipment.category,
        specs: sql<string>`coalesce(${equipment.specs}, '')`,
        dailyRate: equipment.dailyRate,
      }).from(equipment)
        .where(and(
          category ? eq(equipment.category, category) : undefined,
          query ? sql`strpos(lower(concat_ws(' ', ${equipment.name}, coalesce(nullif(${equipment.brand}, ''), 'KIPSMTHN'), coalesce(${equipment.specs}, ''), ${equipment.category})), ${query}) > 0` : undefined,
        ))
        .orderBy(asc(equipment.category), asc(equipment.name), asc(equipment.id))
        .limit(PAGE_SIZE + 1).offset(page * PAGE_SIZE),
      page === 0
        ? db.selectDistinct({ name: equipment.category }).from(equipment).orderBy(asc(equipment.category))
        : Promise.resolve(null),
    ]);
    return NextResponse.json({
      items: rows.slice(0, PAGE_SIZE),
      hasMore: rows.length > PAGE_SIZE,
      categories: categories?.map(({ name }) => name),
    }, { headers: { "Server-Timing": `catalog;dur=${Math.round(performance.now() - started)}` } });
  } catch (error) {
    console.error("Public equipment catalog query failed:", error);
    return NextResponse.json({ error: "The equipment catalog is temporarily unavailable." }, { status: 503 });
  }
}
