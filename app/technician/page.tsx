"use client"

import { useState, useEffect } from "react"
import { AuthGuard } from "@/components/auth-guard"
import { Navbar } from "@/components/navbar"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Textarea } from "@/components/ui/textarea"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { useToast } from "@/hooks/use-toast"
import { createClient } from "@/lib/supabase"
import { getCurrentUser } from "@/lib/auth"
import { MessageSquare, Phone, User, MapPin, Clock, CheckCircle } from "lucide-react"

interface Message {
  id: string
  from_user_id: string
  message: string
  status: string
  created_at: string
  reports: {
    id: string
    issue_type: string
    status: string
    rooms: {
      name: string
      type: string
      floor: number
      blocks: {
        name: string
      }
    }
  }
  users: {
    username: string
  }
}

interface TechnicianInfo {
  id: string
  name: string
  mobile: string
  is_available: boolean
}

export default function TechnicianDashboard() {
  const [messages, setMessages] = useState<Message[]>([])
  const [technicianInfo, setTechnicianInfo] = useState<TechnicianInfo | null>(null)
  const [loading, setLoading] = useState(false)
  const [rejectDialogOpen, setRejectDialogOpen] = useState(false)
  const [rejectReason, setRejectReason] = useState("")
  const [activeMessageId, setActiveMessageId] = useState<string | null>(null)
  const { toast } = useToast()

  const supabase = createClient()

  useEffect(() => {
    fetchTechnicianInfo()
    fetchMessages()
  }, [])

  const fetchTechnicianInfo = async () => {
    const user = getCurrentUser()
    if (!user) return

    const { data, error } = await supabase.from("technicians").select("*").eq("user_id", user.id).single()

    if (error) {
      toast({
        title: "Error",
        description: "Failed to fetch technician information",
        variant: "destructive",
      })
      return
    }

    setTechnicianInfo(data)
  }

  const fetchMessages = async () => {
    const user = getCurrentUser()
    if (!user) return

    const { data, error } = await supabase
      .from("messages")
      .select(
        `
        *,
        reports (
          id,
          issue_type,
          status,
          rooms (
            name,
            type,
            floor,
            blocks (
              name
            )
          )
        ),
        users!messages_from_user_id_fkey (
          username
        )
      `,
      )
      .eq("to_user_id", user.id)
      .order("created_at", { ascending: false })

    if (error) {
      toast({
        title: "Error",
        description: "Failed to fetch messages",
        variant: "destructive",
      })
      return
    }

    setMessages(data || [])
  }

  const markMessageAsRead = async (messageId: string) => {
    setLoading(true)

    const { error } = await supabase.from("messages").update({ status: "read" }).eq("id", messageId)

    if (error) {
      toast({
        title: "Error",
        description: "Failed to mark message as read",
        variant: "destructive",
      })
    } else {
      fetchMessages()
    }

    setLoading(false)
  }

  const acceptTask = async (message: Message) => {
    if (!message.reports) return
    setLoading(true)

    // Move report to in_progress
    const { error: reportErr } = await supabase
      .from("reports")
      .update({ status: "in_progress", updated_at: new Date().toISOString() })
      .eq("id", message.reports.id)

    const user = getCurrentUser()
    if (!user) {
      setLoading(false)
      toast({ title: "Error", description: "User not authenticated", variant: "destructive" })
      return
    }

    // Reply back to controller
    const { error: msgErr } = await supabase.from("messages").insert({
      from_user_id: user.id,
      to_user_id: message.from_user_id,
      report_id: message.reports.id,
      message: `Technician Response: Accepted task for ${message.reports.rooms.name} - Block ${message.reports.rooms.blocks.name}.` ,
      status: "sent",
    })

    if (reportErr || msgErr) {
      toast({ title: "Error", description: "Failed to accept task", variant: "destructive" })
    } else {
      toast({ title: "Accepted", description: "Task accepted and controller notified" })
      await markMessageAsRead(message.id)
      await fetchMessages()
    }

    setLoading(false)
  }

  const completeTask = async (message: Message) => {
    if (!message.reports) return
    setLoading(true)

    // Move report to solved
    const { error: reportErr } = await supabase
      .from("reports")
      .update({ status: "solved", updated_at: new Date().toISOString() })
      .eq("id", message.reports.id)

    const user = getCurrentUser()
    if (!user) {
      setLoading(false)
      toast({ title: "Error", description: "User not authenticated", variant: "destructive" })
      return
    }

    // Reply back to controller
    const { error: msgErr } = await supabase.from("messages").insert({
      from_user_id: user.id,
      to_user_id: message.from_user_id,
      report_id: message.reports.id,
      message: `Technician Response: Completed task for ${message.reports.rooms.name} - Block ${message.reports.rooms.blocks.name}.`,
      status: "sent",
    })

    if (reportErr || msgErr) {
      toast({ title: "Error", description: "Failed to mark task completed", variant: "destructive" })
    } else {
      toast({ title: "Completed", description: "Task completed and controller notified" })
      await markMessageAsRead(message.id)
      await fetchMessages()
    }

    setLoading(false)
  }

  const openRejectDialog = (message: Message) => {
    setActiveMessageId(message.id)
    setRejectReason("")
    setRejectDialogOpen(true)
  }

  const rejectTask = async () => {
    const message = messages.find((m) => m.id === activeMessageId)
    if (!message || !message.reports) return
    setLoading(true)

    // Move report back to pending (unaccepted)
    const { error: reportErr } = await supabase
      .from("reports")
      .update({ status: "pending", updated_at: new Date().toISOString() })
      .eq("id", message.reports.id)

    const user = getCurrentUser()
    if (!user) {
      setLoading(false)
      toast({ title: "Error", description: "User not authenticated", variant: "destructive" })
      return
    }

    // Reply back to controller with reason
    const { error: msgErr } = await supabase.from("messages").insert({
      from_user_id: user.id,
      to_user_id: message.from_user_id,
      report_id: message.reports.id,
      message: `Technician Response: Unable to take this task. Reason: ${rejectReason || "No reason provided"}.`,
      status: "sent",
    })

    if (reportErr || msgErr) {
      toast({ title: "Error", description: "Failed to reject task", variant: "destructive" })
    } else {
      toast({ title: "Rejected", description: "Rejection sent to controller" })
      await markMessageAsRead(message.id)
      await fetchMessages()
      setRejectDialogOpen(false)
      setRejectReason("")
      setActiveMessageId(null)
    }

    setLoading(false)
  }

  const toggleAvailability = async () => {
    if (!technicianInfo) return

    setLoading(true)

    const { error } = await supabase
      .from("technicians")
      .update({ is_available: !technicianInfo.is_available })
      .eq("id", technicianInfo.id)

    if (error) {
      toast({
        title: "Error",
        description: "Failed to update availability",
        variant: "destructive",
      })
    } else {
      toast({
        title: "Success",
        description: `Status updated to ${!technicianInfo.is_available ? "Available" : "Unavailable"}`,
      })
      setTechnicianInfo({
        ...technicianInfo,
        is_available: !technicianInfo.is_available,
      })
    }

    setLoading(false)
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case "pending":
        return "bg-yellow-100 text-yellow-800"
      case "in_progress":
        return "bg-blue-100 text-blue-800"
      case "solved":
        return "bg-green-100 text-green-800"
      default:
        return "bg-gray-100 text-gray-800"
    }
  }

  const getMessageStatusColor = (status: string) => {
    return status === "read" ? "bg-gray-100 text-gray-800" : "bg-blue-100 text-blue-800"
  }

  return (
    <AuthGuard allowedRoles={["technician"]}>
      <div className="min-h-screen bg-gray-50">
        <Navbar />
        <div className="max-w-7xl mx-auto py-6 px-4 sm:px-6 lg:px-8">
          <div className="mb-6">
            <h2 className="text-2xl font-bold text-gray-900">Technician Dashboard</h2>
            <p className="text-gray-600">View messages from controllers and manage your availability</p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Technician Info */}
            <div className="lg:col-span-1">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center space-x-2">
                    <User className="h-5 w-5" />
                    <span>Technician Details</span>
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  {technicianInfo ? (
                    <>
                      <div>
                        <p className="text-sm font-medium text-gray-600">Name</p>
                        <p className="text-lg font-semibold">{technicianInfo.name}</p>
                      </div>
                      <div>
                        <p className="text-sm font-medium text-gray-600">Mobile Number</p>
                        <div className="flex items-center space-x-2">
                          <Phone className="h-4 w-4 text-gray-500" />
                          <p className="text-lg">{technicianInfo.mobile}</p>
                        </div>
                      </div>
                      <div>
                        <p className="text-sm font-medium text-gray-600 mb-2">Availability Status</p>
                        <div className="flex items-center justify-between">
                          <Badge
                            className={
                              technicianInfo.is_available ? "bg-green-100 text-green-800" : "bg-red-100 text-red-800"
                            }
                          >
                            {technicianInfo.is_available ? "Available" : "Unavailable"}
                          </Badge>
                          <Button variant="outline" size="sm" onClick={toggleAvailability} disabled={loading}>
                            {loading
                              ? "Updating..."
                              : technicianInfo.is_available
                                ? "Set Unavailable"
                                : "Set Available"}
                          </Button>
                        </div>
                      </div>
                    </>
                  ) : (
                    <p className="text-gray-500">Loading technician information...</p>
                  )}
                </CardContent>
              </Card>

              {/* Quick Stats */}
              <Card className="mt-4">
                <CardHeader>
                  <CardTitle>Message Statistics</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    <div className="flex justify-between items-center">
                      <span className="text-sm text-gray-600">Total Messages</span>
                      <span className="font-semibold">{messages.length}</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-sm text-gray-600">Unread Messages</span>
                      <span className="font-semibold text-blue-600">
                        {messages.filter((m) => m.status === "sent").length}
                      </span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-sm text-gray-600">Read Messages</span>
                      <span className="font-semibold text-gray-600">
                        {messages.filter((m) => m.status === "read").length}
                      </span>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Messages */}
            <div className="lg:col-span-2">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center space-x-2">
                    <MessageSquare className="h-5 w-5" />
                    <span>Messages from Controller</span>
                  </CardTitle>
                  <CardDescription>Tasks and instructions from the maintenance controller</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    {messages.length === 0 ? (
                      <div className="text-center py-8">
                        <MessageSquare className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                        <p className="text-gray-500">No messages received yet</p>
                      </div>
                    ) : (
                      messages.map((message) => (
                        <div
                          key={message.id}
                          className={`border rounded-lg p-4 ${
                            message.status === "sent" ? "border-blue-200 bg-blue-50" : "border-gray-200 bg-white"
                          }`}
                        >
                          <div className="flex items-start justify-between mb-3">
                            <div className="flex items-center space-x-3">
                              <div className="flex items-center space-x-2">
                                <User className="h-4 w-4 text-gray-500" />
                                <span className="font-medium text-gray-900">From: {message.users.username}</span>
                              </div>
                              <Badge className={getMessageStatusColor(message.status)}>
                                {message.status === "sent" ? "New" : "Read"}
                              </Badge>
                            </div>
                            <div className="flex items-center space-x-2 text-sm text-gray-500">
                              <Clock className="h-4 w-4" />
                              <span>{new Date(message.created_at).toLocaleString()}</span>
                            </div>
                          </div>

                          {message.reports && (
                            <div className="mb-3 p-3 bg-gray-50 rounded-md">
                              <div className="flex items-center justify-between mb-2">
                                <div className="flex items-center space-x-2">
                                  <MapPin className="h-4 w-4 text-gray-500" />
                                  <span className="font-medium">
                                    {message.reports.rooms.name} - Block {message.reports.rooms.blocks.name}
                                  </span>
                                </div>
                                <Badge className={getStatusColor(message.reports.status)}>
                                  {message.reports.status.replace("_", " ").toUpperCase()}
                                </Badge>
                              </div>
                              <p className="text-sm text-gray-600">
                                <strong>Issue Type:</strong> {message.reports.issue_type}
                              </p>
                              <p className="text-sm text-gray-600">
                                <strong>Location:</strong> {message.reports.rooms.type} - Floor{" "}
                                {message.reports.rooms.floor}
                              </p>
                            </div>
                          )}

                          <div className="mb-3">
                            <p className="text-gray-700 whitespace-pre-wrap">{message.message}</p>
                          </div>

                          <div className="flex flex-wrap gap-2 justify-end">
                            {message.status === "sent" && (
                              <Button size="sm" variant="outline" onClick={() => markMessageAsRead(message.id)} disabled={loading}>
                                <CheckCircle className="h-4 w-4 mr-1" />
                                {loading ? "Marking..." : "Mark as Read"}
                              </Button>
                            )}

                            {message.reports?.status === "pending" && (
                              <>
                                <Button size="sm" onClick={() => acceptTask(message)} disabled={loading}>
                                  {loading ? "Accepting..." : "Accept Task"}
                                </Button>
                                <Button size="sm" variant="destructive" onClick={() => openRejectDialog(message)} disabled={loading}>
                                  Reject Task
                                </Button>
                              </>
                            )}

                            {message.reports?.status === "in_progress" && (
                              <Button size="sm" onClick={() => completeTask(message)} disabled={loading}>
                                {loading ? "Completing..." : "Mark Completed"}
                              </Button>
                            )}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        </div>
      </div>
      {/* Reject reason dialog */}
      <Dialog open={rejectDialogOpen} onOpenChange={setRejectDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reject Task</DialogTitle>
            <DialogDescription>
              Provide a reason for rejecting this task. The controller will be notified.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <Textarea
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="Enter reason (e.g., currently busy, not my area, lack of tools, etc.)"
              rows={4}
            />
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setRejectDialogOpen(false)}>
                Cancel
              </Button>
              <Button onClick={rejectTask} disabled={loading || !activeMessageId}>
                {loading ? "Sending..." : "Send Rejection"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </AuthGuard>
  )
}
