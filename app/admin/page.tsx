"use client";

import { useState, useEffect } from "react"
import { AuthGuard } from "@/components/auth-guard"
import { Navbar } from "@/components/navbar"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useToast } from "@/hooks/use-toast"
import { createClient } from "@/lib/supabase"
import { AlertTriangle, CheckCircle, Clock, User, MapPin, Search, Filter, BarChart3 } from "lucide-react"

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

interface StatusStats {
  pending: number
  in_progress: number
  solved: number
  total: number
}

export default function AdminDashboard() {
  const [reports, setReports] = useState<Report[]>([])
  const [filteredReports, setFilteredReports] = useState<Report[]>([])
  const [searchTerm, setSearchTerm] = useState("")
  const [statusFilter, setStatusFilter] = useState("all")
  const [blockFilter, setBlockFilter] = useState("all")
  const [stats, setStats] = useState<StatusStats>({ pending: 0, in_progress: 0, solved: 0, total: 0 })
  const { toast } = useToast()

  const supabase = createClient()

  useEffect(() => {
    fetchReports()
  }, [])

  useEffect(() => {
    filterReports()
  }, [reports, searchTerm, statusFilter, blockFilter])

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
    calculateStats(data || [])
  }

  const calculateStats = (reportsData: Report[]) => {
    const pending = reportsData.filter((r) => r.status === "pending").length
    const in_progress = reportsData.filter((r) => r.status === "in_progress").length
    const solved = reportsData.filter((r) => r.status === "solved").length
    const total = reportsData.length

    setStats({ pending, in_progress, solved, total })
  }

  const filterReports = () => {
    let filtered = reports

    // Search filter
    if (searchTerm) {
      filtered = filtered.filter(
        (report) =>
          report.rooms?.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
          report.rooms?.blocks?.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
          report.issue_type?.toLowerCase().includes(searchTerm.toLowerCase()) ||
          report.description?.toLowerCase().includes(searchTerm.toLowerCase()) ||
          report.users?.username?.toLowerCase().includes(searchTerm.toLowerCase()),
      )
    }

    // Status filter
    if (statusFilter !== "all") {
      filtered = filtered.filter((report) => report.status === statusFilter)
    }

    // Block filter
    if (blockFilter !== "all") {
      filtered = filtered.filter((report) => report.rooms?.blocks?.name === blockFilter)
    }

    setFilteredReports(filtered)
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

  const getUniqueBlocks = () => {
    const blocks = reports
      .map((report) => report.rooms?.blocks?.name)
      .filter((name: string | undefined): name is string => name !== undefined && name !== null)
    return [...new Set(blocks)].sort()
  }

  return (
    <AuthGuard allowedRoles={["admin"]}>
      <div className="min-h-screen bg-gray-50">
        <Navbar />
        <div className="max-w-7xl mx-auto py-6 px-4 sm:px-6 lg:px-8">
          <div className="mb-6">
            <h2 className="text-2xl font-bold text-gray-900">Admin Status Dashboard</h2>
            <p className="text-gray-600">View all maintenance reports and their current status</p>
          </div>

          {/* Statistics Overview */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
            <Card>
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-gray-600">Total Reports</p>
                    <p className="text-2xl font-bold text-gray-900">{stats.total}</p>
                  </div>
                  <BarChart3 className="h-8 w-8 text-gray-500" />
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-gray-600">Pending</p>
                    <p className="text-2xl font-bold text-yellow-600">{stats.pending}</p>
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
                    <p className="text-2xl font-bold text-blue-600">{stats.in_progress}</p>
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
                    <p className="text-2xl font-bold text-green-600">{stats.solved}</p>
                  </div>
                  <CheckCircle className="h-8 w-8 text-green-500" />
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Filters */}
          <Card className="mb-6">
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <Filter className="h-5 w-5" />
                <span>Filters</span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="space-y-2">
                  <label className="text-sm font-medium text-gray-700">Search</label>
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
                    <Input
                      placeholder="Search reports..."
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      className="pl-10"
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium text-gray-700">Status</label>
                  <Select value={statusFilter} onValueChange={setStatusFilter}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Status</SelectItem>
                      <SelectItem value="pending">Pending</SelectItem>
                      <SelectItem value="in_progress">In Progress</SelectItem>
                      <SelectItem value="solved">Solved</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium text-gray-700">Block</label>
                  <Select value={blockFilter} onValueChange={setBlockFilter}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Blocks</SelectItem>
                      {getUniqueBlocks().map((block) => (
                        <SelectItem key={block} value={block}>
                          Block {block}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Reports List */}
          <Card>
            <CardHeader>
              <CardTitle>All Maintenance Reports</CardTitle>
              <CardDescription>
                Showing {filteredReports.length} of {reports.length} reports
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {filteredReports.length === 0 ? (
                  <div className="text-center py-8">
                    <BarChart3 className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                    <p className="text-gray-500">
                      {reports.length === 0 ? "No reports available" : "No reports match your filters"}
                    </p>
                  </div>
                ) : (
                  filteredReports.map((report) => (
                    <div
                      key={report.id}
                      className={`border-l-4 ${getPriorityColor(report.status)} bg-white rounded-lg p-4 shadow-sm`}
                    >
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <div className="flex items-center space-x-3 mb-2">
                            {getStatusIcon(report.status)}
                            <h3 className="font-semibold text-gray-900">
                              {report.rooms?.name || 'Unknown Room'} - Block {report.rooms?.blocks?.name || 'Unknown'}
                            </h3>
                            <Badge className={getStatusColor(report.status)}>
                              {report.status?.replace("_", " ").toUpperCase() || "Unknown"}
                            </Badge>
                          </div>

                            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-3">
                              <div className="flex items-center space-x-2 text-sm text-gray-600">
                                <User className="h-4 w-4" />
                                <span>Reported by: {report.users?.username || "Unknown"}</span>
                              </div>
                              <div className="flex items-center space-x-2 text-sm text-gray-600">
                                <MapPin className="h-4 w-4" />
                                <span>
                                  {report.rooms?.type || "Unknown"} - Floor {report.rooms?.floor ?? "-"}
                                </span>
                              </div>
                              <div className="text-sm text-gray-600">
                                <strong>Issue:</strong> {report.issue_type || "Unknown"}
                              </div>
                            </div>

                          <div className="mb-3">
                            <p className="text-sm text-gray-600">{report.description || ""}</p>
                          </div>
                          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between text-xs text-gray-400">
                            <span className="block sm:inline">Submitted: {new Date(report.created_at).toLocaleString()}</span>
                            {report.updated_at !== report.created_at && (
                              <span className="mt-1 sm:mt-0 block sm:inline">
                                Last updated: {new Date(report.updated_at).toLocaleString()}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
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
