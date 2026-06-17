import { useState, useCallback, useRef, useEffect } from "react";

export function useAgent() {
  const [state, setState] = useState({
    connected: false,
    loading: false,
    error: null,
    finalAnswer: null,
    steps: [],
  });
  const wsRef = useRef(null);
  const retryRef = useRef(0);
  const sessionId = useRef(crypto.randomUUID());
  const loadingRef = useRef(false); // 避免闭包捕获过时 state.loading
  const queryRef = useRef("");

  const disconnect = useCallback(() => {
    wsRef.current?.close();
    wsRef.current = null;
    retryRef.current = 0;
    loadingRef.current = false;
    setState({
      connected: false,
      loading: false,
      error: null,
      finalAnswer: null,
      steps: [],
    });
  }, []);

  const connect = useCallback(
    (query, taskType = "construction") => {
      // 关闭现有连接
      wsRef.current?.close();
      wsRef.current = null;
      retryRef.current = 0;
      loadingRef.current = true;
      queryRef.current = query;

      setState({
        connected: false,
        loading: true,
        error: null,
        finalAnswer: null,
        steps: [],
      });

      const ws = new WebSocket("ws://localhost:8000/api/agent/stream");
      wsRef.current = ws;

      ws.onopen = () => {
        setState((s) => ({ ...s, connected: true }));
        ws.send(
          JSON.stringify({
            query,
            session_id: sessionId.current,
            task_type: taskType,
          }),
        );
      };

      ws.onmessage = (event) => {
        try {
          const evt = JSON.parse(event.data);
          const infoMap = {
            plan: { icon: "📋", label: "任务计划", color: "#9333EA" },
            tool_call: { icon: "🔧", label: "工具调用", color: "#0E9F6E" },
            error: { icon: "⚠️", label: "错误", color: "#E02424" },
            analyst_insight: {
              icon: "📊",
              label: "分析师洞察",
              color: "#7E3AF2",
            },
            critic_feedback: {
              icon: "🔍",
              label: "质量评审",
              color: "#1A56DB",
            },
            final: { icon: "✅", label: "最终答案", color: "#FF5A1F" },
          };
          const info = infoMap[evt.type] || {
            icon: "💭",
            label: "思考",
            color: "#6B7280",
          };
          const step = {
            id: crypto.randomUUID(),
            type: evt.type,
            ...info,
            timestamp: Date.now(),
            data: evt.data,
          };

          if (evt.type === "final") {
            loadingRef.current = false;
            setState((s) => ({
              ...s,
              loading: false,
              finalAnswer: evt.data.answer || "",
              steps: [...s.steps, step],
            }));
            ws.close();
          } else {
            setState((s) => ({ ...s, steps: [...s.steps, step] }));
          }
        } catch {
          /* ignore */
        }
      };

      ws.onclose = () => {
        setState((s) => ({ ...s, connected: false }));
        // 使用 ref 而非闭包中的 state，避免过时值
        if (loadingRef.current && retryRef.current < 3) {
          retryRef.current++;
          const delay = Math.min(1000 * 2 ** retryRef.current, 8000);
          setTimeout(() => connect(queryRef.current, taskType), delay);
        }
      };
      ws.onerror = () => ws.close();
    },
    [disconnect],
  );

  useEffect(
    () => () => {
      loadingRef.current = false;
      wsRef.current?.close();
    },
    [],
  );

  return { ...state, connect, disconnect };
}
