"use client"
import { useState, useEffect } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { useConfig } from "@/lib/config-context"
import { Settings, Check, X } from "lucide-react"

export function BackendConfig() {
  const { backendUrl, setBackendUrl, isConfigured } = useConfig()
  const [inputUrl, setInputUrl] = useState("")
  const [isEditing, setIsEditing] = useState(!isConfigured)
  const [isValidating, setIsValidating] = useState(false)
  const [validationError, setValidationError] = useState("")
  const [validationSuccess, setValidationSuccess] = useState(false)

  useEffect(() => {
    if (backendUrl) {
      setInputUrl(backendUrl)
    }
  }, [backendUrl])

  const handleValidate = async () => {
    if (!inputUrl.trim()) {
      setValidationError("Please enter a backend URL")
      return
    }

    setIsValidating(true)
    setValidationError("")
    setValidationSuccess(false)

    try {
      const normalizedUrl = inputUrl.endsWith("/") ? inputUrl.slice(0, -1) : inputUrl
      const response = await fetch(`${normalizedUrl}/api/health`)

      if (response.ok) {
        setBackendUrl(normalizedUrl)
        setValidationSuccess(true)
        setIsEditing(false)
        setTimeout(() => setValidationSuccess(false), 3000)
      } else {
        setValidationError("Backend is not responding correctly (HTTP " + response.status + ")")
      }
    } catch (error) {
      setValidationError("Failed to connect to backend. Check the URL and try again.")
    } finally {
      setIsValidating(false)
    }
  }

  return (
    <Card className="border-slate-800 bg-slate-900/50 backdrop-blur">
      <CardHeader>
        <CardTitle className="text-white flex items-center gap-2">
          <Settings className="w-5 h-5" />
          Backend Configuration
        </CardTitle>
        <CardDescription>
          {isConfigured && !isEditing ? "Connected to backend" : "Configure your backend API endpoint"}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {!isEditing ? (
          <div>
            <div className="flex items-center gap-3 p-4 bg-slate-800/50 rounded-lg border border-slate-700">
              <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
              <code className="text-sm text-cyan-400 flex-1">{backendUrl || "Not configured"}</code>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setIsEditing(true)}
                className="border-slate-700 text-slate-300"
              >
                Change
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="flex gap-2">
              <Input
                placeholder="http://localhost:8000"
                value={inputUrl}
                onChange={(e) => {
                  setInputUrl(e.target.value)
                  setValidationError("")
                }}
                className="bg-slate-800 border-slate-700 text-white"
              />
              <Button
                onClick={handleValidate}
                disabled={isValidating}
                className="bg-gradient-to-r from-cyan-500 to-blue-500"
              >
                {isValidating ? "Testing..." : "Test"}
              </Button>
            </div>
            {validationError && (
              <div className="flex items-center gap-2 text-red-400 text-sm bg-red-900/30 p-3 rounded border border-red-700/50">
                <X className="w-4 h-4" />
                {validationError}
              </div>
            )}
            {validationSuccess && (
              <div className="flex items-center gap-2 text-green-400 text-sm bg-green-900/30 p-3 rounded border border-green-700/50">
                <Check className="w-4 h-4" />
                Successfully connected to backend!
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  )
}
