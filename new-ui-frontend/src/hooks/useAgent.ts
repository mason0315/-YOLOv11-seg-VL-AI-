import { useState, useCallback, useRef, useEffect } from 'react'

export interface AgentStep {
  id: string
  type: 'plan' | 'tool_call' | 'error' | 'final' | 'analyst_insight' | 'critic_feedback'
  label: string
  icon: string
  color: string
  timestamp: number
  data: Record<string, unknown>
}

export interface AgentState {
  connected: boolean
  loading: boolean
  error: string | null
  finalAnswer: string | null
  steps: AgentStep[]
}

export function useAgent() {
  const [state, setState] = useState<AgentState>({
    connected: false, loading: false, error: null, finalAnswer: null, steps: [],
  })
  const wsRef = useRef<WebSocket | null>(null)
  const retryRef = useRef(0)
  const sessionId = useRef(crypto.randomUUID())

  const uid = () => crypto.randomUUID()

  const disconnect = useCallback(() => {
    wsRef.current?.close()
    wsRef.current = null
    setState({ connected: false, loading: false, error: null, finalAnswer: null, steps: [] })
  }, [])

  const connect = useCallback((query: string, mode: 'agent' | 'deep' = 'agent') => {
    disconnect()
    retryRef.current = 0
    setState({ connected: false, loading: true, error: null, finalAnswer: null, steps: [] })

    const ws = new WebSocket('ws://localhost:8000/api/agent/stream')
    wsRef.current = ws

    ws.onopen = () => {
      setState(s => ({ ...s, connected: true }))
      ws.send(JSON.stringify({ query, session_id: sessionId.current, task_type: 'construction' }))
    }

    ws.onmessage = (event) => {
      try {
        const evt = JSON.parse(event.data) as { type: string; data: Record<string, unknown> }
        const infoMap: Record<string, { icon: string; label: string; color: string }> = {
          plan: { icon: '📋', label: '任务计划', color: '#9333EA' },
          tool_call: { icon: '🔧', label: '工具调用', color: '#0E9F6E' },
          error: { icon: '⚠️', label: '错误', color: '#E02424' },
          analyst_insight: { icon: '📊', label: '分析师洞察', color: '#7E3AF2' },
          critic_feedback: { icon: '🔍', label: '质量评审', color: '#1A56DB' },
          final: { icon: '✅', label: '最终答案', color: '#FF5A1F' },
        }
        const info = infoMap[evt.type] || { icon: '💭', label: '思考', color: '#6B7280' }
        const step: AgentStep = { id: uid(), type: evt.type as AgentStep['type'], ...info, timestamp: Date.now(), data: evt.data }

        if (evt.type === 'final') {
          setState(s => ({ ...s, loading: false, finalAnswer: evt.data.answer as string || '', steps: [...s.steps, step] }))
          ws.close()
        } else {
          setState(s => ({ ...s, steps: [...s.steps, step] }))
        }
      } catch { /* ignore */ }
    }

    ws.onclose = () => {
      setState(s => ({ ...s, connected: false }))
      // 断线重连
      if (state.loading && retryRef.current < 3) {
        retryRef.current++
        setTimeout(() => connect(query, mode), Math.min(1000 * 2 ** retryRef.current, 8000))
      }
    }
    ws.onerror = () => ws.close()
  }, [disconnect, state.loading])

  // cleanup
  useEffect(() => () => { wsRef.current?.close() }, [])

  return { ...state, connect, disconnect, sessionId: sessionId.current }
}
