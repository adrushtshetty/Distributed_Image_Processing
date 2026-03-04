"use client"

import { useWorkerHeartbeat } from "@/hooks/use-worker-heartbeat"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Activity, Radio, Zap } from "lucide-react"

export function MonitoringDashboard() {
  const { workers, isLoading } = useWorkerHeartbeat(2000)

  const formatTime = (date: Date) => {
    const now = new Date()
    const seconds = Math.floor((now.getTime() - date.getTime()) / 1000)
    if (seconds < 60) return `${seconds}s ago`
    return `${Math.floor(seconds / 60)}m ago`
  }

  return (
    <div className="space-y-6">
      <Card className="border-slate-800 bg-gradient-to-br from-slate-900 to-slate-900/50 backdrop-blur">
        <CardHeader>
          <CardTitle className="text-white flex items-center gap-2">
            <Radio className="w-5 h-5 text-cyan-500" />
            Real-time Node Monitoring
          </CardTitle>
          <CardDescription>Live heartbeat and job progress tracking</CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading && workers.length === 0 ? (
            <div className="text-center py-8 text-slate-400">
              <p>Loading worker status...</p>
            </div>
          ) : workers.length === 0 ? (
            <div className="text-center py-8 text-slate-400">
              <p>No active workers</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-2 gap-4">
              {workers.map((worker) => (
                <div
                  key={worker.id}
                  className="border border-slate-700 rounded-lg p-5 bg-slate-800/40 hover:bg-slate-800/60 transition-colors"
                >
                  {/* Header */}
                  <div className="flex items-start justify-between mb-4">
                    <div className="flex-1">
                      <h3 className="font-semibold text-white text-sm">{worker.name}</h3>
                      <p className="text-xs text-slate-400 mt-1">Last heartbeat: {formatTime(worker.lastHeartbeat)}</p>
                    </div>
                    <div
                      className={`w-3 h-3 rounded-full ${
                        worker.status === "healthy"
                          ? "bg-green-500 animate-pulse"
                          : worker.status === "warning"
                            ? "bg-yellow-500 animate-pulse"
                            : "bg-red-500"
                      }`}
                    ></div>
                  </div>

                  {/* Current Job */}
                  {worker.currentJob && (
                    <div className="mb-4 space-y-2">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-slate-300 flex items-center gap-1">
                          <Activity className="w-3 h-3" />
                          Job: {worker.currentJob}
                        </span>
                        <span className="text-slate-400">{Math.round(worker.jobProgress)}%</span>
                      </div>
                      <div className="w-full bg-slate-700/50 rounded-full h-2 overflow-hidden">
                        <div
                          className="bg-gradient-to-r from-cyan-500 to-blue-500 h-full rounded-full transition-all duration-300"
                          style={{ width: `${worker.jobProgress}%` }}
                        ></div>
                      </div>
                    </div>
                  )}

                  {/* Stats */}
                  <div className="grid grid-cols-2 gap-3 text-xs">
                    <div className="bg-slate-700/30 rounded p-2">
                      <p className="text-slate-400">Tiles Processed</p>
                      <p className="text-white font-semibold mt-1">{worker.tilesProcessed}</p>
                    </div>
                    <div className="bg-slate-700/30 rounded p-2 flex items-center gap-2">
                      <Zap className="w-4 h-4 text-yellow-500" />
                      <div>
                        <p className="text-slate-400">CPU Usage</p>
                        <p className="text-white font-semibold">{Math.round(worker.cpuUsage)}%</p>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* System Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="border-slate-800 bg-slate-900/50 backdrop-blur">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-slate-300">Active Workers</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold text-cyan-500">{workers.filter((w) => w.status !== "offline").length}</p>
            <p className="text-xs text-slate-400 mt-2">{workers.length} total nodes</p>
          </CardContent>
        </Card>

        <Card className="border-slate-800 bg-slate-900/50 backdrop-blur">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-slate-300">Avg CPU Usage</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold text-blue-500">
              {workers.length > 0 ? Math.round(workers.reduce((sum, w) => sum + w.cpuUsage, 0) / workers.length) : 0}%
            </p>
            <p className="text-xs text-slate-400 mt-2">Across all workers</p>
          </CardContent>
        </Card>

        <Card className="border-slate-800 bg-slate-900/50 backdrop-blur">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-slate-300">Tiles Processed</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold text-purple-500">
              {workers.reduce((sum, w) => sum + w.tilesProcessed, 0)}
            </p>
            <p className="text-xs text-slate-400 mt-2">In current session</p>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
