import { NextRequest, NextResponse } from "next/server";
import { hasOwnerSession, serverAuthConfigured } from "@/lib/server-auth";

export function GET(request: NextRequest) {
  return NextResponse.json(
    { authenticated: serverAuthConfigured() && hasOwnerSession(request) },
    { headers: { "Cache-Control": "no-store" } },
  );
}
