import { Download, BrainCircuit } from "lucide-react";

interface ResultStats {
  total_detections?: number;
  avg_confidence?: number;
  inference_time_ms?: number;
}

export function DetectionResultPanel({
  stats,
  onExport,
  onAIAnalysis,
}: {
  stats: ResultStats | null;
  detections: unknown[];
  onExport?: () => void;
  onAIAnalysis?: () => void;
}) {
  if (!stats) {
    return (
      <div className="h-full flex flex-col items-center justify-center text-left text-neutral-400 p-8">
        <div className="w-16 h-16 rounded-lg bg-neutral-100 flex items-center justify-center mb-4">
          <BrainCircuit className="w-6 h-6 text-neutral-400" />
        </div>
        <p className="text-sm">选择文件并点击检测</p>
      </div>
    );
  }

  return (
    <div className="p-4 space-y-6">
      {/* Summary */}
      <div className="grid grid-cols-2 gap-3">
        <div className="p-3 bg-neutral-100 rounded-lg border border-2 border-ink">
          <div className="text-xs text-neutral-400 mb-1">实例总数</div>
          <div className="text-xl font-semibold text-ink">
            {stats.total_detections || 0}
          </div>
        </div>
        <div className="p-3 bg-neutral-100 rounded-lg border border-2 border-ink">
          <div className="text-xs text-neutral-400 mb-1">平均置信度</div>
          <div className="text-xl font-semibold text-accent-2">
            {stats.avg_confidence
              ? `${(stats.avg_confidence * 100).toFixed(1)}%`
              : "-"}
          </div>
        </div>
      </div>

      {/* AI Analysis CTA */}
      {onAIAnalysis && (
        <button
          onClick={onAIAnalysis}
          className="w-full flex items-center gap-3 p-3 rounded-lg bg-gradient-to-r from-[#e63946]/10 to-purple-900/10 border border-accent/20 hover:border-accent/40 transition-colors group"
        >
          <div className="p-2 rounded-lg bg-accent/20 text-accent group-hover:scale-110 transition-transform">
            <BrainCircuit className="w-5 h-5" />
          </div>
          <div className="text-left">
            <div className="text-sm font-medium text-ink">AI 智能分析</div>
            <div className="text-xs text-neutral-400">
              标注合理性 · 风险识别 · 应对措施
            </div>
          </div>
        </button>
      )}

      {/* Export */}
      {onExport && (
        <button
          onClick={onExport}
          className="w-full flex items-center gap-3 p-3 rounded-lg bg-neutral-100 border border-2 border-ink hover:bg-neutral-100/50 transition-colors"
        >
          <Download className="w-5 h-5 text-neutral-400" />
          <span className="text-sm text-ink">导出结果</span>
        </button>
      )}
    </div>
  );
}
