import { NextResponse } from "next/server";

export async function POST() {
  return NextResponse.json(
    { error: "Online payment webhooks are not accepted in this release." },
    { status: 410 }
  );
}
