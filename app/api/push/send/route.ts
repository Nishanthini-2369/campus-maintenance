import { NextResponse } from "next/server"
// Push sending has been disabled.
export async function POST() {
  return NextResponse.json({ ok: false, message: "Push sending disabled" }, { status: 501 })
}

