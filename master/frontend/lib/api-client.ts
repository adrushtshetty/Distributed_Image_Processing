interface Job {
  id: string
  file_name: string
  file_size: number
  transformation: string
  total_tiles: number
  completed_tiles: number
  status: "pending" | "processing" | "completed" | "failed"
  created_at: string
  updated_at: string
}

interface Worker {
  id: string
  name: string
  status: "healthy" | "warning" | "offline"
  current_job: string | null
  job_progress: number
  tiles_processed: number
  cpu_usage: number
  last_heartbeat: string
}

interface NetworkStatus {
  broker: {
    name: string
    status: "connected" | "disconnected"
    address: string
  }
  workers: Array<{
    id: string
    name: string
    status: "online" | "offline"
  }>
}

export function createApiClient(backendUrl: string) {
  return {
    async processImage(file: File, transformation: string): Promise<{ job_id: string }> {
      const formData = new FormData()
      formData.append("file", file)
      formData.append("transformation", transformation)
      console.log("UPloading to ", `${backendUrl}/api/upload`);

      const response = await fetch(`${backendUrl}/api/upload`, {
        method: "POST",
        body: formData,
      })
      console.log("Response: ", response);

      if (response.status == 400) {
        throw new Error("Image size must be 1024 x 1024 atleast")
      }

      return response.json()
    },

    async getJobs(): Promise<Job[]> {
      const response = await fetch(`${backendUrl}/api/jobs`)
      if (!response.ok) {
        throw new Error("Failed to fetch jobs")
      }
      const data = await response.json()
      return data.jobs || []
    },

    async getJob(jobId: string): Promise<Job> {
      const response = await fetch(`${backendUrl}/api/jobs?job_id=${jobId}`)
      if (!response.ok) {
        throw new Error("Job not found")
      }
      return response.json()
    },

    async getJobProgress(jobId: string): Promise<any> {
      const response = await fetch(`${backendUrl}/api/jobs/${jobId}/progress`)
      if (!response.ok) {
        throw new Error("Failed to fetch progress")
      }
      return response.json()
    },

    async downloadJob(jobId: string): Promise<Blob> {
      const response = await fetch(`${backendUrl}/api/jobs/${jobId}/download`)
      if (!response.ok) {
        throw new Error("Failed to download result")
      }
      return response.blob()
    },

    async deleteJob(jobId: string): Promise<void> {
      const response = await fetch(`${backendUrl}/api/jobs/${jobId}`, {
        method: "DELETE",
      })
      if (!response.ok) {
        throw new Error("Failed to delete job")
      }
    },

    async getWorkers(): Promise<Worker[]> {
      const response = await fetch(`${backendUrl}/api/workers`)
      if (!response.ok) {
        throw new Error("Failed to fetch workers")
      }
      const data = await response.json()
      return data.workers || []
    },

    async getHealth(): Promise<any> {
      const response = await fetch(`${backendUrl}/api/health`)
      if (!response.ok) {
        throw new Error("API health check failed")
      }
      return response.json()
    },

    async getNetworkStatus(): Promise<NetworkStatus> {
      const response = await fetch(`${backendUrl}/api/health`)
      if (!response.ok) {
        throw new Error("Failed to fetch network status")
      }
      const health = await response.json()

      return {
        broker: {
          name: "Kafka Broker",
          status: health.kafka_connected ? "connected" : "disconnected",
          address: "kafka:9092",
        },
        workers:
          health.active_workers > 0
            ? [
                { id: "worker-1", name: "Worker 1", status: "online" },
                { id: "worker-2", name: "Worker 2", status: "online" },
              ]
            : [],
      }
    },
  }
}
