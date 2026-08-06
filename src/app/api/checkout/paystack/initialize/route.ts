import { NextResponse } from "next/server";

/**
 * Online payments are deliberately unavailable in this release. Checkout
 * accepts pay on delivery only, so no order can reserve stock while waiting
 * for an external payment callback.
 */
export async function POST() {
  return NextResponse.json(
    { error: "Online payments are not available. Choose pay on delivery at checkout." },
    { status: 410 }
  );
}
