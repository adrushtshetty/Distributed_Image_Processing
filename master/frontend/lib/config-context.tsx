"use client"
import type React from "react"
import { createContext, useContext, useState, useEffect } from "react"

interface ConfigContextType {
  backendUrl: string
  setBackendUrl: (url: string) => void
  isConfigured: boolean
}

const ConfigContext = createContext<ConfigContextType | undefined>(undefined)

export function ConfigProvider({ children }: { children: React.ReactNode }) {
  const [backendUrl, setBackendUrlState] = useState("")
  const [isConfigured, setIsConfigured] = useState(false)

  useEffect(() => {
    const savedUrl = localStorage.getItem("backendUrl")
    if (savedUrl) {
      setBackendUrlState(savedUrl)
      setIsConfigured(true)
    }
  }, [])

  const setBackendUrl = (url: string) => {
    const normalizedUrl = url.endsWith("/") ? url.slice(0, -1) : url
    localStorage.setItem("backendUrl", normalizedUrl)
    setBackendUrlState(normalizedUrl)
    setIsConfigured(true)
  }

  return <ConfigContext.Provider value={{ backendUrl, setBackendUrl, isConfigured }}>{children}</ConfigContext.Provider>
}

export function useConfig() {
  const context = useContext(ConfigContext)
  if (context === undefined) {
    throw new Error("useConfig must be used within ConfigProvider")
  }
  return context
}
