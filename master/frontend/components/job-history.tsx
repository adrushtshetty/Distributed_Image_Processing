"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { CheckCircle2, Clock, AlertCircle, ImageIcon, ChevronDown, Download, Trash2 } from "lucide-react"
import { useConfig } from "@/lib/config-context"

interface JobRecord {
  id: string
  file_name: string
  file_size: number
  transformation: string
  image_size: { width: number; height: number }
  total_tiles: number
  completed_tiles: number
  status: "pending" | "processing" | "completed" | "failed"
  progress: number
  created_at: string
  updated_at: string
}

export function JobHistory() {
  const { backendUrl } = useConfig()
  const [jobs, setJobs] = useState<JobRecord[]>([])
  const [filterStatus, setFilterStatus] = useState<"all" | "pending" | "processing" | "completed" | "failed">("all")
  const [sortBy, setSortBy] = useState<"date" | "progress" | "duration">("date")
  const [expandedJob, setExpandedJob] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    fetchJobs()
    const interval = setInterval(fetchJobs, 3000) // Refresh every 3 seconds
    return () => clearInterval(interval)
  }, [backendUrl])

  const fetchJobs = async () => {
    try {
      if (!backendUrl) return
      const response = await fetch(`${backendUrl}/api/jobs`)
      if (response.ok) {
        const data = await response.json()
        setJobs(data.jobs || [])
        setIsLoading(false)
      }
    } catch (error) {
      console.error("[v0] Error fetching jobs:", error)
    }
  }

  const filteredJobs = jobs.filter((job) => {
    if (filterStatus === "all") return true
    return job.status === filterStatus
  })

  const sortedJobs = [...filteredJobs].sort((a, b) => {
    switch (sortBy) {
      case "date":
        return new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      case "progress":
        return b.progress - a.progress
      case "duration":
        const durationA = new Date(a.updated_at).getTime() - new Date(a.created_at).getTime()
        const durationB = new Date(b.updated_at).getTime() - new Date(b.created_at).getTime()
        return durationB - durationA
      default:
        return 0
    }
  })

  const getStatusIcon = (status: string) => {
    switch (status) {
      case "completed":
        return <CheckCircle2 className="w-4 h-4 text-green-500" />
      case "processing":
        return <Clock className="w-4 h-4 text-blue-500 animate-spin" />
      case "pending":
        return <Clock className="w-4 h-4 text-yellow-500" />
      case "failed":
        return <AlertCircle className="w-4 h-4 text-red-500" />
    }
  }

  const getStatusBadgeVariant = (status: string) => {
    switch (status) {
      case "completed":
        return "bg-green-500/20 text-green-300 border-green-500/30"
      case "processing":
        return "bg-blue-500/20 text-blue-300 border-blue-500/30"
      case "pending":
        return "bg-yellow-500/20 text-yellow-300 border-yellow-500/30"
      case "failed":
        return "bg-red-500/20 text-red-300 border-red-500/30"
    }
  }

  const handleDeleteJob = async (jobId: string) => {
    try {
      const response = await fetch(`${backendUrl}/api/jobs/${jobId}`, {
        method: "DELETE",
      })
      if (response.ok) {
        setJobs((prev) => prev.filter((job) => job.id !== jobId))
      }
    } catch (error) {
      console.error("[v0] Error deleting job:", error)
    }
  }

  const handleDownloadJob = async (jobId: string, fileName: string) => {
    try {
      const response = await fetch(`${backendUrl}/api/jobs/${jobId}/download`)
      if (response.ok) {
        const blob = await response.blob()
        const url = window.URL.createObjectURL(blob)
        const a = document.createElement("a")
        a.href = url
        a.download = `processed_${fileName}`
        a.click()
        window.URL.revokeObjectURL(url)
      }
    } catch (error) {
      console.error("[v0] Error downloading job:", error)
    }
  }

  const formatDuration = (createdAt: string, updatedAt: string) => {
    const start = new Date(createdAt).getTime()
    const end = new Date(updatedAt).getTime()
    const seconds = Math.floor((end - start) / 1000)
    if (seconds < 60) return `${seconds}s`
    return `${Math.floor(seconds / 60)}m ${seconds % 60}s`
  }

  return (
    <div className="space-y-6">
      <Card className="border-slate-800 bg-gradient-to-br from-slate-900 to-slate-900/50 backdrop-blur">
        <CardHeader>
          <CardTitle className="text-white flex items-center gap-2">
            <ImageIcon className="w-5 h-5 text-purple-500" />
            Processing History
          </CardTitle>
          <CardDescription>View all image processing jobs and their status</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap gap-3 items-center">
            <div className="flex gap-2">
              {(["all", "pending", "processing", "completed", "failed"] as const).map((status) => (
                <Button
                  key={status}
                  variant={filterStatus === status ? "default" : "outline"}
                  onClick={() => setFilterStatus(status)}
                  className="text-xs h-8"
                >
                  {status.charAt(0).toUpperCase() + status.slice(1)}
                </Button>
              ))}
            </div>

            <div className="ml-auto flex gap-2">
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as "date" | "progress" | "duration")}
                className="text-xs bg-slate-800 border border-slate-700 rounded px-2 py-1.5 text-slate-300"
              >
                <option value="date">Sort by: Latest</option>
                <option value="progress">Sort by: Progress</option>
                <option value="duration">Sort by: Duration</option>
              </select>
            </div>
          </div>

          <div className="space-y-2">
            {isLoading ? (
              <div className="text-center py-8 text-slate-400">
                <p>Loading jobs...</p>
              </div>
            ) : sortedJobs.length === 0 ? (
              <div className="text-center py-8 text-slate-400">
                <p>No jobs found</p>
              </div>
            ) : (
              sortedJobs.map((job) => (
                <div key={job.id} className="border border-slate-700/50 rounded-lg bg-slate-800/30 overflow-hidden">
                  <div
                    className="p-4 flex items-center gap-3 cursor-pointer hover:bg-slate-800/50 transition-colors"
                    onClick={() => setExpandedJob(expandedJob === job.id ? null : job.id)}
                  >
                    <ChevronDown
                      className={`w-4 h-4 text-slate-400 transition-transform ${
                        expandedJob === job.id ? "rotate-180" : ""
                      }`}
                    />

                    <div className="flex items-center gap-2 flex-shrink-0">{getStatusIcon(job.status)}</div>

                    <div className="flex-1 grid grid-cols-1 md:grid-cols-5 gap-4 items-center">
                      <div>
                        <p className="font-mono text-cyan-400 text-sm">{job.id.slice(0, 8)}</p>
                        <p className="text-xs text-slate-400 mt-1">{job.transformation}</p>
                      </div>
                      <p className="text-slate-300 text-sm hidden md:block">
                        {job.image_size.width}×{job.image_size.height}
                      </p>
                      <div className="flex items-center gap-2">
                        <div className="w-24 bg-slate-700/50 rounded-full h-2 overflow-hidden">
                          <div
                            className="bg-gradient-to-r from-cyan-500 to-blue-500 h-full transition-all"
                            style={{
                              width: `${job.progress}%`,
                            }}
                          ></div>
                        </div>
                        <span className="text-xs text-slate-400 w-12">{Math.round(job.progress)}%</span>
                      </div>
                      <p className="text-slate-400 text-xs hidden md:block">
                        {formatDuration(job.created_at, job.updated_at)}
                      </p>
                      <Badge className={`${getStatusBadgeVariant(job.status)} border w-fit`}>
                        {job.status.charAt(0).toUpperCase() + job.status.slice(1)}
                      </Badge>
                    </div>
                  </div>

                  {expandedJob === job.id && (
                    <div className="border-t border-slate-700/50 p-4 bg-slate-900/50 space-y-3">
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                        <div>
                          <p className="text-slate-400 text-xs mb-1">Created</p>
                          <p className="text-slate-200">{new Date(job.created_at).toLocaleString()}</p>
                        </div>
                        <div>
                          <p className="text-slate-400 text-xs mb-1">Tiles Completed</p>
                          <p className="text-slate-200">
                            {job.completed_tiles}/{job.total_tiles}
                          </p>
                        </div>
                        <div>
                          <p className="text-slate-400 text-xs mb-1">File Size</p>
                          <p className="text-slate-200">{(job.file_size / 1024 / 1024).toFixed(2)} MB</p>
                        </div>
                        <div>
                          <p className="text-slate-400 text-xs mb-1">Duration</p>
                          <p className="text-slate-200">{formatDuration(job.created_at, job.updated_at)}</p>
                        </div>
                      </div>

                      <div className="flex gap-2 pt-2">
                        {job.status === "completed" && (
                          <Button
                            onClick={() => handleDownloadJob(job.id, job.file_name)}
                            size="sm"
                            className="gap-2 text-xs bg-gradient-to-r from-cyan-500 to-blue-500"
                          >
                            <Download className="w-3 h-3" />
                            Download Result
                          </Button>
                        )}
                        <Button
                          variant="destructive"
                          size="sm"
                          onClick={() => handleDeleteJob(job.id)}
                          className="gap-2 text-xs"
                        >
                          <Trash2 className="w-3 h-3" />
                          Delete
                        </Button>
                      </div>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </CardContent>
      </Card>

      {/* Summary Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card className="border-slate-800 bg-slate-900/50 backdrop-blur">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-slate-300">Total Jobs</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold text-white">{jobs.length}</p>
          </CardContent>
        </Card>

        <Card className="border-slate-800 bg-slate-900/50 backdrop-blur">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-slate-300">Completed</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold text-green-500">{jobs.filter((j) => j.status === "completed").length}</p>
          </CardContent>
        </Card>

        <Card className="border-slate-800 bg-slate-900/50 backdrop-blur">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-slate-300">Processing</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold text-blue-500">{jobs.filter((j) => j.status === "processing").length}</p>
          </CardContent>
        </Card>

        <Card className="border-slate-800 bg-slate-900/50 backdrop-blur">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-slate-300">Failed</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold text-red-500">{jobs.filter((j) => j.status === "failed").length}</p>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
