import { createBrowserClient } from "@supabase/ssr"

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || "https://piynstlbcuulmiwtcknj.supabase.co"
const supabaseAnonKey =
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InBpeW5zdGxiY3V1bG1pd3Rja25qIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTg5NTM2MDksImV4cCI6MjA3NDUyOTYwOX0.pmHBuHAm0WjheSwXfzt0QL6nXY8Qzm6eb3QJfCaFFek"

export function createClient() {
  return createBrowserClient(supabaseUrl, supabaseAnonKey)
}
