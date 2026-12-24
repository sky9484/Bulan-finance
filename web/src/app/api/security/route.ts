import { NextResponse } from "next/server";
import { readFacts } from "@/lib/server/security";

/** What the live security checks found. It only reads public things, and it never fails as a whole: a check with no answer says so. */
export const dynamic = "force-dynamic";
export const GET = async () => NextResponse.json(await readFacts(), { headers: { "cache-control": "no-store" } });
