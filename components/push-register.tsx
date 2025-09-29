"use client"

import { useEffect } from "react"
import { getCurrentUser } from "@/lib/auth"

const VAPID_PUBLIC_KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY

function urlBase64ToUint8Array(base64String: string) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4)
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/")
  const rawData = typeof window !== "undefined" ? window.atob(base64) : Buffer.from(base64, "base64").toString("binary")
  const outputArray = new Uint8Array(rawData.length)
  for (let i = 0; i < rawData.length; ++i) outputArray[i] = rawData.charCodeAt(i)
  return outputArray
}

export function PushRegister() {
  useEffect(() => {
    const doRegister = async () => {
      try {
        if (!("serviceWorker" in navigator) || !("PushManager" in window)) return
        if (!VAPID_PUBLIC_KEY) return

        const permission = await Notification.requestPermission()
        if (permission !== "granted") return

        const reg = await navigator.serviceWorker.register("/sw.js")
        const sub = await reg.pushManager.getSubscription()

        let subscription = sub
        if (!subscription) {
          subscription = await reg.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY),
          })
        }

        const user = getCurrentUser()
        if (!user) return

        await fetch("/api/push/subscribe", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ user_id: user.id, subscription }),
        })
      } catch (e) {
        // Ignore registration errors to avoid breaking UI
      }
    }

    doRegister()
  }, [])

  return null
}
