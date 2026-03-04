"use client"

import type React from "react"

import { useState, useRef } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Upload, Loader2, CheckCircle2, AlertCircle } from "lucide-react"
import { TransformationSelector } from "./transformation-selector"
import { useConfig } from "@/lib/config-context"
import { createApiClient } from "@/lib/api-client"

const TRANSFORMATIONS = [
  { id: "grayscale", name: "Grayscale", description: "Convert to grayscale" },
  { id: "blur", name: "Blur", description: "Apply Gaussian blur" },
  { id: "edge_detection", name: "Edge Detection", description: "Detect edges using Canny" },
  { id: "sharpen", name: "Sharpen", description: "Enhance image details" },
]

export function UploadSection() {
  const { backendUrl, isConfigured } = useConfig()
  const [file, setFile] = useState<File | null>(null)
  const [preview, setPreview] = useState<string | null>(null)
  const [selectedTransform, setSelectedTransform] = useState("grayscale")
  const [isProcessing, setIsProcessing] = useState(false)
  const [jobId, setJobId] = useState<string | null>(null)
  const [status, setStatus] = useState<"idle" | "processing" | "success" | "error">("idle")
  const fileInputRef = useRef<HTMLInputElement>(null)

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0]
    if (selectedFile) {
      setFile(selectedFile)
      const reader = new FileReader()
      reader.onload = (event) => {
        setPreview(event.target?.result as string)
      }
      reader.readAsDataURL(selectedFile)
      setStatus("idle")
    }
  }

  const handleSubmit = async () => {
    if (!file || !isConfigured) return

    setIsProcessing(true)
    setStatus("processing")

    try {
      const apiClient = createApiClient(backendUrl)
      const data = await apiClient.processImage(file, selectedTransform)
      setJobId(data.job_id)
      setStatus("success")
    } catch (error) {
      console.error("[v0] Upload error:", error)
      setStatus("error")
    } finally {
      setIsProcessing(false)
    }
  }

  if (!isConfigured) {
    return (
      <Card className="border-slate-800 bg-slate-900/50 backdrop-blur">
        <CardHeader>
          <CardTitle className="text-white">Upload Image</CardTitle>
          <CardDescription>Configure backend first to upload images</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="p-4 bg-yellow-900/30 border border-yellow-700/50 rounded-lg">
            <p className="text-yellow-400 text-sm">
              Please configure your backend API endpoint in the configuration section above.
            </p>
          </div>
        </CardContent>
      </Card>
    )
  }

  return (
    <div className="space-y-6">
      <Card className="border-slate-800 bg-slate-900/50 backdrop-blur">
        <CardHeader>
          <CardTitle className="text-white">Upload Image</CardTitle>
          <CardDescription>Upload an image to process across worker nodes</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Upload Area */}
            <div
              className="border-2 border-dashed border-slate-700 rounded-lg p-8 text-center cursor-pointer hover:border-cyan-500/50 transition-colors bg-slate-800/30"
              onClick={() => fileInputRef.current?.click()}
            >
              <input ref={fileInputRef} type="file" accept="image/*" onChange={handleFileChange} className="hidden" />
              <Upload className="w-12 h-12 text-slate-400 mx-auto mb-3" />
              <p className="text-sm text-slate-300 mb-1">Drag and drop or click to select</p>
              <p className="text-xs text-slate-500">Minimum 1024×1024px</p>
              {file && (
                <p className="text-xs text-green-400 mt-3 flex items-center justify-center gap-1">
                  <CheckCircle2 className="w-4 h-4" />
                  {file.name}
                </p>
              )}
            </div>

            {/* Preview */}
            {preview && (
              <div className="border border-slate-700 rounded-lg overflow-hidden bg-slate-800/30">
                <img src={preview || "/placeholder.svg"} alt="Preview" className="w-full h-64 object-cover" />
              </div>
            )}
          </div>

          {/* Transformation Selection */}
          <TransformationSelector
            selectedTransform={selectedTransform}
            onTransformChange={setSelectedTransform}
            isProcessing={isProcessing}
          />

          {/* Submit Button */}
          <div className="flex gap-3">
            <Button
              onClick={handleSubmit}
              disabled={!file || isProcessing}
              className="flex-1 bg-gradient-to-r from-cyan-500 to-blue-500 hover:from-cyan-600 hover:to-blue-600 text-white border-0"
            >
              {isProcessing ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Processing...
                </>
              ) : (
                "Submit for Processing"
              )}
            </Button>
            {file && (
              <Button
                variant="outline"
                onClick={() => {
                  setFile(null)
                  setPreview(null)
                  setStatus("idle")
                  setJobId(null)
                }}
                className="border-slate-700 text-slate-300 hover:bg-slate-800"
              >
                Clear
              </Button>
            )}
          </div>

          {/* Status Messages */}
          {status === "success" && jobId && (
            <div className="bg-green-900/30 border border-green-700/50 rounded-lg p-4 flex gap-3">
              <CheckCircle2 className="w-5 h-5 text-green-500 flex-shrink-0 mt-0.5" />
              <div className="text-sm">
                <p className="text-green-300 font-medium">Processing started</p>
                <p className="text-green-400/70 text-xs mt-1">Job ID: {jobId}</p>
              </div>
            </div>
          )}

          {status === "error" && (
            <div className="bg-red-900/30 border border-red-700/50 rounded-lg p-4 flex gap-3">
              <AlertCircle className="w-5 h-5 text-red-500 flex-shrink-0 mt-0.5" />
              <div className="text-sm">
                <p className="text-red-300 font-medium">Processing failed</p>
                <p className="text-red-400/70 text-xs mt-1">Check your backend connection and try again</p>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
