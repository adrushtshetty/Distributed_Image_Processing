import { type NextRequest, NextResponse } from "next/server"

// Store jobs in memory (in production, use a database)
const jobs = new Map<string, any>()

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData()
    const file = formData.get("file") as File
    const transformation = formData.get("transformation") as string

    if (!file) {
      return NextResponse.json({ error: "No file provided" }, { status: 400 })
    }

    if (!transformation) {
      return NextResponse.json({ error: "No transformation specified" }, { status: 400 })
    }

    const jobId = `JOB-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`

    const fileSizeInMB = file.size / (1024 * 1024)
    const tilesToProcess = Math.ceil(fileSizeInMB * 4) // Rough estimate

    const jobRecord = {
      id: jobId,
      fileName: file.name,
      fileSize: file.size,
      transformation,
      tilesToProcess,
      tilesCompleted: 0,
      status: "processing",
      createdAt: new Date(),
      updatedAt: new Date(),
      workerNodes: [],
    }

    jobs.set(jobId, jobRecord)

    console.log(`[v0] Job created: ${jobId} for transformation: ${transformation}`)

    return NextResponse.json(
      {
        jobId,
        message: "Image processing started",
        jobRecord,
      },
      { status: 202 },
    )
  } catch (error) {
    console.error("[v0] Error processing image:", error)
    return NextResponse.json({ error: "Failed to process image" }, { status: 500 })
  }
}
