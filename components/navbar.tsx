"use client"

import { Button } from "@/components/ui/button"
import { signOut, getCurrentUser } from "@/lib/auth"
import { useRouter } from "next/navigation"
import { LogOut, User } from "lucide-react"

export function Navbar() {
  const router = useRouter()
  const user = getCurrentUser()
  const canSignOut = !(user && (user.role === "controller" || user.role === "technician"))

  const handleSignOut = () => {
    signOut()
    router.push("/")
  }

  return (
    <nav className="bg-white shadow-sm border-b">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-16">
          <div className="flex items-center">
            <h1 className="text-xl font-semibold text-gray-900">Classroom Maintenance System</h1>
          </div>
          <div className="flex items-center space-x-4">
            <div className="flex items-center space-x-2 text-sm text-gray-600">
              <User className="h-4 w-4" />
              <span>{user?.username}</span>
              <span className="px-2 py-1 bg-blue-100 text-blue-800 rounded-full text-xs capitalize">{user?.role}</span>
            </div>
            {canSignOut && (
              <Button variant="outline" size="sm" onClick={handleSignOut}>
                <LogOut className="h-4 w-4 mr-2" />
                Sign Out
              </Button>
            )}
          </div>
        </div>
      </div>
    </nav>
  )
}
