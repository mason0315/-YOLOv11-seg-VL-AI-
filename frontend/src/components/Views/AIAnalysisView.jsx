import React, {
  useState,
  useCallback,
  useEffect,
  useRef,
  useMemo,
} from "react";
import { marked } from "marked";
import {
  aiAnalyzeQuality,
  aiAnalyzeRisk,
  aiChat,
  aiStatus,
} from "../../api/index";
import AnnotatedVideo from "../Results/AnnotatedVideo";
import { useAgent } from "../../hooks/useAgent";
import ThinkingChain from "../Agent/ThinkingChain";
import TypewriterMessage from "../Agent/TypewriterMessage";

/* 配置 marked */
marked.setOptions({ breaks: true, gfm: true });

function MD({ text }) {
  const html = useMemo(() => {
    if (!text) return "";
    try {
      return marked.parse(text);
    } catch {
      return text;
    }
  }, [text]);
  return (
    <div className="md-content" dangerouslySetInnerHTML={{ __html: html }} />
  );
}

const QUICK_QUESTIONS = {
  construction: [
    "施工区域是否存在违规占地风险？",
    "哪些检测框可能不准确？",
    "给出施工安全建议",
  ],
  disaster: [
    "哪个灾害威胁最大？",
    "是否可能有漏检的灾害区域？",
    "给出应急响应建议",
  ],
};

