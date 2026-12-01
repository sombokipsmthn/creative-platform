import { NextResponse } from "next/server";
import { listPublicWork } from "@/lib/portfolio/work-list";

export async function GET() {
  try {
    const result = await listPublicWork();

    return NextResponse.json({ projects: result });
  } catch (error) {
    console.error("GET /api/public/projects error:", error);
    return NextResponse.json({ error: "Failed to fetch projects." }, { status: 500 });
  }
}