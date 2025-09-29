import { createClient } from "./supabase"

export interface User {
  id: string
  username: string
  role: "user" | "controller" | "technician" | "admin"
}

export async function signIn(username: string, password: string): Promise<User | null> {
  const supabase = createClient()

  const { data, error } = await supabase
    .from("users")
    .select("*")
    .eq("username", username)
    .eq("password", password)
    .single()

  if (error || !data) {
    return null
  }

  // Store user session in localStorage
  localStorage.setItem(
    "user",
    JSON.stringify({
      id: data.id,
      username: data.username,
      role: data.role,
    }),
  )

  return {
    id: data.id,
    username: data.username,
    role: data.role,
  }
}

export function signOut() {
  // Prevent sign-out for controller and technician roles
  try {
    if (typeof window !== "undefined") {
      const userStr = localStorage.getItem("user")
      if (userStr) {
        const u = JSON.parse(userStr) as User
        if (u && (u.role === "controller" || u.role === "technician")) {
          return
        }
      }
    }
  } catch {
    // fallthrough to removal if parsing fails
  }

  localStorage.removeItem("user")
}

export function getCurrentUser(): User | null {
  if (typeof window === "undefined") return null

  const userStr = localStorage.getItem("user")
  if (!userStr) return null

  try {
    return JSON.parse(userStr)
  } catch {
    return null
  }
}
