import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  createOwnerSession,
  SESSION_COOKIE,
  SESSION_MAX_AGE,
  serverAuthConfigured,
  validOwnerCredentials,
} from "@/lib/server-auth";

const credentialsSchema = z.object({ id: z.string(), password: z.string() }).strict();

export async function POST(request: NextRequest) {
  if (request.headers.get("origin") !== request.nextUrl.origin) {
    return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
  }
  if (!serverAuthConfigured()) {
    return NextResponse.json({ error: "Server authentication is not configured" }, { status: 503 });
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

  const parsed = credentialsSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "ID and password are required" }, { status: 400 });
  if (!validOwnerCredentials(parsed.data.id, parsed.data.password)) {
    return NextResponse.json({ error: "Invalid ID or password" }, { status: 401 });
  }

  const response = NextResponse.json(
    { authenticated: true },
    { headers: { "Cache-Control": "no-store" } },
  );
  response.cookies.set(SESSION_COOKIE, createOwnerSession(), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
    maxAge: SESSION_MAX_AGE,
  });
  return response;
}
