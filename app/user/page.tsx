"use client"

import type React from "react"

import { useState, useEffect } from "react"
import { AuthGuard } from "@/components/auth-guard"
import { Navbar } from "@/components/navbar"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useToast } from "@/hooks/use-toast"
import { createClient } from "@/lib/supabase"
import { getCurrentUser } from "@/lib/auth"
import { AlertTriangle, CheckCircle, Clock } from "lucide-react"

interface Block {
  id: string
  name: string
  description: string
}

interface Room {
  id: string
  name: string
  type: string
  floor: number
}

interface Report {
  id: string
  issue_type: string
  description: string
  status: string
  created_at: string
  room: {
    name: string
    block: {
      name: string
    }
  }
}

const issueTypes = [
  "Fan",
  "Light",
  "Bench",
  "Projector",
  "Whiteboard",
  "Door",
  "Window",
  "Electrical",
  "Plumbing",
  "Other Equipment",
]

export default function UserDashboard() {
  const [blocks, setBlocks] = useState<Block[]>([])
  const [rooms, setRooms] = useState<Room[]>([])
  const [selectedBlock, setSelectedBlock] = useState("")
  const [selectedRoom, setSelectedRoom] = useState("")
  const [issueType, setIssueType] = useState("")
  const [description, setDescription] = useState("")
  const [loading, setLoading] = useState(false)
  const [reports, setReports] = useState<Report[]>([])
  const { toast } = useToast()

  const supabase = createClient()

  useEffect(() => {
    fetchBlocks()
    fetchUserReports()
  }, [])

  useEffect(() => {
    if (selectedBlock) {
      fetchRooms(selectedBlock)
    }
  }, [selectedBlock])

  const fetchBlocks = async () => {
    const { data, error } = await supabase.from("blocks").select("*").order("name")

    if (error) {
      toast({
        title: "Error",
        description: "Failed to fetch blocks",
        variant: "destructive",
      })
      return
    }

    setBlocks(data || [])
  }

  const fetchRooms = async (blockId: string) => {
    const { data, error } = await supabase.from("rooms").select("*").eq("block_id", blockId).order("name")

    if (error) {
      toast({
        title: "Error",
        description: "Failed to fetch rooms",
        variant: "destructive",
      })
      return
    }

    setRooms(data || [])
    setSelectedRoom("")
  }

  const fetchUserReports = async () => {
    const user = getCurrentUser()
    if (!user) return

    const { data, error } = await supabase
      .from("reports")
      .select(
        `
        id,
        issue_type,
        description,
        status,
        created_at,
        room:rooms (
          name,
          block:blocks (
            name
          )
        )
      `,
      )
      .eq("user_id", user.id)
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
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

    // Check for duplicate reports
    const { data: existingReports, error: checkError } = await supabase
      .from("reports")
      .select("*")
      .eq("user_id", user.id)
      .eq("room_id", selectedRoom)
      .eq("issue_type", issueType)
      .eq("status", "pending")

    if (checkError) {
      toast({
        title: "Error",
        description: "Failed to check for duplicates",
        variant: "destructive",
      })
      setLoading(false)
      return
    }

    if (existingReports && existingReports.length > 0) {
      toast({
        title: "Duplicate Report",
        description: "A similar report for this room and issue already exists",
        variant: "destructive",
      })
      setLoading(false)
      return
    }

    const { error } = await supabase.from("reports").insert({
      user_id: user.id,
      room_id: selectedRoom,
      issue_type: issueType,
      description,
      status: "pending",
    })

    if (error) {
      toast({
        title: "Error",
        description: "Failed to submit report",
        variant: "destructive",
      })
    } else {
      toast({
        title: "Success",
        description: "Report submitted successfully",
      })
      // Reset form
      setSelectedBlock("")
      setSelectedRoom("")
      setIssueType("")
      setDescription("")
      // Refresh reports
      fetchUserReports()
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

  return (
    <AuthGuard allowedRoles={["user"]}>
      <div className="min-h-screen bg-gray-50">
        <Navbar />
        <div className="max-w-7xl mx-auto py-6 px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Report Form */}
            <Card>
              <CardHeader>
                <CardTitle>Submit Maintenance Report</CardTitle>
                <CardDescription>Report classroom damages and maintenance issues</CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleSubmit} className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="block">Block</Label>
                    <Select value={selectedBlock} onValueChange={setSelectedBlock}>
                      <SelectTrigger>
                        <SelectValue placeholder="Select a block" />
                      </SelectTrigger>
                      <SelectContent>
                        {blocks.map((block) => (
                          <SelectItem key={block.id} value={block.id}>
                            Block {block.name} - {block.description}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="room">Room</Label>
                    <Select value={selectedRoom} onValueChange={setSelectedRoom} disabled={!selectedBlock}>
                      <SelectTrigger>
                        <SelectValue placeholder="Select a room" />
                      </SelectTrigger>
                      <SelectContent>
                        {rooms.map((room) => (
                          <SelectItem key={room.id} value={room.id}>
                            {room.name} (Floor {room.floor})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="issueType">Issue Type</Label>
                    <Select value={issueType} onValueChange={setIssueType}>
                      <SelectTrigger>
                        <SelectValue placeholder="Select issue type" />
                      </SelectTrigger>
                      <SelectContent>
                        {issueTypes.map((type) => (
                          <SelectItem key={type} value={type}>
                            {type}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="description">Description</Label>
                    <Textarea
                      id="description"
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="Describe the issue in detail..."
                      required
                      rows={4}
                    />
                  </div>

                  <Button
                    type="submit"
                    className="w-full"
                    disabled={loading || !selectedBlock || !selectedRoom || !issueType || !description}
                  >
                    {loading ? "Submitting..." : "Submit Report"}
                  </Button>
                </form>
              </CardContent>
            </Card>

            {/* User Reports */}
            <Card>
              <CardHeader>
                <CardTitle>My Reports</CardTitle>
                <CardDescription>Track the status of your submitted reports</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {reports.length === 0 ? (
                    <p className="text-gray-500 text-center py-4">No reports submitted yet</p>
                  ) : (
                    reports.map((report) => (
                      <div key={report.id} className="border rounded-lg p-4 space-y-2">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center space-x-2">
                            {getStatusIcon(report.status)}
                            <span className="font-medium">
                              {report.room?.name || "Unknown Room"} - Block{" "}
                              {report.room?.block?.name || "Unknown Block"}
                            </span>
                          </div>
                          <span className={`px-2 py-1 rounded-full text-xs ${getStatusColor(report.status)}`}>
                            {report.status.replace("_", " ").toUpperCase()}
                          </span>
                        </div>
                        <p className="text-sm text-gray-600">
                          <strong>Issue:</strong> {report.issue_type}
                        </p>
                        <p className="text-sm text-gray-600">{report.description}</p>
                        <p className="text-xs text-gray-400">
                          Submitted: {new Date(report.created_at).toLocaleDateString()}
                        </p>
                      </div>
                    ))
                  )}
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </AuthGuard>
  )
}
