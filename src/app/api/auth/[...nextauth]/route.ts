import type { NextRequest } from "next/server";
import { features } from "@/lib/env";
import { handlers } from "@/lib/auth";

function disabled() {
  return new Response("Accounts are not enabled on this instance.", { status: 404 });
}

export function GET(req: NextRequest) {
  return features().accounts ? handlers.GET(req) : disabled();
}

export function POST(req: NextRequest) {
  return features().accounts ? handlers.POST(req) : disabled();
}
