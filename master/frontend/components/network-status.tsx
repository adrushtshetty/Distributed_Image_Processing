"use client"
import { useEffect, useState } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { useConfig } from "@/lib/config-context"
import { createApiClient } from "@/lib/api-client"
import { Activity, Server, Circle } from "lucide-react"

interface BrokerStatus {
  name: string
  status: "connected" | "disconnected"
  address: string
}

interface WorkerStatus {
  id: string
  name: string
  status: "online" | "offline"
}

export function NetworkStatus() {
  const { backendUrl, isConfigured } = useConfig()
  const [broker, setBroker] = useState<BrokerStatus | null>(null)
  const [workers, setWorkers] = useState<WorkerStatus[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!isConfigured || !backendUrl) {
      setLoading(false)
      return
    }

    const fetchNetworkStatus = async () => {
      try {
        const apiClient = createApiClient(backendUrl)
        const health = await apiClient.getHealth()
        const workersData = await apiClient.getWorkers()

        setBroker({
          name: "Kafka Broker",
          status: health.kafka_connected ? "connected" : "disconnected",
          address: "kafka:9092",
        })

        if (health.active_workers > 0) {
          const activeWorkers = workersData.slice(0, 2).map((w: any, idx: number) => ({
            id: w.id || `worker-${idx + 1}`,
            name: w.name || `Worker ${idx + 1}`,
            status: w.status === "healthy" ? "online" : "offline",
          }))

          // Ensure exactly 2 workers displayed
          while (activeWorkers.length < 2) {
            activeWorkers.push({
              id: `worker-${activeWorkers.length + 1}`,
              name: `Worker ${activeWorkers.length + 1}`,
              status: "offline",
            })
          }
          setWorkers(activeWorkers)
        } else {
          setWorkers([
            { id: "worker-1", name: "Worker 1", status: "offline" },
            { id: "worker-2", name: "Worker 2", status: "offline" },
          ])
        }
      } catch (error) {
        console.error("[v0] Failed to fetch network status:", error)
        setBroker({
          name: "Kafka Broker",
          status: "disconnected",
          address: "kafka:9092",
        })
        setWorkers([
          { id: "worker-1", name: "Worker 1", status: "offline" },
          { id: "worker-2", name: "Worker 2", status: "offline" },
        ])
      } finally {
        setLoading(false)
      }
    }

    fetchNetworkStatus()
    const interval = setInterval(fetchNetworkStatus, 5000)
    return () => clearInterval(interval)
  }, [backendUrl, isConfigured])

  if (!isConfigured) {
    return (
      <Card className="border-slate-800 bg-slate-900/50 backdrop-blur">
        <CardHeader>
          <CardTitle className="text-white flex items-center gap-2">
            <Activity className="w-5 h-5" />
            Network Status
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-slate-400 text-sm">Configure backend to view network status</p>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card className="border-slate-800 bg-slate-900/50 backdrop-blur">
      <CardHeader>
        <CardTitle className="text-white flex items-center gap-2">
          <Activity className="w-5 h-5" />
          Network Status
        </CardTitle>
        <CardDescription>Live system topology and connections</CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Broker Section */}
        <div>
          <h3 className="text-sm font-semibold text-slate-300 mb-3 flex items-center gap-2">
            <Server className="w-4 h-4 text-cyan-500" />
            Message Broker
          </h3>
          <div className="flex items-center gap-3 p-4 bg-slate-800/50 rounded-lg border border-slate-700">
            <Circle
              className={`w-3 h-3 ${broker?.status === "connected" ? "fill-green-500 text-green-500 animate-pulse" : "fill-red-500 text-red-500"}`}
            />
            <div className="flex-1">
              <p className="text-sm font-medium text-white">{broker?.name}</p>
              <p className="text-xs text-slate-400">{broker?.address}</p>
            </div>
            <span
              className={`text-xs font-semibold px-2 py-1 rounded ${broker?.status === "connected" ? "bg-green-900/50 text-green-400" : "bg-red-900/50 text-red-400"}`}
            >
              {broker?.status === "connected" ? "Connected" : "Disconnected"}
            </span>
          </div>
        </div>

        {/* Workers Section */}
        <div>
          <h3 className="text-sm font-semibold text-slate-300 mb-3 flex items-center gap-2">
            <Server className="w-4 h-4 text-blue-500" />
            Worker Nodes
          </h3>
          <div className="space-y-2">
            {workers.map((worker, idx) => (
              <div
                key={worker.id}
                className="flex items-center gap-3 p-3 bg-slate-800/50 rounded-lg border border-slate-700"
              >
                <Circle
                  className={`w-3 h-3 ${worker.status === "online" ? "fill-green-500 text-green-500 animate-pulse" : "fill-slate-500 text-slate-500"}`}
                />
                <div className="flex-1">
                  <p className="text-sm font-medium text-white">{worker.name}</p>
                  <p className="text-xs text-slate-400">Partition {idx}</p>
                </div>
                <span
                  className={`text-xs font-semibold px-2 py-1 rounded ${worker.status === "online" ? "bg-green-900/50 text-green-400" : "bg-slate-900/50 text-slate-400"}`}
                >
                  {worker.status === "online" ? "Online" : "Offline"}
                </span>
              </div>
            ))}
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
