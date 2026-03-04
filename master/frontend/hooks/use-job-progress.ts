"use client"

import { useEffect, useState, useCallback } from "react"
import { useConfig } from "@/lib/config-context"
import { createApiClient } from "@/lib/api-client"

interface JobProgress {
  id: string
  fileName: string
  transformation: string
  tilesToProcess: number
  tilesCompleted: number
  progress: number
  status: "processing" | "completed" | "failed"
  createdAt: Date
  updatedAt: Date
}

export function useJobProgress(jobId: string | null, intervalMs = 3000) {
  const { backendUrl, isConfigured } = useConfig()
  const [job, setJob] = useState<JobProgress | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const fetchJobProgress = useCallback(async () => {
    if (!jobId || !isConfigured || !backendUrl) return

    setIsLoading(true)
    try {
      const apiClient = createApiClient(backendUrl)
      const data = await apiClient.getJob(jobId)
      const progress = (data.completed_tiles / data.total_tiles) * 100

      setJob({
        id: data.id,
        fileName: data.file_name,
        transformation: data.transformation,
        tilesToProcess: data.total_tiles,
        tilesCompleted: data.completed_tiles,
        progress: Math.min(100, progress),
        status: data.status,
        createdAt: new Date(data.created_at),
        updatedAt: new Date(data.updated_at),
      })
      setError(null)
    } catch (err) {
      console.error("[v0] Error fetching job progress:", err)
      setError(err instanceof Error ? err.message : "Failed to fetch job progress")
    } finally {
      setIsLoading(false)
    }
  }, [jobId, backendUrl, isConfigured])

  useEffect(() => {
    if (!jobId || !isConfigured) return

    fetchJobProgress()
    const interval = setInterval(fetchJobProgress, intervalMs)
    return () => clearInterval(interval)
  }, [jobId, fetchJobProgress, intervalMs, isConfigured])

  return { job, isLoading, error, refetch: fetchJobProgress }
}
