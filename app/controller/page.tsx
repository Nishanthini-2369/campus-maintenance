"use client"

import { useState, useEffect } from "react"
import { AuthGuard } from "@/components/auth-guard"
import { Navbar } from "@/components/navbar"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Badge } from "@/components/ui/badge"
import { useToast } from "@/hooks/use-toast"
import { createClient } from "@/lib/supabase"
import { getCurrentUser } from "@/lib/auth"
import { AlertTriangle, CheckCircle, Clock, Send, User, MapPin, MessageSquare } from "lucide-react"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"

interface Report {
  id: string
  user_id: string
  issue_type: string
  description: string
  status: string
  created_at: string
  updated_at: string
  rooms: {
    name: string
    type: string
    floor: number
    blocks: {
      name: string
    }
  }
  users: {
    username: string
  }
}

interface Technician {
  id: string
  user_id: string
  name: string
  mobile: string
  is_available: boolean
  users: {
    username: string
  }
}

export default function ControllerDashboard() {
  const [reports, setReports] = useState<Report[]>([])
  const [technicians, setTechnicians] = useState<Technician[]>([])
  const [selectedReport, setSelectedReport] = useState<Report | null>(null)
  const [newStatus, setNewStatus] = useState("")
  const [message, setMessage] = useState("")
  const [selectedTechnician, setSelectedTechnician] = useState("")
  const [loading, setLoading] = useState(false)
  const [messageDialogOpen, setMessageDialogOpen] = useState(false)
  const { toast } = useToast()
  const [messages, setMessages] = useState<Array<{
    id: string
    from_user_id: string
    message: string
    status: string
    created_at: string
    reports: {
      id: string
      issue_type: string
      status: string
      rooms: { name: string; type: string; floor: number; blocks: { name: string } }
    } | null
    users: { username: string }
  }>>([])

  const supabase = createClient()

  useEffect(() => {
    fetchReports()
    fetchTechnicians()
    fetchMessages()
  }, [])

  const fetchReports = async () => {
    const { data, error } = await supabase
      .from("reports")
      .select(
        `
        *,
        rooms (
          name,
          type,
          floor,
          blocks (
            name
          )
        ),
        users (
          username
        )
      `,
      )
      .order("created_at", { ascending: false })

    if (error) {
      toast({
        title: "Error",
        description: "Failed to fetch reports",
        variant: "destructive",
      })
      return
    }

    setReports(data || [])
  }

  const fetchTechnicians = async () => {
    const { data, error } = await supabase.from("technicians").select(
      `
        *,
        users (
          username
        )
      `,
    )

    if (error) {
      toast({
        title: "Error",
        description: "Failed to fetch technicians",
        variant: "destructive",
      })
      return
    }

    setTechnicians(data || [])
  }

  const updateReportStatus = async (reportId: string, status: string) => {
    setLoading(true)

    const { error } = await supabase
      .from("reports")
      .update({
        status,
        updated_at: new Date().toISOString(),
      })
      .eq("id", reportId)

    if (error) {
      toast({
        title: "Error",
        description: "Failed to update report status",
        variant: "destructive",
      })
    } else {
      toast({
        title: "Success",
        description: "Report status updated successfully",
      })
      fetchReports()
    }

    setLoading(false)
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
      .eq("to_user_id", getCurrentUser()?.id as string)
      .order("created_at", { ascending: false })

    if (error) {
      toast({ title: "Error", description: "Failed to fetch messages", variant: "destructive" })
      return
    }

    setMessages(data || [])
  }

  const markMessageAsRead = async (messageId: string) => {
    setLoading(true)
    const { error } = await supabase.from("messages").update({ status: "read" }).eq("id", messageId)
    if (error) {
      toast({ title: "Error", description: "Failed to mark message as read", variant: "destructive" })
    } else {
      await fetchMessages()
    }
    setLoading(false)
  }

  const sendMessageToTechnician = async () => {
    if (!selectedReport || !selectedTechnician || !message.trim()) {
      toast({
        title: "Error",
        description: "Please fill in all fields",
        variant: "destructive",
      })
      return
    }

    setLoading(true)

    const user = getCurrentUser()
    if (!user) {
      toast({
        title: "Error",
        description: "User not authenticated",
        variant: "destructive",
      })
      setLoading(false)
      return
    }

    // Check if technician is available
    const technician = technicians.find((t) => t.id === selectedTechnician)
    if (!technician) {
      toast({
        title: "Error",
        description: "Technician not found",
        variant: "destructive",
      })
      setLoading(false)
      return
    }

    if (!technician.is_available) {
      toast({
        title: "NO",
        description: `Technician ${technician.name} is currently unavailable`,
        variant: "destructive",
      })
      setLoading(false)
      return
    }

    const { error } = await supabase.from("messages").insert({
      from_user_id: user.id,
      to_user_id: technician.user_id,
      report_id: selectedReport.id,
      message: `Report: ${selectedReport.rooms.name} - Block ${selectedReport.rooms.blocks.name}\nIssue: ${selectedReport.issue_type}\nDescription: ${selectedReport.description}\n\nController Message: ${message}`,
      status: "sent",
    })

    if (error) {
      toast({
        title: "Error",
        description: "Failed to send message",
        variant: "destructive",
      })
    } else {
      toast({
        title: "OK",
        description: `Message sent successfully to ${technician.name}`,
      })
      // Fire a push notification to the technician's device
      try {
        await fetch("/api/push/send", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            to_user_id: technician.user_id,
            title: "New Task Assigned",
            body: `${selectedReport.rooms.name} - Block ${selectedReport.rooms.blocks.name}: ${selectedReport.issue_type}`,
            url: "/technician",
          }),
        })
      } catch (_) {
        // ignore push errors
      }
      setMessage("")
      setSelectedTechnician("")
      setMessageDialogOpen(false)
    }

    setLoading(false)
  }

  const getStatusIcon = (status: string) => {
    switch (status) {
      case "pending":
        return <Clock className="h-4 w-4 text-yellow-500" />
      case "in_progress":
        return <AlertTriangle className="h-4 w-4 text-blue-500" />
      case "solved":
        return <CheckCircle className="h-4 w-4 text-green-500" />
      default:
        return <Clock className="h-4 w-4 text-gray-500" />
    }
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

  const getPriorityColor = (status: string) => {
    switch (status) {
      case "pending":
        return "border-l-yellow-500"
      case "in_progress":
        return "border-l-blue-500"
      case "solved":
        return "border-l-green-500"
      default:
        return "border-l-gray-500"
    }
  }

  return (
    <AuthGuard allowedRoles={["controller"]}>
      <div className="min-h-screen bg-gray-50">
        <Navbar />
        <div className="max-w-7xl mx-auto py-6 px-4 sm:px-6 lg:px-8">
          <div className="mb-6">
            <h2 className="text-2xl font-bold text-gray-900">Controller Dashboard</h2>
            <p className="text-gray-600">Manage maintenance reports and coordinate with technicians</p>
          </div>

          {/* Statistics */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
            <Card>
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-gray-600">Pending Reports</p>
                    <p className="text-2xl font-bold text-yellow-600">
                      {reports.filter((r) => r.status === "pending").length}
                    </p>
                  </div>
                  <Clock className="h-8 w-8 text-yellow-500" />
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-gray-600">In Progress</p>
                    <p className="text-2xl font-bold text-blue-600">
                      {reports.filter((r) => r.status === "in_progress").length}
                    </p>
                  </div>
                  <AlertTriangle className="h-8 w-8 text-blue-500" />
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-gray-600">Solved</p>
                    <p className="text-2xl font-bold text-green-600">
                      {reports.filter((r) => r.status === "solved").length}
                    </p>
                  </div>
                  <CheckCircle className="h-8 w-8 text-green-500" />
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Reports List */}
          <Card>
            <CardHeader>
              <CardTitle>Maintenance Reports</CardTitle>
              <CardDescription>All submitted reports with status management</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {reports.length === 0 ? (
                  <p className="text-gray-500 text-center py-8">No reports available</p>
                ) : (
                  reports.map((report) => (
                    <div
                      key={report.id}
                      className={`border-l-4 ${getPriorityColor(report.status)} bg-white rounded-lg p-4 shadow-sm`}
                    >
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <div className="flex items-center space-x-3 mb-2">
                            {getStatusIcon(report.status)}
                            <h3 className="font-semibold text-gray-900">
                              {report.rooms.name} - Block {report.rooms.blocks.name}
                            </h3>
                            <Badge className={getStatusColor(report.status)}>
                              {report.status.replace("_", " ").toUpperCase()}
                            </Badge>
                          </div>

                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-3">
                            <div className="flex items-center space-x-2 text-sm text-gray-600">
                              <User className="h-4 w-4" />
                              <span>Reported by: {report.users.username}</span>
                            </div>
                            <div className="flex items-center space-x-2 text-sm text-gray-600">
                              <MapPin className="h-4 w-4" />
                              <span>
                                {report.rooms.type} - Floor {report.rooms.floor}
                              </span>
                            </div>
                          </div>

                          <div className="mb-3">
                            <p className="text-sm text-gray-600">
                              <strong>Issue:</strong> {report.issue_type}
                            </p>
                            <p className="text-sm text-gray-600 mt-1">{report.description}</p>
                          </div>

                          <p className="text-xs text-gray-400">
                            Submitted: {new Date(report.created_at).toLocaleString()}
                            {report.updated_at !== report.created_at && (
                              <span className="ml-2">| Updated: {new Date(report.updated_at).toLocaleString()}</span>
                            )}
                          </p>
                        </div>

                        <div className="flex flex-col space-y-2 ml-4">
                          <Select
                            value={report.status}
                            onValueChange={(value) => updateReportStatus(report.id, value)}
                            disabled={loading}
                          >
                            <SelectTrigger className="w-32">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="pending">Pending</SelectItem>
                              <SelectItem value="in_progress">In Progress</SelectItem>
                              <SelectItem value="solved">Solved</SelectItem>
                            </SelectContent>
                          </Select>

                          <Dialog open={messageDialogOpen} onOpenChange={setMessageDialogOpen}>
                            <DialogTrigger asChild>
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => setSelectedReport(report)}
                                className="w-32"
                              >
                                <Send className="h-4 w-4 mr-1" />
                                Message Tech
                              </Button>
                            </DialogTrigger>
                            <DialogContent>
                              <DialogHeader>
                                <DialogTitle>Send Message to Technician</DialogTitle>
                                <DialogDescription>
                                  Send task details and instructions to a technician
                                </DialogDescription>
                              </DialogHeader>
                              <div className="space-y-4">
                                <div>
                                  <Label>Report Details</Label>
                                  <div className="bg-gray-50 p-3 rounded-md text-sm">
                                    <p>
                                      <strong>Location:</strong> {selectedReport?.rooms.name} - Block{" "}
                                      {selectedReport?.rooms.blocks.name}
                                    </p>
                                    <p>
                                      <strong>Issue:</strong> {selectedReport?.issue_type}
                                    </p>
                                    <p>
                                      <strong>Description:</strong> {selectedReport?.description}
                                    </p>
                                  </div>
                                </div>

                                <div className="space-y-2">
                                  <Label>Select Technician</Label>
                                  <Select value={selectedTechnician} onValueChange={setSelectedTechnician}>
                                    <SelectTrigger>
                                      <SelectValue placeholder="Choose a technician" />
                                    </SelectTrigger>
                                    <SelectContent>
                                      {technicians.map((tech) => (
                                        <SelectItem key={tech.id} value={tech.id}>
                                          {tech.name} - {tech.mobile}{" "}
                                          {tech.is_available ? "(Available)" : "(Unavailable)"}
                                        </SelectItem>
                                      ))}
                                    </SelectContent>
                                  </Select>
                                </div>

                                <div className="space-y-2">
                                  <Label>Additional Message</Label>
                                  <Textarea
                                    value={message}
                                    onChange={(e) => setMessage(e.target.value)}
                                    placeholder="Add any additional instructions or notes..."
                                    rows={3}
                                  />
                                </div>

                                <div className="flex justify-end space-x-2">
                                  <Button
                                    variant="outline"
                                    onClick={() => {
                                      setMessageDialogOpen(false)
                                      setMessage("")
                                      setSelectedTechnician("")
                                    }}
                                  >
                                    Cancel
                                  </Button>
                                  <Button onClick={sendMessageToTechnician} disabled={loading}>
                                    {loading ? "Sending..." : "Send Message"}
                                  </Button>
                                </div>
                              </div>
                            </DialogContent>
                          </Dialog>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </CardContent>
          </Card>

          {/* Messages from Technicians */}
          <Card className="mt-6">
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <MessageSquare className="h-5 w-5" />
                <span>Messages from Technicians</span>
              </CardTitle>
              <CardDescription>Accept/Reject/Completion updates sent by technicians</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {messages.length === 0 ? (
                  <p className="text-gray-500 text-center py-8">No messages received yet</p>
                ) : (
                  messages.map((m) => (
                    <div
                      key={m.id}
                      className={`border rounded-lg p-4 ${m.status === "sent" ? "border-blue-200 bg-blue-50" : "border-gray-200 bg-white"}`}
                    >
                      <div className="flex items-start justify-between mb-3">
                        <div className="flex items-center space-x-3">
                          <div className="flex items-center space-x-2">
                            <User className="h-4 w-4 text-gray-500" />
                            <span className="font-medium text-gray-900">From: {m.users.username}</span>
                          </div>
                          <Badge className={m.status === "read" ? "bg-gray-100 text-gray-800" : "bg-blue-100 text-blue-800"}>
                            {m.status === "sent" ? "New" : "Read"}
                          </Badge>
                        </div>
                        <div className="flex items-center space-x-2 text-sm text-gray-500">
                          <Clock className="h-4 w-4" />
                          <span>{new Date(m.created_at).toLocaleString()}</span>
                        </div>
                      </div>

                      {m.reports && (
                        <div className="mb-3 p-3 bg-gray-50 rounded-md">
                          <div className="flex items-center justify-between mb-2">
                            <div className="flex items-center space-x-2">
                              <MapPin className="h-4 w-4 text-gray-500" />
                              <span className="font-medium">{m.reports.rooms.name} - Block {m.reports.rooms.blocks.name}</span>
                            </div>
                            <Badge className={
                              m.reports.status === "pending"
                                ? "bg-yellow-100 text-yellow-800"
                                : m.reports.status === "in_progress"
                                  ? "bg-blue-100 text-blue-800"
                                  : m.reports.status === "solved"
                                    ? "bg-green-100 text-green-800"
                                    : "bg-gray-100 text-gray-800"
                            }>
                              {m.reports.status.replace("_", " ").toUpperCase()}
                            </Badge>
                          </div>
                          <p className="text-sm text-gray-600">
                            <strong>Issue Type:</strong> {m.reports.issue_type}
                          </p>
                          <p className="text-sm text-gray-600">
                            <strong>Location:</strong> {m.reports.rooms.type} - Floor {m.reports.rooms.floor}
                          </p>
                        </div>
                      )}

                      <div className="mb-3">
                        <p className="text-gray-700 whitespace-pre-wrap">{m.message}</p>
                      </div>

                      {m.status === "sent" && (
                        <div className="flex justify-end">
                          <Button size="sm" variant="outline" onClick={() => markMessageAsRead(m.id)} disabled={loading}>
                            {loading ? "Marking..." : "Mark as Read"}
                          </Button>
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </AuthGuard>
  )
}
