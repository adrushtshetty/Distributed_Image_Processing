"use client"

import { useWorkerHeartbeat } from "@/hooks/use-worker-heartbeat"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Activity, Zap } from "lucide-react"

export function RealtimeStats() {
  const { workers, isLoading, error } = useWorkerHeartbeat(2000)

  const totalWorkers = workers.length
  const healthyWorkers = workers.filter((w) => w.status === "healthy").length
  const warningWorkers = workers.filter((w) => w.status === "warning").length
  const offlineWorkers = workers.filter((w) => w.status === "offline").length

  const avgCpuUsage =
    workers.length > 0
      ? Math.round(workers.reduce((sum, w) => sum + (isNaN(w.cpuUsage) ? 0 : w.cpuUsage), 0) / workers.length)
      : 0
  const totalTilesProcessed = workers.reduce((sum, w) => sum + (w.tilesProcessed || 0), 0)
  const activeJobCount = workers.filter((w) => w.currentJob).length

  return (
    <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
      <Card className="border-slate-800 bg-slate-900/50 backdrop-blur">
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-medium text-slate-300 flex items-center gap-2">
            <Activity className="w-4 h-4" />
            Worker Health
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs text-green-400">Healthy</span>
            <span className="text-sm font-bold text-green-500">{healthyWorkers}</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-xs text-yellow-400">Warning</span>
            <span className="text-sm font-bold text-yellow-500">{warningWorkers}</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-xs text-red-400">Offline</span>
            <span className="text-sm font-bold text-red-500">{offlineWorkers}</span>
          </div>
          <div className="border-t border-slate-700/50 pt-2 mt-2">
            <span className="text-xs text-slate-400">Total: {totalWorkers}</span>
          </div>
        </CardContent>
      </Card>

      <Card className="border-slate-800 bg-slate-900/50 backdrop-blur">
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-medium text-slate-300 flex items-center gap-2">
            <Zap className="w-4 h-4" />
            System Load
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-3xl font-bold text-blue-500">{isNaN(avgCpuUsage) ? 0 : avgCpuUsage}%</p>
          <p className="text-xs text-slate-400 mt-2">Average CPU usage</p>
          <div className="mt-3 w-full bg-slate-700/50 rounded-full h-2">
            <div
              className="bg-gradient-to-r from-blue-500 to-cyan-500 h-full rounded-full"
              style={{ width: `${isNaN(avgCpuUsage) ? 0 : Math.min(avgCpuUsage, 100)}%` }}
            ></div>
          </div>
        </CardContent>
      </Card>

      <Card className="border-slate-800 bg-slate-900/50 backdrop-blur">
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-medium text-slate-300 flex items-center gap-2">
            <Activity className="w-4 h-4" />
            Active Jobs
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-3xl font-bold text-purple-500">{activeJobCount}</p>
          <p className="text-xs text-slate-400 mt-2">Currently processing</p>
        </CardContent>
      </Card>

      <Card className="border-slate-800 bg-slate-900/50 backdrop-blur">
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-medium text-slate-300 flex items-center gap-2">
            <Zap className="w-4 h-4" />
            Throughput
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-3xl font-bold text-cyan-500">{totalTilesProcessed}</p>
          <p className="text-xs text-slate-400 mt-2">Tiles processed</p>
        </CardContent>
      </Card>
    </div>
  )
}
