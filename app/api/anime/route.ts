import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { ownerInsertSchema, ownerUpdateSchema } from "@/lib/db";
import { hasOwnerSession, serverAuthConfigured } from "@/lib/server-auth";
import { createAdminClient } from "@/lib/server-db";

const mutationSchema = z.discriminatedUnion("operation", [
  z.object({ operation: z.literal("insert"), rows: z.array(ownerInsertSchema).min(1) }).strict(),
  z.object({ operation: z.literal("update"), id: z.string().uuid(), values: ownerUpdateSchema }).strict(),
  z.object({ operation: z.literal("set-public"), isPublic: z.boolean() }).strict(),
  z.object({ operation: z.literal("delete"), id: z.string().uuid() }).strict(),
]);

export async function GET(request: NextRequest) {
  if (!serverAuthConfigured()) {
    return NextResponse.json({ error: "Server database access is not configured" }, { status: 503 });
  }
  if (!hasOwnerSession(request)) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }

  const db = createAdminClient();
  const rows: Record<string, unknown>[] = [];
  for (let offset = 0; ; offset += 1000) {
    const { data, error } = await db.from("anime_list").select("*").order("created_at").range(offset, offset + 999);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    rows.push(...data);
    if (data.length < 1000) break;
  }

  return NextResponse.json(rows, { headers: { "Cache-Control": "private, no-store" } });
}

export async function POST(request: NextRequest) {
  if (request.headers.get("origin") !== request.nextUrl.origin) {
    return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
  }
  if (!serverAuthConfigured()) {
    return NextResponse.json({ error: "Server database access is not configured" }, { status: 503 });
  }
  if (!hasOwnerSession(request)) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch (error) {
    if (error instanceof SyntaxError) {
      return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
    }
    throw error;
  }

  const parsed = mutationSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid anime operation" }, { status: 400 });

  const db = createAdminClient();
  let error: { message: string } | null = null;
  switch (parsed.data.operation) {
    case "insert":
      ({ error } = await db.from("anime_list").insert(parsed.data.rows));
      break;
    case "update":
      ({ error } = await db.from("anime_list").update(parsed.data.values).eq("id", parsed.data.id));
      break;
    case "set-public":
      ({ error } = await db.from("anime_list").update({ is_public: parsed.data.isPublic }).not("id", "is", null));
      break;
    case "delete":
      ({ error } = await db.from("anime_list").delete().eq("id", parsed.data.id));
      break;
  }

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ success: true });
}
