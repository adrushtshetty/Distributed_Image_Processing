import { type NextRequest, NextResponse } from "next/server"

// Store worker heartbeats in memory (in production, use a database)
const workers = new Map<string, any>()

export async function GET(request: NextRequest) {
  try {
    const activeWorkers = Array.from(workers.values()).filter((worker) => {
      const lastHeartbeat = new Date(worker.lastHeartbeat)
      const timeSinceHeartbeat = Date.now() - lastHeartbeat.getTime()
      // Worker is active if heartbeat within 30 seconds
      return timeSinceHeartbeat < 30000
    })

    return NextResponse.json({
      workers: activeWorkers,
      total: activeWorkers.length,
      timestamp: new Date(),
    })
  } catch (error) {
    console.error("[v0] Error fetching workers:", error)
    return NextResponse.json({ error: "Failed to fetch workers" }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { workerId, status, currentJob, jobProgress, tilesProcessed, cpuUsage } = body

    if (!workerId) {
      return NextResponse.json({ error: "Worker ID required" }, { status: 400 })
    }

    const workerRecord = {
      id: workerId,
      name: `Worker Node ${workerId}`,
      status: status || "healthy",
      lastHeartbeat: new Date(),
      currentJob: currentJob || null,
      jobProgress: jobProgress || 0,
      tilesProcessed: tilesProcessed || 0,
      cpuUsage: cpuUsage || 0,
    }

    workers.set(workerId, workerRecord)
    console.log(`[v0] Heartbeat received from ${workerId}`)

    return NextResponse.json({
      message: "Heartbeat recorded",
      worker: workerRecord,
    })
  } catch (error) {
    console.error("[v0] Error recording heartbeat:", error)
    return NextResponse.json({ error: "Failed to record heartbeat" }, { status: 500 })
  }
}
