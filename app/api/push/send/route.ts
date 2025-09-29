import { NextResponse } from "next/server"
import webpush from "web-push"
import { createServerSupabase } from "@/lib/supabaseServer"

const VAPID_PUBLIC_KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || ""
const VAPID_PRIVATE_KEY = process.env.VAPID_PRIVATE_KEY || ""
const VAPID_SUBJECT = process.env.VAPID_SUBJECT || "mailto:admin@example.com"

webpush.setVapidDetails(VAPID_SUBJECT, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY)

// POST /api/push/send
// body: { to_user_id: string, title: string, body?: string, url?: string, icon?: string }
export async function POST(req: Request) {
  try {
    const { to_user_id, title, body, url, icon } = await req.json()
    if (!to_user_id || !title) {
      return NextResponse.json({ error: "Missing to_user_id or title" }, { status: 400 })
    }

    const supabase = createServerSupabase()
    const { data: subs, error } = await supabase
      .from("push_subscriptions")
      .select("endpoint, p256dh, auth")
      .eq("user_id", to_user_id)

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    if (!subs || subs.length === 0) {
      return NextResponse.json({ ok: true, sent: 0 })
    }

    const payload = JSON.stringify({ title, body, url, icon })

    const results = await Promise.allSettled(
      subs.map((s) =>
        webpush.sendNotification(
          {
            endpoint: s.endpoint,
            keys: { p256dh: s.p256dh, auth: s.auth },
          } as any,
          payload,
        ),
      ),
    )

    // Optionally, clean up gone subscriptions (410)
    const goneEndpoints: string[] = []
    results.forEach((r, idx) => {
      if (r.status === "rejected") {
        const err: any = r.reason
        if (err?.statusCode === 410 || err?.statusCode === 404) {
          goneEndpoints.push(subs[idx].endpoint)
        }
      }
    })
    if (goneEndpoints.length > 0) {
      await supabase.from("push_subscriptions").delete().in("endpoint", goneEndpoints)
    }

    const sent = results.filter((r) => r.status === "fulfilled").length
    return NextResponse.json({ ok: true, sent })
  } catch (e: any) {
    return NextResponse.json({ error: e?.message || "Server error" }, { status: 500 })
  }
}