export default function AIAnalysisView({ task, results, mode: detectMode }) {
  const [tab, setTab] = useState("analysis");
  const [loading, setLoading] = useState(false);
  const [loadingType, setLoadingType] = useState("");
  const [status, setStatus] = useState(null);
  const [qualityResult, setQualityResult] = useState(null);
  const [riskResult, setRiskResult] = useState(null);
  const [error, setError] = useState(null);
  const [chatMessages, setChatMessages] = useState([]);
  const [chatInput, setChatInput] = useState("");
  const [chatThinking, setChatThinking] = useState(false);
  const [expandedChain, setExpandedChain] = useState({});
  const chatEndRef = useRef(null);

  useEffect(() => {
    aiStatus()
      .then((r) => setStatus(r.data))
      .catch(() => setStatus(null));
  }, []);

  const [batchImgIdx, setBatchImgIdx] = useState(0);

  const getData = useCallback(() => {
    if (!results)
      return { detections: [], imageBase64: "", summary: "", mode: detectMode };
    if (detectMode === "batch" && results.results) {
      const allImages = results.results
        .filter((r) => r.success)
        .map((r) => ({
          base64: r.annotated_image_base64,
          filename: r.filename,
          detections: r.detections || [],
        }));
      const allDets = [];
      allImages.forEach((img) =>
        img.detections.forEach((d) => allDets.push(d)),
      );
      return {
        detections: allDets,
        imageBase64:
          allImages[batchImgIdx]?.base64 || allImages[0]?.base64 || "",
        batchImages: allImages,
        summary: `${results.total_files}张图片 · ${results.aggregated_statistics?.total_detections || 0}个实例`,
        mode: detectMode,
      };
    }
    if (detectMode === "video") {
      const peakFrame = results.summary?.peak_frame;
      const previewFrames = results.preview_frames || [];
      let imageBase64 = "";
      if (peakFrame && previewFrames.length > 0) {
        const pf =
          previewFrames.find(
            (f) => f.frame_number === peakFrame.frame_number,
          ) || previewFrames[0];
        imageBase64 = pf.base64 || "";
      }
      const allDetections = new Map();
      (results.frame_details || []).forEach((fd) => {
        (fd.detections || []).forEach((d) => {
          const key = `${d.class_name}_${d.class_id}`;
          if (!allDetections.has(key)) {
            allDetections.set(key, { ...d, count: 1 });
          } else {
            allDetections.get(key).count++;
          }
        });
      });
      return {
        detections: Array.from(allDetections.values()).map((d) => ({
          class_id: d.class_id,
          class_name: d.class_name,
          confidence: d.confidence,
          bbox: d.bbox,
          area_percent: null,
          color: d.color || "#1890ff",
          frame_count: d.count,
        })),
        imageBase64,
        videoFrames: previewFrames,
        videoUrl: results.annotated_video_url,
        previewFps: results.preview_fps,
        summary: `${results.video_info?.total_frames || 0}帧 · ${results.summary?.frames_with_detections || 0}帧有检测 · ${results.summary?.total_detection_instances || 0}个实例`,
        mode: detectMode,
      };
    }
    return {
      detections: results.detections || [],
      imageBase64: results.annotated_image_base64 || "",
      summary: `${results.count || 0}个实例 · 置信度${((results.statistics?.avg_confidence || 0) * 100).toFixed(1)}%`,
      mode: detectMode,
    };
  }, [results, detectMode, batchImgIdx]);

  const runQuality = useCallback(async () => {
    const { detections, imageBase64 } = getData();
    if (!detections.length) return;
    setLoading(true);
    setLoadingType("quality");
    setError(null);
    try {
      const res = await aiAnalyzeQuality(task, imageBase64, detections);
      setQualityResult(res.data);
    } catch (e) {
      setError(e.response?.data?.detail || "分析失败");
    }
    setLoading(false);
  }, [getData, task]);

  const runRisk = useCallback(async () => {
    const { detections, imageBase64 } = getData();
    if (!detections.length) return;
    setLoading(true);
    setLoadingType("risk");
    setError(null);
    try {
      const res = await aiAnalyzeRisk(task, imageBase64, detections);
      setRiskResult(res.data);
    } catch (e) {
      setError(e.response?.data?.detail || "分析失败");
    }
    setLoading(false);
  }, [getData, task]);

  // 聊天模式: "direct" | "thinking" | "agent"
  const [chatMode, setChatMode] = useState("direct");
  const [thinkingChain, setThinkingChain] = useState(null);
  const agentAI = useAgent();

  const sendChat = useCallback(
    async (q) => {
      const question = q || chatInput;
      if (!question.trim()) return;
      const { detections, imageBase64 } = getData();

      // 添加用户消息
      const msgId = crypto.randomUUID();
      setChatMessages((prev) => [
        ...prev,
        { id: msgId, role: "user", text: question },
      ]);
      setChatInput("");
      setThinkingChain(null);

      if (chatMode === "agent") {
        // ── Agent 模式：WebSocket 管道 ────────────────
        setChatThinking(true);
        // 重置 Agent 状态
        const queryWithContext = [
          question,
          detections.length > 0
            ? `\n\n检测摘要: ${detections.length} 个目标`
            : "",
          imageBase64 ? "\n\n图像数据可用" : "",
        ]
          .filter(Boolean)
          .join("");
        agentAI.connect(queryWithContext, task);
      } else if (chatMode === "thinking") {
        // ── 深度思考模式 ────────────────────────────────
        setThinkingChain({ phase: "thinker", status: "running" });
        setChatThinking(true);
        try {
          const res = await aiChat(
            task,
            imageBase64,
            detections,
            question,
            "thinking",
          );
          setThinkingChain({ phase: "done", status: "done", data: res.data });
          setChatThinking(false);
          setChatMessages((prev) => [
            ...prev,
            {
              id: crypto.randomUUID(),
              role: "ai",
              text: res.data.final_answer,
              thinking: res.data,
            },
          ]);
        } catch {
          setThinkingChain({ phase: "error", status: "error" });
          setChatThinking(false);
          setChatMessages((prev) => [
            ...prev,
            { id: crypto.randomUUID(), role: "ai", text: "思考链执行失败" },
          ]);
        }
      } else {
        // ── 直接模式 ───────────────────────────────────
        setChatThinking(true);
        try {
          const res = await aiChat(task, imageBase64, detections, question);
          setChatThinking(false);
          setChatMessages((prev) => [
            ...prev,
            { id: crypto.randomUUID(), role: "ai", text: res.data.answer },
          ]);
        } catch {
          setChatThinking(false);
          setChatMessages((prev) => [
            ...prev,
            {
              id: crypto.randomUUID(),
              role: "ai",
              text: "回答失败，请确认 LLM 运行中",
            },
          ]);
        }
      }
    },
    [chatInput, getData, task, chatMode, agentAI],
  );

  // Agent 完成时自动追加到聊天消息
  useEffect(() => {
    if (chatMode === "agent" && !agentAI.loading && agentAI.finalAnswer) {
      setChatMessages((prev) => {
        // 避免重复添加
        const lastMsg = prev[prev.length - 1];
        if (
          lastMsg?.role === "ai" &&
          lastMsg?.agentAnswer === agentAI.finalAnswer
        ) {
          return prev;
        }
        return [
          ...prev,
          {
            id: crypto.randomUUID(),
            role: "ai",
            text: agentAI.finalAnswer,
            agentSteps: agentAI.steps,
            agentAnswer: agentAI.finalAnswer,
          },
        ];
      });
      setChatThinking(false);
    }
  }, [agentAI.loading, agentAI.finalAnswer, chatMode]);

  // 聊天消息变化时滚动到底部
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [chatMessages]);

  if (!results) {
    return (
      <div className="panel" style={{ marginTop: 12 }}>
        <div className="empty-box" style={{ padding: "56px 20px" }}>
          <div className="empty-icon">
            <svg viewBox="0 0 48 48" fill="none" width="52">
              <circle
                cx="24"
                cy="24"
                r="20"
                stroke="currentColor"
                strokeWidth="1.2"
                opacity=".3"
              />
              <circle cx="24" cy="24" r="8" fill="currentColor" opacity=".5" />
              <circle cx="24" cy="24" r="3" fill="#fff" />
            </svg>
          </div>
          <span className="empty-text">请先完成图像检测</span>
          <span className="empty-hint">AI 分析需要基于 YOLO 检测结果进行</span>
        </div>
      </div>
    );
  }

  const {
    summary,
    imageBase64,
    batchImages,
    videoFrames,
    videoUrl,
    previewFps,
    mode: dataMode,
  } = getData();
  const scoreStars = (s) => "★".repeat(s) + "☆".repeat(5 - s);

  return (
    <div style={{ marginTop: 12 }}>
      {/* 顶栏 */}
      <div
        className="panel"
        style={{
          padding: "12px 20px",
          marginBottom: 12,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: 10,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <span
            style={{
              fontFamily: "var(--font-display)",
              fontSize: 13,
              fontWeight: 700,
              color: "#c0cce0",
            }}
          >
            🤖 AI 智能分析
          </span>
          <span
            style={{
              fontFamily: "var(--font-mono)",
              fontSize: 10,
              padding: "3px 10px",
              borderRadius: 10,
              background: status?.available
                ? "rgba(34,197,94,.08)"
                : "rgba(239,68,68,.08)",
              color: status?.available ? "var(--green)" : "var(--red)",
            }}
          >
            {status === null
              ? "检测中..."
              : status.available
                ? "qwen3-vl:4b ●"
                : "离线 ⚠"}
          </span>
        </div>
      </div>

      {/* Tab */}
      <div className="ai-tabs">
        <button
          className={`ai-tab ${tab === "analysis" ? "active" : ""}`}
          onClick={() => setTab("analysis")}
        >
          📋 智能分析
        </button>
        <button
          className={`ai-tab ${tab === "chat" ? "active" : ""}`}
          onClick={() => setTab("chat")}
        >
          💬 交互问答
        </button>
        {/* Agent 功能已融合到「交互问答」的 Agent 模式中 */}
      </div>

      <div className="ai-content-layout">
        {/* 左侧：分析/问答内容 */}
        <div className="ai-content-main">
          {/* ======== 智能分析 ======== */}
          {tab === "analysis" && (
            <div className="ai-two-cards">
              {/* 标注合理性 */}
              <div className="ai-card">
                <div className="ai-card-header">
                  <div
                    className="ai-card-icon"
                    style={{
                      background: "rgba(245,200,66,.1)",
                      borderColor: "rgba(245,200,66,.2)",
                      color: "#f5c842",
                    }}
                  >
                    <svg viewBox="0 0 24 24" fill="none" width="20" height="20">
                      <circle
                        cx="12"
                        cy="12"
                        r="10"
                        stroke="currentColor"
                        strokeWidth="1.3"
                      />
                      <circle
                        cx="12"
                        cy="12"
                        r="3"
                        fill="currentColor"
                        opacity=".6"
                      />
                      <line
                        x1="12"
                        y1="2"
                        x2="12"
                        y2="6"
                        stroke="currentColor"
                        strokeWidth="1.2"
                      />
                    </svg>
                  </div>
                  <div>
                    <div className="ai-card-title">标注合理性分析</div>
                    <div className="ai-card-desc">
                      检查漏标、误标、边界框精度、Mask 质量
                    </div>
                  </div>
                </div>
                <button
                  className="ai-card-btn"
                  disabled={loading}
                  onClick={runQuality}
                >
                  {loading && loadingType === "quality"
                    ? "分析中..."
                    : "开始分析"}
                </button>
                {qualityResult && (
                  <div className="ai-card-result">
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 8,
                        marginBottom: 8,
                      }}
                    >
                      <span
                        style={{
                          fontFamily: "var(--font-display)",
                          fontSize: 10,
                          fontWeight: 700,
                          color: "#4a6282",
                        }}
                      >
                        综合评分
                      </span>
                      <span className="ai-stars">
                        {scoreStars(qualityResult.overall_score || 0)}
                      </span>
                    </div>
                    {qualityResult.summary && (
                      <div className="ai-text-block">
                        {qualityResult.summary}
                      </div>
                    )}
                    {qualityResult.missed_detections?.length > 0 && (
                      <div style={{ marginTop: 6 }}>
                        <span
                          style={{
                            color: "var(--amber)",
                            fontSize: 9,
                            fontWeight: 600,
                          }}
                        >
                          ⚠ 可能漏标：
                        </span>
                        {qualityResult.missed_detections.map((m, i) => (
                          <div
                            key={i}
                            className="ai-text-block"
                            style={{ color: "var(--amber)", fontSize: 9 }}
                          >
                            · {m}
                          </div>
                        ))}
                      </div>
                    )}
                    {qualityResult.false_positives?.length > 0 && (
                      <div style={{ marginTop: 6 }}>
                        <span
                          style={{
                            color: "var(--red)",
                            fontSize: 9,
                            fontWeight: 600,
                          }}
                        >
                          ✗ 可疑误标：
                        </span>
                        {qualityResult.false_positives.map((f, i) => (
                          <div
                            key={i}
                            className="ai-text-block"
                            style={{ color: "var(--red)", fontSize: 9 }}
                          >
                            · #{f.id} {f.reason}
                          </div>
                        ))}
                      </div>
                    )}
                    {qualityResult.details && (
                      <div className="ai-report" style={{ marginTop: 8 }}>
                        <MD text={qualityResult.details} />
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* 风险分析 */}
              <div className="ai-card">
                <div className="ai-card-header">
                  <div
                    className="ai-card-icon"
                    style={{
                      background: "rgba(239,68,68,.1)",
                      borderColor: "rgba(239,68,68,.2)",
                      color: "#ef4444",
                    }}
                  >
                    <svg viewBox="0 0 24 24" fill="none" width="20" height="20">
                      <path
                        d="M12 2l10 18H2L12 2z"
                        stroke="currentColor"
                        strokeWidth="1.3"
                        strokeLinejoin="round"
                      />
                      <line
                        x1="12"
                        y1="10"
                        x2="12"
                        y2="15"
                        stroke="currentColor"
                        strokeWidth="1.5"
                        strokeLinecap="round"
                      />
                      <circle cx="12" cy="18.5" r="0.8" fill="currentColor" />
                    </svg>
                  </div>
                  <div>
                    <div className="ai-card-title">风险分析与应对措施</div>
                    <div className="ai-card-desc">
                      识别潜在风险、评估严重程度、给出应对方案
                    </div>
                  </div>
                </div>
                <button
                  className="ai-card-btn danger"
                  disabled={loading}
                  onClick={runRisk}
                >
                  {loading && loadingType === "risk" ? "分析中..." : "开始分析"}
                </button>
                {riskResult && (
                  <div className="ai-card-result">
                    <div
                      style={{
                        display: "flex",
                        gap: 6,
                        flexWrap: "wrap",
                        marginBottom: 8,
                      }}
                    >
                      <span
                        className="ai-risk-badge"
                        style={{
                          background: `rgba(${riskResult.overall_level === "危" ? "239,68,68" : riskResult.overall_level === "高" ? "245,158,11" : riskResult.overall_level === "中" ? "24,144,255" : "34,197,94"},.12)`,
                          color:
                            riskResult.overall_level === "危"
                              ? "var(--red)"
                              : riskResult.overall_level === "高"
                                ? "var(--amber)"
                                : riskResult.overall_level === "中"
                                  ? "var(--primary)"
                                  : "var(--green)",
                        }}
                      >
                        {riskResult.overall_level || "?"} 风险
                      </span>
                      <span className="ai-risk-badge">
                        {riskResult.urgency || "?"}
                      </span>
                      <span
                        style={{
                          fontFamily: "var(--font-mono)",
                          fontSize: 9,
                          color: "#5c7294",
                        }}
                      >
                        评分 {riskResult.score || 0}/100
                      </span>
                    </div>
                    {riskResult.primary_risks?.length > 0 && (
                      <div style={{ marginBottom: 8 }}>
                        {riskResult.primary_risks.map((r, i) => (
                          <div
                            key={i}
                            className="ai-text-block"
                            style={{ color: "var(--amber)" }}
                          >
                            ⚠ {r}
                          </div>
                        ))}
                      </div>
                    )}
                    {riskResult.short_term_actions?.length > 0 && (
                      <div style={{ marginBottom: 6 }}>
                        <span
                          style={{
                            color: "var(--red)",
                            fontSize: 9,
                            fontWeight: 600,
                          }}
                        >
                          🔴 短期应急：
                        </span>
                        {riskResult.short_term_actions.map((a, i) => (
                          <div
                            key={i}
                            className="ai-text-block"
                            style={{ fontSize: 9 }}
                          >
                            · {a}
                          </div>
                        ))}
                      </div>
                    )}
                    {riskResult.long_term_measures?.length > 0 && (
                      <div>
                        <span
                          style={{
                            color: "var(--primary)",
                            fontSize: 9,
                            fontWeight: 600,
                          }}
                        >
                          🔵 长期治理：
                        </span>
                        {riskResult.long_term_measures.map((a, i) => (
                          <div
                            key={i}
                            className="ai-text-block"
                            style={{ fontSize: 9 }}
                          >
                            · {a}
                          </div>
                        ))}
                      </div>
                    )}
                    {riskResult.details && (
                      <div className="ai-report" style={{ marginTop: 8 }}>
                        <MD text={riskResult.details} />
                      </div>
                    )}
                  </div>
                )}
              </div>

              {error && (
                <div
                  className="error-box"
                  style={{ gridColumn: "1 / -1", padding: "10px 14px" }}
                >
                  <span className="error-msg">{error}</span>
                </div>
              )}
            </div>
          )}

          {/* ======== 问答 ======== */}
          {tab === "chat" && (
            <div
              className="panel ai-chat-panel"
              style={{ padding: "16px 20px" }}
            >
              {/* 模式切换 */}
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 10,
                  marginBottom: 12,
                  paddingBottom: 10,
                  borderBottom: "1px solid var(--border)",
                }}
              >
                <span
                  style={{
                    fontSize: 11,
                    color: "#4a6282",
                    fontFamily: "var(--font-mono)",
                  }}
                >
                  回答模式：
                </span>
                <button
                  className={`ai-mode-chip ${chatMode === "direct" ? "active" : ""}`}
                  onClick={() => setChatMode("direct")}
                >
                  ⚡ 直接
                </button>
                <button
                  className={`ai-mode-chip ${chatMode === "thinking" ? "active" : ""}`}
                  onClick={() => setChatMode("thinking")}
                >
                  🧠 深度思考
                </button>
                <button
                  className={`ai-mode-chip ${chatMode === "agent" ? "active" : ""}`}
                  onClick={() => setChatMode("agent")}
                >
                  🧬 Agent 管道
                </button>
                {chatMode === "thinking" && (
                  <span
                    style={{
                      fontSize: 9,
                      color: "#a78bfa",
                      fontFamily: "var(--font-mono)",
                    }}
                  >
                    思考者→执行者→审阅者
                  </span>
                )}
                {chatMode === "agent" && (
                  <span
                    style={{
                      fontSize: 9,
                      color: "#0E9F6E",
                      fontFamily: "var(--font-mono)",
                    }}
                  >
                    {agentAI.connected
                      ? "● WebSocket 已连接"
                      : "规划→工具→分析→评审→答案"}
                  </span>
                )}
              </div>

              {/* 思辨链进度（深度思考模式） */}
              {chatMode === "thinking" &&
                thinkingChain &&
                thinkingChain.phase !== "done" && (
                  <div className="ai-steps" style={{ marginBottom: 12 }}>
                    <div
                      className={`ai-step ${thinkingChain.phase === "thinker" ? "running" : thinkingChain.phase === "done" ? "done" : ""}`}
                    >
                      <span className="ai-step-icon">
                        {thinkingChain.phase === "thinker"
                          ? "⏳"
                          : thinkingChain.status === "done"
                            ? "✓"
                            : "○"}
                      </span>
                      <span className="ai-step-label">
                        思考者 · 分解问题维度
                      </span>
                    </div>
                    <div
                      className={`ai-step ${thinkingChain.phase === "thinker" && thinkingChain.status === "done" ? "running" : ""}`}
                    >
                      <span className="ai-step-icon">○</span>
                      <span className="ai-step-label">执行者 · 按维度回答</span>
                    </div>
                    <div className="ai-step">
                      <span className="ai-step-icon">○</span>
                      <span className="ai-step-label">
                        审阅者 · 质量审查修正
                      </span>
                    </div>
                  </div>
                )}

              {/* Agent 双栏布局：左思考链 + 右聊天 */}
              {chatMode === "agent" ? (
                <div className="ai-agent-layout">
                  <div className="ai-agent-timeline">
                    <ThinkingChain steps={agentAI.steps} />
                  </div>
                  <div className="ai-agent-chat">
                    <div className="ai-chat-list">
                      {chatMessages.map((m, i) => (
                        <div key={i}>
                          <div className={`ai-msg ${m.role}`}>
                            <div className="ai-msg-role">
                              {m.role === "user" ? "👤" : "🤖"}
                            </div>
                            <div className="ai-msg-text">
                              {m.role === "ai" && m.agentAnswer ? (
                                <TypewriterMessage
                                  text={m.text}
                                  markdown
                                  speed={2}
                                />
                              ) : m.role === "ai" ? (
                                <MD text={m.text} />
                              ) : (
                                m.text
                              )}
                            </div>
                          </div>
                        </div>
                      ))}
                      {chatThinking && (
                        <div className="ai-msg ai">
                          <div className="ai-msg-role">🤖</div>
                          <div className="ai-msg-thinking">
                            <span className="ai-dot" />
                            <span className="ai-dot" />
                            <span className="ai-dot" />
                            <span
                              style={{
                                fontSize: 10,
                                color: "#4a6282",
                                marginLeft: 4,
                              }}
                            >
                              {agentAI.steps.length > 0
                                ? `推理步骤 ${agentAI.steps.length}...`
                                : "Agent 启动中..."}
                            </span>
                          </div>
                        </div>
                      )}
                      <div ref={chatEndRef} />
                    </div>
                    <div className="ai-quick-qs">
                      {(
                        QUICK_QUESTIONS[task] || QUICK_QUESTIONS.construction
                      ).map((q, i) => (
                        <button
                          key={i}
                          className="ai-q-chip"
                          onClick={() => sendChat(q)}
                        >
                          {q}
                        </button>
                      ))}
                    </div>
                    <div className="ai-chat-input-row">
                      <input
                        className="ai-chat-input"
                        value={chatInput}
                        onChange={(e) => setChatInput(e.target.value)}
                        onKeyDown={(e) => e.key === "Enter" && sendChat()}
                        placeholder="输入你的问题..."
                      />
                      <button
                        className="btn-detect"
                        style={{ padding: "9px 20px", fontSize: 12 }}
                        onClick={() => sendChat()}
                      >
                        发送
                      </button>
                    </div>
                  </div>
                </div>
              ) : null}

              {thinkingChain?.data && (
                <div
                  style={{
                    marginBottom: 10,
                    padding: "10px 14px",
                    borderRadius: 6,
                    background: "rgba(168,85,247,.04)",
                    border: "1px solid rgba(168,85,247,.1)",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 8,
                      marginBottom: 6,
                    }}
                  >
                    <span
                      style={{
                        fontSize: 10,
                        fontWeight: 700,
                        color: "#a78bfa",
                        fontFamily: "var(--font-display)",
                      }}
                    >
                      🧠 思辨链
                    </span>
                    <span style={{ fontSize: 9, color: "#4a6282" }}>
                      维度：
                      {thinkingChain.data.thinker?.dimensions?.join(" · ")}
                    </span>
                    <span
                      style={{
                        fontSize: 9,
                        color: "var(--green)",
                        fontFamily: "var(--font-mono)",
                      }}
                    >
                      质量 {thinkingChain.data.review?.score}/5
                    </span>
                  </div>
                </div>
              )}

              {/* 非 Agent 聊天内容（Agent 模式时隐藏） */}
              <div
                className="ai-chat-list"
                style={{ display: chatMode === "agent" ? "none" : "" }}
              >
                {chatMessages.length === 0 && !chatThinking && (
                  <div
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "center",
                      justifyContent: "center",
                      flex: 1,
                      padding: "32px 0",
                      color: "#4a6282",
                    }}
                  >
                    <svg
                      viewBox="0 0 48 48"
                      fill="none"
                      width="40"
                      height="40"
                      style={{ opacity: 0.3, marginBottom: 10 }}
                    >
                      <circle
                        cx="24"
                        cy="18"
                        r="12"
                        stroke="currentColor"
                        strokeWidth="1.2"
                      />
                      <path
                        d="M8 40c0-8.8 7.2-16 16-16s16 7.2 16 16"
                        stroke="currentColor"
                        strokeWidth="1.2"
                        strokeLinecap="round"
                      />
                    </svg>
                    <span style={{ fontSize: 12, fontWeight: 600 }}>
                      基于检测结果与 AI 对话
                    </span>
                    <span
                      style={{
                        fontSize: 10,
                        marginTop: 4,
                        fontFamily: "var(--font-mono)",
                      }}
                    >
                      可切换深度思考模式获得更全面回答
                    </span>
                  </div>
                )}
                {chatMessages.map((m, i) => {
                  const hasChain =
                    m.thinking && m.thinking.thinker && m.thinking.review;
                  return (
                    <div key={i}>
                      <div className={`ai-msg ${m.role}`}>
                        <div className="ai-msg-role">
                          {m.role === "user" ? "👤" : "🤖"}
                        </div>
                        <div className="ai-msg-text">
                          {m.role === "ai" ? <MD text={m.text} /> : m.text}
                        </div>
                      </div>
                      {/* 思辨链详情 */}
                      {hasChain && (
                        <div className="ai-chain-detail">
                          <div
                            className="ai-chain-header"
                            onClick={() =>
                              setExpandedChain((prev) => ({
                                ...prev,
                                [i]: !prev[i],
                              }))
                            }
                          >
                            <span className="ai-chain-toggle">
                              {expandedChain[i] ? "▾" : "▸"}
                            </span>
                            <span
                              style={{
                                fontFamily: "var(--font-display)",
                                fontSize: 10,
                                fontWeight: 700,
                                color: "#a78bfa",
                              }}
                            >
                              🧠 思辨链详情
                            </span>
                            <span
                              style={{
                                fontSize: 9,
                                color: "#4a6282",
                                marginLeft: 4,
                              }}
                            >
                              思考者 → 执行者 → 审阅者
                            </span>
                            <span
                              style={{
                                marginLeft: "auto",
                                fontSize: 9,
                                fontFamily: "var(--font-mono)",
                                color: "var(--green)",
                              }}
                            >
                              质量 {m.thinking.review.score}/5
                            </span>
                          </div>
                          {expandedChain[i] && (
                            <div className="ai-chain-body">
                              <div className="ai-chain-step">
                                <div className="ai-chain-step-head">
                                  ① 思考者 · 问题分解
                                </div>
                                <div className="ai-chain-step-desc">
                                  维度：
                                  {m.thinking.thinker.dimensions?.join(" · ")}
                                </div>
                                {m.thinking.thinker.reasoning && (
                                  <div
                                    className="ai-chain-step-desc"
                                    style={{ color: "#5c7294" }}
                                  >
                                    理由：{m.thinking.thinker.reasoning}
                                  </div>
                                )}
                                {m.thinking.thinker.focus && (
                                  <div
                                    className="ai-chain-step-desc"
                                    style={{ color: "#5c7294" }}
                                  >
                                    重点：{m.thinking.thinker.focus}
                                  </div>
                                )}
                              </div>
                              <div className="ai-chain-step">
                                <div className="ai-chain-step-head">
                                  ② 执行者 · 初稿回答
                                </div>
                                <div className="ai-chain-step-answer">
                                  <MD text={m.thinking.draft || ""} />
                                </div>
                              </div>
                              <div className="ai-chain-step">
                                <div className="ai-chain-step-head">
                                  ③ 审阅者 · 质量审查
                                </div>
                                {m.thinking.review.issues?.length > 0 && (
                                  <div
                                    className="ai-chain-step-desc"
                                    style={{ color: "var(--amber)" }}
                                  >
                                    发现问题：
                                    {m.thinking.review.issues.map((iss, j) => (
                                      <span key={j}>· {iss} </span>
                                    ))}
                                  </div>
                                )}
                                {m.thinking.review.missing &&
                                  m.thinking.review.missing !== "无" && (
                                    <div
                                      className="ai-chain-step-desc"
                                      style={{ color: "var(--cyan)" }}
                                    >
                                      补充：{m.thinking.review.missing}
                                    </div>
                                  )}
                                {m.thinking.review.issues?.length === 0 &&
                                  m.thinking.review.missing === "无" && (
                                    <div
                                      className="ai-chain-step-desc"
                                      style={{ color: "var(--green)" }}
                                    >
                                      ✓ 无问题，回答质量良好
                                    </div>
                                  )}
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
                {/* AI 正在思考 */}
                {chatThinking && (
                  <div className="ai-msg ai">
                    <div className="ai-msg-role">🤖</div>
                    <div className="ai-msg-thinking">
                      <span className="ai-dot" />
                      <span className="ai-dot" />
                      <span className="ai-dot" />
                      <span
                        style={{
                          fontSize: 10,
                          color: "#4a6282",
                          marginLeft: 4,
                        }}
                      >
                        {chatMode === "agent"
                          ? agentAI.steps.length > 0
                            ? `推理步骤 ${agentAI.steps.length}...`
                            : "Agent 启动中..."
                          : chatMode === "thinking"
                            ? "深度思考中..."
                            : "思考中..."}
                      </span>
                    </div>
                  </div>
                )}
                <div ref={chatEndRef} />
              </div>
              <div className="ai-quick-qs">
                {(QUICK_QUESTIONS[task] || QUICK_QUESTIONS.construction).map(
                  (q, i) => (
                    <button
                      key={i}
                      className="ai-q-chip"
                      onClick={() => sendChat(q)}
                    >
                      {q}
                    </button>
                  ),
                )}
              </div>
              <div className="ai-chat-input-row">
                <input
                  className="ai-chat-input"
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && sendChat()}
                  placeholder="输入你的问题..."
                />
                <button
                  className="btn-detect"
                  style={{ padding: "9px 20px", fontSize: 12 }}
                  onClick={() => sendChat()}
                >
                  发送
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* 底部：检测结果展示 */}
      <div className="ai-img-panel">
        <div className="ai-img-panel-title">📷 检测结果 · {summary}</div>

        {/* 批量：图片画廊 */}
        {dataMode === "batch" && batchImages?.length > 0 && (
          <div>
            <div className="ai-batch-gallery">
              {batchImages.map((img, i) => (
                <div
                  key={i}
                  className={`ai-batch-thumb ${i === batchImgIdx ? "active" : ""}`}
                  onClick={() => setBatchImgIdx(i)}
                >
                  <img src={img.base64} alt={img.filename} />
                  <span className="ai-batch-thumb-name">
                    {img.filename?.slice(0, 12)}
                  </span>
                  <span className="ai-batch-thumb-count">
                    {img.detections.length}个
                  </span>
                </div>
              ))}
            </div>
            {batchImages[batchImgIdx] && (
              <div
                className="ai-img-wrap"
                onClick={() =>
                  window.open(batchImages[batchImgIdx].base64, "_blank")
                }
              >
                <img
                  src={batchImages[batchImgIdx].base64}
                  alt={batchImages[batchImgIdx].filename}
                />
                <span className="ai-img-hint">
                  {batchImages[batchImgIdx].filename} · 点击查看原图
                </span>
              </div>
            )}
          </div>
        )}

        {/* 视频：帧播放器 */}
        {dataMode === "video" && videoFrames?.length > 0 && (
          <AnnotatedVideo
            previewFrames={videoFrames}
            previewFps={previewFps}
            videoUrl={videoUrl}
          />
        )}

        {/* 视频无帧时 */}
        {dataMode === "video" &&
          (!videoFrames || videoFrames.length === 0) &&
          videoUrl && (
            <div className="video-wrap">
              <video controls style={{ width: "100%", maxHeight: 400 }}>
                <source src={videoUrl} type="video/mp4" />
              </video>
            </div>
          )}

        {/* 单图 */}
        {dataMode === "image" && imageBase64 && (
          <div
            className="ai-img-wrap"
            onClick={() => window.open(imageBase64, "_blank")}
          >
            <img src={imageBase64} alt="检测结果" />
            <span className="ai-img-hint">点击查看原图</span>
          </div>
        )}

        {!imageBase64 &&
          (!batchImages || batchImages.length === 0) &&
          (!videoFrames || videoFrames.length === 0) &&
          !videoUrl && (
            <div className="empty-box" style={{ padding: 16 }}>
              <span className="empty-text" style={{ fontSize: 10 }}>
                暂无图像
              </span>
            </div>
          )}
      </div>
    </div>
  );
}
