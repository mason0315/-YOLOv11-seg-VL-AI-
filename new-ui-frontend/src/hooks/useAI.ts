import { useState, useCallback } from 'react'
import { aiAnalyzeQuality, aiAnalyzeRisk, aiChat, aiStatus } from '../lib/api'

interface AIState {
  loading: boolean
  error: string | null
  result: string | null
}

export function useAI() {
  const [state, setState] = useState<AIState>({
    loading: false,
    error: null,
    result: null,
  })

  const analyzeQuality = useCallback(async (task: string, imageBase64: string, detectionData: unknown) => {
    setState({ loading: true, error: null, result: null })
    try {
      const res = await aiAnalyzeQuality(task, imageBase64, detectionData)
      setState({ loading: false, error: null, result: res.data.analysis })
      return res.data
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'AI 分析失败'
      setState({ loading: false, error: msg, result: null })
    }
  }, [])

  const analyzeRisk = useCallback(async (task: string, imageBase64: string, detectionData: unknown) => {
    setState({ loading: true, error: null, result: null })
    try {
      const res = await aiAnalyzeRisk(task, imageBase64, detectionData)
      setState({ loading: false, error: null, result: res.data.analysis })
      return res.data
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'AI 风险分析失败'
      setState({ loading: false, error: msg, result: null })
    }
  }, [])

  const chat = useCallback(
    async (task: string, imageBase64: string, detectionData: unknown, question: string, mode: 'direct' | 'deep' = 'direct') => {
      setState({ loading: true, error: null, result: null })
      try {
        const res = await aiChat(task, imageBase64, detectionData, question, mode)
        setState({ loading: false, error: null, result: res.data.answer })
        return res.data
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'AI 对话失败'
        setState({ loading: false, error: msg, result: null })
      }
    },
    []
  )

  return { ...state, analyzeQuality, analyzeRisk, chat, aiStatus }
}
