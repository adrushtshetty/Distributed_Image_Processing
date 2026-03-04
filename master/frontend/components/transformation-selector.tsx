"use client"

import type React from "react"

import { useState } from "react"
import { Card } from "@/components/ui/card"
import { Info } from "lucide-react"

interface Transformation {
  id: string
  name: string
  description: string
  icon: React.ReactNode
  details: string
  processingTime: string
}

const TRANSFORMATIONS: Transformation[] = [
  {
    id: "grayscale",
    name: "Grayscale",
    description: "Convert to grayscale",
    icon: (
      <div className="w-12 h-12 bg-gradient-to-br from-gray-300 to-gray-600 rounded-lg flex items-center justify-center text-sm font-bold text-gray-800">
        B/W
      </div>
    ),
    details:
      "Converts RGB image to grayscale by calculating luminance values. Good for removing color information while preserving detail.",
    processingTime: "~2s per tile",
  },
  {
    id: "blur",
    name: "Blur",
    description: "Apply Gaussian blur",
    icon: (
      <div className="w-12 h-12 bg-gradient-to-br from-blue-300 to-blue-600 rounded-lg flex items-center justify-center text-sm font-bold text-blue-900">
        ◯
      </div>
    ),
    details: "Applies Gaussian blur filter for smoothing. Useful for noise reduction and creating soft focus effects.",
    processingTime: "~3s per tile",
  },
  {
    id: "edge_detection",
    name: "Edge Detection",
    description: "Detect edges using Canny",
    icon: (
      <div className="w-12 h-12 bg-gradient-to-br from-purple-300 to-purple-600 rounded-lg flex items-center justify-center text-sm font-bold text-purple-900">
        ◊
      </div>
    ),
    details: "Uses Canny algorithm for edge detection. Highlights boundaries and transitions in the image.",
    processingTime: "~4s per tile",
  },
  {
    id: "sharpen",
    name: "Sharpen",
    description: "Enhance image details",
    icon: (
      <div className="w-12 h-12 bg-gradient-to-br from-orange-300 to-orange-600 rounded-lg flex items-center justify-center text-sm font-bold text-orange-900">
        ✦
      </div>
    ),
    details: "Sharpens image details and enhances edges. Increases clarity and definition of features.",
    processingTime: "~3.5s per tile",
  },
]

interface TransformationSelectorProps {
  selectedTransform: string
  onTransformChange: (transformId: string) => void
  isProcessing?: boolean
}

export function TransformationSelector({
  selectedTransform,
  onTransformChange,
  isProcessing = false,
}: TransformationSelectorProps) {
  const [showDetails, setShowDetails] = useState<string | null>(selectedTransform)
  const [hoveredTransform, setHoveredTransform] = useState<string | null>(null)

  const selectedTransformData = TRANSFORMATIONS.find((t) => t.id === selectedTransform)

  return (
    <div className="space-y-4">
      <div>
        <label className="text-sm font-medium text-slate-300 block mb-3">Select Transformation</label>
        <p className="text-xs text-slate-400 mb-4">
          Choose a processing effect to apply. Processing time varies by transformation complexity.
        </p>
      </div>

      {/* Grid of transformation options */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {TRANSFORMATIONS.map((transform) => (
          <button
            key={transform.id}
            onClick={() => {
              onTransformChange(transform.id)
              setShowDetails(transform.id)
            }}
            disabled={isProcessing}
            className={`p-4 rounded-lg border-2 transition-all duration-200 flex flex-col items-center gap-2 text-center ${
              selectedTransform === transform.id
                ? "border-cyan-500 bg-cyan-500/10"
                : "border-slate-700 bg-slate-800/30 hover:border-slate-600"
            } disabled:opacity-50 disabled:cursor-not-allowed`}
            onMouseEnter={() => setHoveredTransform(transform.id)}
            onMouseLeave={() => setHoveredTransform(null)}
          >
            {transform.icon}
            <div>
              <p className="text-xs font-semibold text-white">{transform.name}</p>
              <p className="text-xs text-slate-400">{transform.processingTime}</p>
            </div>
          </button>
        ))}
      </div>

      {/* Detailed information for selected transformation */}
      {selectedTransformData && (
        <Card className="border-slate-700 bg-slate-800/50 p-4 space-y-3">
          <div className="flex items-start gap-3">
            <Info className="w-5 h-5 text-cyan-500 flex-shrink-0 mt-0.5" />
            <div className="space-y-1">
              <h4 className="font-semibold text-white text-sm">{selectedTransformData.name}</h4>
              <p className="text-sm text-slate-300 leading-relaxed">{selectedTransformData.details}</p>
              <p className="text-xs text-slate-400 pt-2">
                Average processing time:{" "}
                <span className="text-cyan-400 font-mono">{selectedTransformData.processingTime}</span>
              </p>
            </div>
          </div>
        </Card>
      )}

      {/* Quick tips */}
      <div className="bg-slate-900/50 border border-slate-700/50 rounded-lg p-3 text-xs text-slate-400 space-y-1">
        <p className="font-medium text-slate-300">Tips:</p>
        <ul className="list-disc list-inside space-y-1 text-slate-400">
          <li>Blur is fastest for general smoothing</li>
          <li>Edge detection requires more computation</li>
          <li>Processing time scales with image size and tile count</li>
        </ul>
      </div>
    </div>
  )
}
