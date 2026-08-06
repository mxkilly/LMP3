import { NextResponse } from "next/server";

export async function GET() {
  return NextResponse.json(
    { error: "Online payment verification is not available in this release." },
    { status: 410 }
  );
}
