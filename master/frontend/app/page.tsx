"use client"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { UploadSection } from "@/components/upload-section"
import { MonitoringDashboard } from "@/components/monitoring-dashboard"
import { JobHistory } from "@/components/job-history"
import { RealtimeStats } from "@/components/realtime-stats"
import { Header } from "@/components/header"
import { BackendConfig } from "@/components/backend-config"
import { NetworkStatus } from "@/components/network-status"

export default function Home() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-slate-950 to-background">
      <Header />
      <main className="container mx-auto px-4 py-8">
        {/* Configuration Section */}
        <div className="mb-8 space-y-4">
          <BackendConfig />
          <NetworkStatus />
        </div>

        <div className="mb-8">
          <h2 className="text-lg font-semibold text-white mb-4">System Overview</h2>
          <RealtimeStats />
        </div>

        <Tabs defaultValue="upload" className="w-full">
          <TabsList className="grid w-full grid-cols-3 mb-8">
            <TabsTrigger value="upload" className="text-sm font-medium">
              Upload & Process
            </TabsTrigger>
            <TabsTrigger value="monitor" className="text-sm font-medium">
              Node Monitoring
            </TabsTrigger>
            <TabsTrigger value="history" className="text-sm font-medium">
              Job History
            </TabsTrigger>
          </TabsList>

          <TabsContent value="upload" className="space-y-6">
            <UploadSection />
          </TabsContent>

          <TabsContent value="monitor" className="space-y-6">
            <MonitoringDashboard />
          </TabsContent>

          <TabsContent value="history" className="space-y-6">
            <JobHistory />
          </TabsContent>
        </Tabs>
      </main>
    </div>
  )
}
