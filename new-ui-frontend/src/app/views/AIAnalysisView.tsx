import { useState, useEffect, useRef, useMemo, useCallback } from "react";
import {
  BrainCircuit,
  ShieldAlert,
  CheckCircle2,
  MessageSquare,
  Send,
  Sparkles,
  Loader2,
  AlertTriangle,
  ArrowLeft,
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { useAppContext } from "../context/AppContext";
import { useAI } from "../../hooks/useAI";
import { useNavigate } from "react-router";
import { useAgent, type AgentStep } from "../../hooks/useAgent";

type TabType = "risk" | "quality" | "chat" | "agent";

interface ChatMessage {
  role: "user" | "ai";
  text: string;
}

interface StoredDetection {
  task: string;
  results: Record<string, unknown>;
  mode: string;
  timestamp: number;
}

/** Extract detection data + image from stored results */
function extractDetectionData(stored: StoredDetection) {
  const { results, mode } = stored;

  if (mode === "batch") {
    const batchResults = results.results as
      | Array<Record<string, unknown>>
      | undefined;
    const allImages = (batchResults || [])
      .filter((r) => r.success)
      .map((r) => ({
        base64: r.annotated_image_base64 as string,
        filename: r.filename as string,
        detections: (r.detections as unknown[]) || [],
      }));
    const allDets: unknown[] = [];
    allImages.forEach((img) => img.detections.forEach((d) => allDets.push(d)));
    return {
      detections: allDets,
      imageBase64: allImages[0]?.base64 || "",
      summary: `${results.total_files}张图片 · ${(results.aggregated_statistics as Record<string, number>)?.total_detections || 0}个实例`,
    };
  }

  if (mode === "video") {
    const summary = results.summary as Record<string, unknown> | undefined;
    const peakFrame = summary?.peak_frame as
      | Record<string, unknown>
      | undefined;
    const videoFrames = results.preview_frames as
      | Array<Record<string, unknown>>
      | undefined;
    let imageBase64 = "";
    if (peakFrame && videoFrames?.length) {
      const pf = videoFrames.find(
        (f) => f.frame_number === peakFrame.frame_number,
      );
      imageBase64 =
        (pf?.base64 as string) || (videoFrames[0]?.base64 as string) || "";
    }
    return {
      detections: (peakFrame?.detections as unknown[]) || [],
      imageBase64,
      videoUrl: results.annotated_video_url as string | undefined,
      summary: `${(results.video_info as Record<string, number>)?.total_frames || 0}帧 · ${summary?.frames_with_detections || 0}帧有检测 · ${summary?.total_detection_instances || 0}个实例`,
    };
  }

  return {
    detections: (results.detections as unknown[]) || [],
    imageBase64: (results.annotated_image_base64 as string) || "",
    summary: `${results.count || 0}个实例 · 置信度${(((results.statistics as Record<string, number>)?.avg_confidence || 0) * 100).toFixed(1)}%`,
  };
}

export function AIAnalysisView() {
  const { task } = useAppContext();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<TabType>("risk");

  // Three separate AI hook instances so tabs don't share state
  const riskAI = useAI();
  const qualityAI = useAI();
  const chatAI = useAI();
  const agentAI = useAgent();

  // Chat state
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [chatInput, setChatInput] = useState("");
  const chatEndRef = useRef<HTMLDivElement>(null);

  // Load stored detection
  const stored = useMemo<StoredDetection | null>(() => {
    try {
      const raw = localStorage.getItem("latest_detection");
      if (!raw) return null;
      const parsed = JSON.parse(raw) as StoredDetection;
      if (!parsed.results || !parsed.task) return null;
      // Only accept detections from the last hour
      if (Date.now() - parsed.timestamp > 3600_000) return null;
      return parsed;
    } catch {
      return null;
    }
  }, []);

  const detectionData = useMemo(
    () => (stored ? extractDetectionData(stored) : null),
    [stored],
  );

  // Fetch risk & quality analysis on mount when data is available
  useEffect(() => {
    if (!detectionData || !detectionData.detections.length || !stored) return;
    riskAI.analyzeRisk(
      stored.task,
      detectionData.imageBase64,
      detectionData.detections,
    );
    qualityAI.analyzeQuality(
      stored.task,
      detectionData.imageBase64,
      detectionData.detections,
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Auto-scroll chat
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, chatAI.loading]);

  const handleSend = useCallback(async () => {
    const text = chatInput.trim();
    if (!text || chatAI.loading || !detectionData?.detections.length || !stored)
      return;

    setMessages((prev) => [...prev, { role: "user", text }]);
    setChatInput("");
    await chatAI.chat(
      stored.task,
      detectionData.imageBase64,
      detectionData.detections,
      text,
    );
  }, [chatInput, chatAI, detectionData, stored]);

  // After chat completes, add AI response to messages
  const prevChatResult = useRef<string | null>(null);
  useEffect(() => {
    if (chatAI.result && chatAI.result !== prevChatResult.current) {
      prevChatResult.current = chatAI.result;
      setMessages((prev) => [...prev, { role: "ai", text: chatAI.result! }]);
    }
  }, [chatAI.result]);

  // ── No detection data state ──
  if (!stored || !detectionData) {
    return (
      <div className="flex flex-col h-full bg-paper items-center justify-center rounded-lg">
        <div className="text-left space-y-6 max-w-md px-6">
          <div className="w-20 h-20 mx-auto rounded-lg bg-neutral-100 flex items-center justify-center">
            <AlertTriangle className="w-10 h-10 text-accent-4" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-ink mb-2">暂无检测数据</h2>
            <p className="text-sm text-neutral-500 leading-relaxed">
              请先执行检测，再查看 AI 分析。AI 智能分析需要基于 YOLO
              检测结果进行综合评估。
            </p>
          </div>
          <button
            onClick={() => navigate("/detect-image")}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-accent hover:bg-accent/90 text-ink rounded-lg transition-colors text-sm font-medium "
          >
            <ArrowLeft className="w-4 h-4" />
            前往图像检测
          </button>
        </div>
      </div>
    );
  }

  const imageSrc = detectionData.imageBase64
    ? `data:image/png;base64,${detectionData.imageBase64}`
    : "";

  return (
    <div className="flex flex-col h-full bg-paper rounded-lg">
      {/* Header */}
      <div className="p-6 shrink-0 border-b-2 border-2 border-ink bg-white/80 backdrop-blur-sm flex items-start gap-6 rounded-lg">
        {imageSrc ? (
          <div className="w-24 h-24 rounded-lg overflow-hidden shrink-0 border border-2 border-ink bg-neutral-100">
            <img
              src={imageSrc}
              alt="Detection result"
              className="w-full h-full object-cover"
            />
          </div>
        ) : (
          <div className="w-24 h-24 rounded-lg shrink-0 border border-2 border-ink bg-neutral-100 flex items-center justify-center">
            <BrainCircuit className="w-8 h-8 text-neutral-400" />
          </div>
        )}
        <div className="flex-1">
          <div className="flex items-center gap-2 mb-2">
            <Sparkles className="w-5 h-5 text-accent" />
            <h1 className="text-xl font-bold text-ink">
              MasterVision AI 分析报告
            </h1>
          </div>
          <p className="text-sm text-neutral-500 mb-4">
            {detectionData.summary} · 基于 YOLO11-seg
            检测结果与视觉语言大模型的综合评估。
          </p>
          <div className="flex items-center gap-6">
            <StatusDot label="基础检测" done />
            <StatusDot
              label="风险分析"
              done={!riskAI.loading && !!riskAI.result}
              loading={riskAI.loading}
            />
            <StatusDot
              label="质量分析"
              done={!qualityAI.loading && !!qualityAI.result}
              loading={qualityAI.loading}
            />
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex px-6 border-b-2 border-2 border-ink bg-white/80 backdrop-blur-sm shrink-0 rounded-lg">
        <TabButton
          active={activeTab === "risk"}
          onClick={() => setActiveTab("risk")}
          icon={<ShieldAlert className="w-4 h-4" />}
          label="风险评估"
        />
        <TabButton
          active={activeTab === "quality"}
          onClick={() => setActiveTab("quality")}
          icon={<CheckCircle2 className="w-4 h-4" />}
          label="质量分析"
        />
        <TabButton
          active={activeTab === "chat"}
          onClick={() => setActiveTab("chat")}
          icon={<MessageSquare className="w-4 h-4" />}
          label="智能对话"
        />
        <TabButton
          active={activeTab === "agent"}
          onClick={() => setActiveTab("agent")}
          icon={<BrainCircuit className="w-4 h-4" />}
          label="Agent 分析"
        />
      </div>

      {/* Content */}
      <div className="flex-1 overflow-hidden relative">
        <AnimatePresence mode="wait">
          {/* Risk Tab */}
          {activeTab === "risk" && (
            <motion.div
              key="risk"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="absolute inset-0 overflow-y-auto p-6 scrollbar-hide"
            >
              <div className="max-w-3xl mx-auto">
                {riskAI.loading && (
                  <div className="flex flex-col items-center justify-center py-20 gap-4">
                    <Loader2 className="w-8 h-8 text-accent animate-spin" />
                    <span className="text-sm text-neutral-500">
                      AI 正在分析风险...
                    </span>
                  </div>
                )}

                {riskAI.error && !riskAI.loading && (
                  <div className="p-5 rounded-lg bg-accent/10 border border-accent/20 flex items-start gap-3">
                    <ShieldAlert className="w-5 h-5 text-accent shrink-0 mt-0.5" />
                    <div>
                      <h3 className="font-bold text-accent mb-1">
                        风险分析失败
                      </h3>
                      <p className="text-sm text-neutral-500">{riskAI.error}</p>
                    </div>
                  </div>
                )}

                {riskAI.result && !riskAI.loading && (
                  <div
                    className="prose prose-invert max-w-none prose-p:text-neutral-700 prose-headings:text-ink prose-li:text-neutral-700 prose-strong:text-ink prose-code:text-accent prose-pre:bg-white prose-pre:border prose-pre:border-2 border-ink rounded-lg"
                    dangerouslySetInnerHTML={{
                      __html: renderMarkdown(riskAI.result),
                    }}
                  />
                )}
              </div>
            </motion.div>
          )}

          {/* Quality Tab */}
          {activeTab === "quality" && (
            <motion.div
              key="quality"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="absolute inset-0 overflow-y-auto p-6 scrollbar-hide"
            >
              <div className="max-w-3xl mx-auto">
                {qualityAI.loading && (
                  <div className="flex flex-col items-center justify-center py-20 gap-4">
                    <Loader2 className="w-8 h-8 text-accent animate-spin" />
                    <span className="text-sm text-neutral-500">
                      AI 正在分析标注质量...
                    </span>
                  </div>
                )}

                {qualityAI.error && !qualityAI.loading && (
                  <div className="p-5 rounded-lg bg-accent/10 border border-accent/20 flex items-start gap-3">
                    <CheckCircle2 className="w-5 h-5 text-accent shrink-0 mt-0.5" />
                    <div>
                      <h3 className="font-bold text-accent mb-1">
                        质量分析失败
                      </h3>
                      <p className="text-sm text-neutral-500">
                        {qualityAI.error}
                      </p>
                    </div>
                  </div>
                )}

                {qualityAI.result && !qualityAI.loading && (
                  <div
                    className="prose prose-invert max-w-none prose-p:text-neutral-700 prose-headings:text-ink prose-li:text-neutral-700 prose-strong:text-ink prose-code:text-accent prose-pre:bg-white prose-pre:border prose-pre:border-2 border-ink rounded-lg"
                    dangerouslySetInnerHTML={{
                      __html: renderMarkdown(qualityAI.result),
                    }}
                  />
                )}
              </div>
            </motion.div>
          )}

          {/* Chat Tab */}
          {activeTab === "chat" && (
            <motion.div
              key="chat"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="absolute inset-0 flex flex-col"
            >
              <div className="flex-1 overflow-y-auto p-6 space-y-6 scrollbar-hide">
                {messages.length === 0 && !chatAI.loading && (
                  <ChatBubble
                    role="ai"
                    text="你好！我是基于当前检测结果的 AI 助手。我可以分析画面中的检测目标、评估风险、回答您的问题。"
                  />
                )}
                {messages.map((msg, i) => (
                  <ChatBubble key={i} role={msg.role} text={msg.text} />
                ))}
                {chatAI.loading && (
                  <div className="flex gap-4 max-w-3xl">
                    <div className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 bg-accent/20 text-accent">
                      <BrainCircuit className="w-4 h-4" />
                    </div>
                    <div className="p-4 rounded-lg text-sm panel text-neutral-700 rounded-lg flex items-center gap-2">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>思考中...</span>
                    </div>
                  </div>
                )}
                {chatAI.error && !chatAI.loading && (
                  <ChatBubble
                    role="ai"
                    text={`抱歉，对话出现错误：${chatAI.error}`}
                  />
                )}
                <div ref={chatEndRef} />
              </div>
              <div className="p-4 border-t-2 border-2 border-ink bg-white/80 backdrop-blur-sm shrink-0 rounded-lg">
                <div className="max-w-4xl mx-auto relative">
                  <input
                    type="text"
                    placeholder="向 AI 提问关于检测结果的细节..."
                    value={chatInput}
                    onChange={(e) => setChatInput(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && handleSend()}
                    disabled={chatAI.loading}
                    className="w-full bg-neutral-100 border border-2 border-ink rounded-lg pl-4 pr-12 py-3 text-sm text-ink placeholder-zinc-400 focus:outline-none focus:border-accent/50 transition-colors disabled:opacity-50"
                  />
                  <button
                    onClick={handleSend}
                    disabled={chatAI.loading || !chatInput.trim()}
                    className="absolute right-2 top-1/2 -translate-y-1/2 p-2 bg-accent hover:bg-accent/90 text-ink rounded-lg transition-colors disabled:opacity-50 "
                  >
                    <Send className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </motion.div>
          )}

          {/* Agent Tab */}
          {activeTab === "agent" && (
            <motion.div
              key="agent"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="absolute inset-0 flex flex-col"
            >
              <div className="flex-1 overflow-y-auto p-6 space-y-4 scrollbar-hide">
                <div className="max-w-3xl mx-auto">
                  {/* 模式切换 */}
                  <div className="flex items-center gap-3 mb-6">
                    <button
                      onClick={() =>
                        agentAI.connect("分析这张检测结果", "agent")
                      }
                      disabled={agentAI.loading}
                      className="px-4 py-2 bg-accent hover:bg-accent/90 text-ink rounded-lg text-sm font-medium transition-colors disabled:opacity-50"
                    >
                      🚀 启动 Agent 分析
                    </button>
                    {agentAI.loading && (
                      <span className="text-sm text-neutral-500 flex items-center gap-2">
                        <Loader2 className="w-4 h-4 animate-spin" />
                        分析中...
                      </span>
                    )}
                    {agentAI.connected && (
                      <span className="text-xs text-green-600">
                        ● WebSocket 已连接
                      </span>
                    )}
                  </div>

                  {/* 思考链 */}
                  {agentAI.steps.length > 0 && (
                    <div className="panel rounded-lg p-4 mb-4 border-2 border-ink">
                      <h3 className="text-sm font-bold text-ink mb-3">
                        📋 推理步骤
                      </h3>
                      <div className="space-y-2">
                        {agentAI.steps.map((step, i) => (
                          <AgentStepCard
                            key={step.id}
                            step={step}
                            isLast={i === agentAI.steps.length - 1}
                          />
                        ))}
                      </div>
                    </div>
                  )}

                  {/* 最终答案 */}
                  {agentAI.finalAnswer && (
                    <div className="rounded-lg panel border-2 border-ink p-4 mt-2">
                      <h3 className="text-sm font-bold text-ink mb-2">
                        ✅ 最终答案
                      </h3>
                      <div
                        className="prose prose-invert max-w-none text-sm prose-p:text-neutral-700 prose-headings:text-ink prose-li:text-neutral-700 prose-strong:text-ink prose-code:text-accent"
                        dangerouslySetInnerHTML={{
                          __html: renderMarkdown(agentAI.finalAnswer),
                        }}
                      />
                    </div>
                  )}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

// ── Sub-components ──

function TabButton({
  active,
  onClick,
  icon,
  label,
}: {
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
}) {
  return (
    <button
      onClick={onClick}
      className={`flex items-center gap-2 px-6 py-4 text-sm font-medium transition-colors border-b-2 ${
        active
          ? "border-accent text-accent"
          : "border-transparent text-neutral-500 hover:text-ink hover:border-ink"
      }`}
    >
      {icon}
      {label}
    </button>
  );
}

function StatusDot({
  label,
  done = false,
  loading = false,
}: {
  label: string;
  done?: boolean;
  loading?: boolean;
}) {
  return (
    <div className="flex items-center gap-2">
      {loading ? (
        <Loader2 className="w-2 h-2 text-accent animate-spin" />
      ) : (
        <div
          className={`w-2 h-2 rounded-lg ${done ? "bg-emerald-400" : "bg-zinc-100/20"}`}
        />
      )}
      <span className="text-xs text-neutral-700">
        {label}: {loading ? "分析中..." : done ? "完成" : "等待"}
      </span>
    </div>
  );
}

function ChatBubble({ role, text }: { role: "ai" | "user"; text: string }) {
  return (
    <div
      className={`flex gap-4 max-w-3xl ${role === "user" ? "ml-auto flex-row-reverse" : ""}`}
    >
      <div
        className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
          role === "ai"
            ? "bg-accent/20 text-accent"
            : "bg-neutral-100 text-neutral-700"
        }`}
      >
        {role === "ai" ? (
          <BrainCircuit className="w-4 h-4" />
        ) : (
          <span className="text-xs">U</span>
        )}
      </div>
      <div
        className={`p-4 rounded-lg text-sm leading-relaxed ${
          role === "ai"
            ? "panel text-neutral-700 rounded-lg"
            : "bg-accent text-ink rounded-lg"
        }`}
      >
        {text}
      </div>
    </div>
  );
}

function AgentStepCard({ step, isLast }: { step: AgentStep; isLast: boolean }) {
  const [expanded, setExpanded] = useState(false);

  return (
    <div className="relative pl-6">
      {/* 时间轴连线 */}
      <div
        className="absolute left-0 top-2 w-2.5 h-2.5 rounded-lg border-2"
        style={{ borderColor: step.color, backgroundColor: `${step.color}20` }}
      />
      {!isLast && (
        <div className="absolute left-[7px] top-4 bottom-0 w-0.5 bg-neutral-200" />
      )}

      <div className="cursor-pointer" onClick={() => setExpanded(!expanded)}>
        <div className="flex items-center gap-2 mb-0.5">
          <span style={{ color: step.color }} className="font-semibold text-xs">
            {step.icon} {step.label}
          </span>
          <span className="text-[10px] text-neutral-400">
            {new Date(step.timestamp).toLocaleTimeString()}
          </span>
        </div>

        {/* Plan 详情 */}
        {step.type === "plan" && step.data?.steps && (
          <div className="flex flex-wrap gap-1.5 mb-1">
            {(
              step.data.steps as Array<{
                step_id: number;
                description: string;
                tool: string | null;
              }>
            ).map((s) => (
              <span
                key={s.step_id}
                className="inline-block px-2 py-0.5 text-[11px] rounded-lg border"
                style={{ borderColor: step.color, color: step.color }}
              >
                {s.step_id}. {s.description.slice(0, 35)}
                {s.tool ? ` [${s.tool}]` : ""}
              </span>
            ))}
          </div>
        )}

        {/* ToolCall */}
        {step.type === "tool_call" && (
          <>
            <div className="flex items-center gap-2 text-xs text-neutral-600">
              <span className="font-medium">🔧 {step.data.tool as string}</span>
              {step.data.error ? (
                <span className="text-red-500">
                  ❌ {String(step.data.error).slice(0, 60)}
                </span>
              ) : (
                <span className="text-green-600">✅ 成功</span>
              )}
            </div>
            {expanded && step.data.input && (
              <pre className="mt-1 p-2 bg-neutral-50 rounded-lg text-[11px] overflow-x-auto border border-neutral-200">
                {JSON.stringify(step.data.input, null, 2).slice(0, 300)}
              </pre>
            )}
            {expanded && step.data.output && (
              <pre className="mt-1 p-2 bg-neutral-50 rounded-lg text-[11px] overflow-x-auto border border-neutral-200">
                {JSON.stringify(step.data.output, null, 2).slice(0, 300)}
              </pre>
            )}
            <button
              className="text-[11px] text-accent mt-0.5"
              onClick={(e) => {
                e.stopPropagation();
                setExpanded(!expanded);
              }}
            >
              {expanded ? "▲ 收起" : "▼ 展开详情"}
            </button>
          </>
        )}

        {/* Analyst/Critic */}
        {step.type === "analyst_insight" && (
          <div className="text-xs text-neutral-600">
            风险等级:{" "}
            <span className="font-semibold">
              {String(step.data.risk_level || "-")}
            </span>
            · 评分:{" "}
            <span className="font-semibold">
              {String(step.data.risk_score || "-")}
            </span>
            · 置信度: {String(step.data.analysis_confidence || "-")}
          </div>
        )}
        {step.type === "critic_feedback" && (
          <div className="text-xs text-neutral-600">
            质量评分:{" "}
            <span className="font-semibold">
              {String(step.data.quality_score || "-")}/5
            </span>
          </div>
        )}

        {/* Error */}
        {step.type === "error" && (
          <div className="text-xs text-red-500 mt-0.5">
            {String(step.data.error || step.data.output || "")}
          </div>
        )}
      </div>
    </div>
  );
}

// ── Markdown renderer ──
// Simple regex-based renderer for AI analysis output (headings, lists, bold, paragraphs)
function renderMarkdown(raw: string): string {
  if (!raw) return "";

  let html = raw
    // Escape HTML entities
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    // Code blocks ```...```
    .replace(/```(\w*)\n([\s\S]*?)```/g, (_m, lang, code) => {
      return `<pre class="bg-white border border-ink rounded-lg p-4 overflow-x-auto my-3"><code class="text-sm text-accent">${code.trim()}</code></pre>`;
    });

  // Inline code
  html = html.replace(
    /`([^`]+)`/g,
    '<code class="bg-neutral-100 text-accent px-1 py-0.5 rounded-lg text-xs">$1</code>',
  );

  // Bold **text**
  html = html.replace(/\*\*(.+?)\*\*/g, '<strong class="text-ink">$1</strong>');

  // Headings
  html = html.replace(
    /^#### (.+)$/gm,
    '<h4 class="text-sm font-semibold text-ink mt-4 mb-2">$1</h4>',
  );
  html = html.replace(
    /^### (.+)$/gm,
    '<h3 class="text-base font-bold text-ink mt-5 mb-3">$1</h3>',
  );
  html = html.replace(
    /^## (.+)$/gm,
    '<h2 class="text-lg font-bold text-ink mt-6 mb-3">$1</h2>',
  );
  html = html.replace(
    /^# (.+)$/gm,
    '<h1 class="text-xl font-bold text-ink mt-6 mb-4">$1</h1>',
  );

  // Unordered lists
  html = html.replace(
    /^[*-] (.+)$/gm,
    '<li class="text-neutral-700 ml-4 list-disc">$1</li>',
  );

  // Numbered lists
  html = html.replace(
    /^\d+\. (.+)$/gm,
    '<li class="text-neutral-700 ml-4 list-decimal">$1</li>',
  );

  // Wrap consecutive <li> in <ul>
  html = html.replace(
    /((?:<li[^>]*>.*?<\/li>\n?)+)/g,
    '<ul class="my-2 space-y-1">$1</ul>',
  );

  // HR
  html = html.replace(/^---$/gm, '<hr class="border-ink my-4" />');

  // Paragraphs: wrap remaining lines
  html = html
    .split(/\n\n+/)
    .map((block) => {
      const trimmed = block.trim();
      if (!trimmed) return "";
      if (
        trimmed.startsWith("<h") ||
        trimmed.startsWith("<pre") ||
        trimmed.startsWith("<ul") ||
        trimmed.startsWith("<hr")
      ) {
        return trimmed;
      }
      // Single newlines → <br>
      const withBreaks = trimmed.replace(/\n/g, "<br/>");
      return `<p class="text-neutral-700 leading-relaxed my-2">${withBreaks}</p>`;
    })
    .join("\n");

  return html;
}
