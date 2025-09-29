import { NextResponse } from "next/server"
import { createServerSupabase } from "@/lib/supabaseServer"

// POST /api/push/subscribe
export async function POST(req: Request) {
  try {
    const { user_id, subscription } = await req.json()
    if (!user_id || !subscription) {
      return NextResponse.json({ error: "Missing user_id or subscription" }, { status: 400 })
    }

    const { endpoint, keys } = subscription
    if (!endpoint || !keys?.p256dh || !keys?.auth) {
      return NextResponse.json({ error: "Invalid subscription" }, { status: 400 })
    }

    const supabase = createServerSupabase()

    // Ensure table exists instructions: scripts/03-push-subscriptions.sql
    const { error } = await supabase.from("push_subscriptions").upsert(
      {
        user_id,
        endpoint,
        p256dh: keys.p256dh,
        auth: keys.auth,
        created_at: new Date().toISOString(),
      },
      { onConflict: "endpoint" as any }
    )

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({ ok: true })
  } catch (e: any) {
    return NextResponse.json({ error: e?.message || "Server error" }, { status: 500 })
  }
}
