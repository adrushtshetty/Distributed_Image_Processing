"use client"

import { useEffect, useState, useCallback } from "react"
import { useConfig } from "@/lib/config-context"
import { createApiClient } from "@/lib/api-client"

interface Worker {
  id: string
  name: string
  status: "healthy" | "warning" | "offline"
  lastHeartbeat: Date
  currentJob: string | null
  jobProgress: number
  tilesProcessed: number
  cpuUsage: number
}

export function useWorkerHeartbeat(intervalMs = 2000) {
  const { backendUrl, isConfigured } = useConfig()
  const [workers, setWorkers] = useState<Worker[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const determineWorkerStatus = (lastHeartbeat: string | Date): "healthy" | "warning" | "offline" => {
    const time = new Date(lastHeartbeat)
    const timeSinceHeartbeat = Date.now() - time.getTime()

    if (timeSinceHeartbeat < 5000) return "healthy"
    if (timeSinceHeartbeat < 15000) return "warning"
    return "offline"
  }

  const fetchWorkers = useCallback(async () => {
    if (!isConfigured || !backendUrl) {
      setWorkers([])
      return
    }

    setIsLoading(true)
    try {
      const apiClient = createApiClient(backendUrl)
      const data = await apiClient.getWorkers()
      const processedWorkers = data.map((worker: any) => {
        const cpuUsage = Number.parseFloat(worker.cpu_usage) || 0
        return {
          id: worker.id,
          name: worker.name,
          status: determineWorkerStatus(worker.last_heartbeat),
          lastHeartbeat: new Date(worker.last_heartbeat),
          currentJob: worker.current_job || null,
          jobProgress: Number.parseInt(worker.job_progress) || 0,
          tilesProcessed: Number.parseInt(worker.tiles_processed) || 0,
          cpuUsage: isNaN(cpuUsage) ? 0 : cpuUsage,
        }
      })
      setWorkers(processedWorkers)
      setError(null)
    } catch (err) {
      console.error("[v0] Error fetching workers:", err)
      setError(err instanceof Error ? err.message : "Failed to fetch workers")
    } finally {
      setIsLoading(false)
    }
  }, [backendUrl, isConfigured])

  useEffect(() => {
    if (!isConfigured) return

    fetchWorkers()
    const interval = setInterval(fetchWorkers, intervalMs)
    return () => clearInterval(interval)
  }, [fetchWorkers, intervalMs, isConfigured])

  return { workers, isLoading, error, refetch: fetchWorkers }
}
