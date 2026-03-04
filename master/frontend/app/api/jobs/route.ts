import { type NextRequest, NextResponse } from "next/server"

// Store jobs in memory (in production, use a database)
const jobs = new Map<string, any>()

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const jobId = searchParams.get("id")

    if (jobId) {
      const job = jobs.get(jobId)
      if (!job) {
        return NextResponse.json({ error: "Job not found" }, { status: 404 })
      }
      return NextResponse.json(job)
    }

    const allJobs = Array.from(jobs.values())
    return NextResponse.json({ jobs: allJobs, total: allJobs.length })
  } catch (error) {
    console.error("[v0] Error fetching jobs:", error)
    return NextResponse.json({ error: "Failed to fetch jobs" }, { status: 500 })
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const jobId = searchParams.get("id")

    if (!jobId) {
      return NextResponse.json({ error: "Job ID required" }, { status: 400 })
    }

    const deleted = jobs.delete(jobId)
    if (!deleted) {
      return NextResponse.json({ error: "Job not found" }, { status: 404 })
    }

    console.log(`[v0] Job deleted: ${jobId}`)
    return NextResponse.json({ message: "Job deleted successfully" })
  } catch (error) {
    console.error("[v0] Error deleting job:", error)
    return NextResponse.json({ error: "Failed to delete job" }, { status: 500 })
  }
}
