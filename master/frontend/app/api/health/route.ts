import { NextResponse } from "next/server"

export async function GET() {
  return NextResponse.json({
    status: "healthy",
    timestamp: new Date(),
    service: "Distributed Image Processor API",
    version: "1.0.0",
    endpoints: {
      processImage: "POST /api/process-image",
      getJobs: "GET /api/jobs",
      deleteJob: "DELETE /api/jobs?id=JOB_ID",
      getWorkers: "GET /api/workers",
      recordHeartbeat: "POST /api/workers",
    },
  })
}
