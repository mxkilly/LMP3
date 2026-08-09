import { timingSafeEqual } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import {
  expirePaymentReservations,
  processPaymentOutbox,
  processRequestedPaymentRefunds,
} from "@/lib/paymentLifecycle";

function authorized(req: NextRequest): boolean {
  const secret = process.env.CRON_SECRET?.trim();
  const header = req.headers.get("authorization");
  if (!secret || !header?.startsWith("Bearer ")) return false;
  const expected = Buffer.from(secret);
  const received = Buffer.from(header.slice("Bearer ".length));
  return expected.length === received.length && timingSafeEqual(expected, received);
}

export async function GET(req: NextRequest) {
  if (!authorized(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const [expired, emails, refunds] = await Promise.all([
    expirePaymentReservations(),
    processPaymentOutbox(),
    processRequestedPaymentRefunds(),
  ]);
  return NextResponse.json({ expired, emails, refunds });
}
