import { useState, useEffect, useCallback } from 'react'
import { healthCheck } from '../lib/api'

interface HealthState {
  status: string
  gpuAvailable: boolean
  gpuName: string | null
  loading: boolean
  error: string | null
}

export function useHealth() {
  const [health, setHealth] = useState<HealthState>({
    status: 'unknown',
    gpuAvailable: false,
    gpuName: null,
    loading: true,
    error: null,
  })

  const check = useCallback(async () => {
    try {
      const res = await healthCheck()
      setHealth({
        status: res.data.status,
        gpuAvailable: res.data.gpu_available,
        gpuName: res.data.gpu_name,
        loading: false,
        error: null,
      })
    } catch {
      setHealth((prev) => ({
        ...prev,
        status: 'offline',
        loading: false,
        error: '无法连接到后端服务',
      }))
    }
  }, [])

  useEffect(() => {
    check()
    const interval = setInterval(check, 15000)
    return () => clearInterval(interval)
  }, [check])

  return health
}
