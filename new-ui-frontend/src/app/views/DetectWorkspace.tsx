import { useState, useEffect, useCallback, useRef } from "react";
import {
  Upload,
  Play,
  Settings2,
  Download,
  Image as ImageIcon,
  Video,
  Copy,
  Maximize,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { motion } from "motion/react";
import { useAppContext, type DetectMode } from "../context/AppContext";
import { FileUploader } from "../components/detection/FileUploader";
import { DetectionCanvas } from "../components/detection/DetectionCanvas";
import { DetectionTable } from "../components/detection/DetectionTable";
import { DetectionResultPanel } from "../components/detection/DetectionResultPanel";
import { ClassChart } from "../components/detection/ClassChart";
import { useDetection } from "../../hooks/useDetection";
import { useNavigate } from "react-router";
import { CLASS_HEX_COLORS } from "../../lib/constants";
import { useMagnetic } from "../../lib/effects";

export function DetectWorkspace({ mode }: { mode: DetectMode }) {
  const { task } = useAppContext();
  const navigate = useNavigate();
  const { loading, error, results, detect, clear } = useDetection();
  const [files, setFiles] = useState<File[]>([]);
  const [previews, setPreviews] = useState<string[]>([]);
  const [conf, setConf] = useState(0.5);
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const [hasDetected, setHasDetected] = useState(false);
  const detectBtnRef = useRef<HTMLButtonElement>(null);
  const [videoUrl, setVideoUrl] = useState<string>("");

  useMagnetic(detectBtnRef);

  useEffect(() => {
    const urls = files.map((f) => URL.createObjectURL(f));
    setPreviews(urls);
    setVideoUrl(urls[0] || "");
    return () => urls.forEach((u) => URL.revokeObjectURL(u));
  }, [files]);

  const handleDetect = useCallback(async () => {
    if (files.length === 0) return;
    setHasDetected(false);
    await detect(files, conf, 0.7, mode);
    setHasDetected(true);
  }, [files, conf, mode, detect]);

  const handleFile = useCallback(
    (newFiles: File[]) => {
      setFiles(newFiles);
      clear();
      setHasDetected(false);
    },
    [clear],
  );

  const handleClear = useCallback(() => {
    setFiles([]);
    setPreviews([]);
    setVideoUrl("");
    clear();
    setHasDetected(false);
  }, [clear]);

  const modeIcon =
    mode === "image" ? (
      <ImageIcon className="w-5 h-5 text-accent" />
    ) : mode === "batch" ? (
      <Copy className="w-5 h-5 text-accent-2" />
    ) : (
      <Video className="w-5 h-5 text-accent-4" />
    );

  const modeLabel =
    mode === "image"
      ? "单图检测模式"
      : mode === "batch"
        ? "批量检测模式"
        : "视频流检测";

  const detections = (results as { detections?: unknown[] })?.detections || [];
  const batchResults = (results as { results?: unknown[] })?.results;
  const videoInfo = (results as { video_info?: unknown })?.video_info;

  const getStats = () => {
    if (!results) return null;
    const r = results as Record<string, unknown>;
    return {
      total_detections:
        (r.count as number) ??
        (r.summary as Record<string, number>)?.total_detection_instances ??
        (r.aggregated_statistics as Record<string, number>)?.total_detections ??
        detections.length,
      avg_confidence: (r.statistics as Record<string, number>)?.avg_confidence,
      inference_time_ms:
        (r.inference_time_ms as number) ??
        (r.total_inference_time_ms as number),
    };
  };

  const stats = getStats();
  const colors = CLASS_HEX_COLORS[task || ""] || {};

  const renderToolbar = () => (
    <div className="h-14 border-b-2 border-2 border-ink flex items-center justify-between px-4 shrink-0 bg-white/80 backdrop-blur-sm rounded-lg">
      <div className="flex items-center gap-3">
        <div className="p-1.5 bg-neutral-100 rounded-lg border border-2 border-ink">
          {modeIcon}
        </div>
        <span className="text-sm font-medium text-ink">{modeLabel}</span>
        {files.length > 0 && (
          <>
            <div className="w-px h-4 bg-neutral-100/50 mx-2" />
            <span className="text-xs text-neutral-500 max-w-[200px] truncate">
              {files[0].name}
              {files.length > 1 ? ` +${files.length - 1}` : ""}
            </span>
            {stats && (
              <span className="text-xs text-accent-2 ml-2">
                {stats.total_detections} 个实例
              </span>
            )}
          </>
        )}
      </div>
      <div className="flex items-center gap-4">
        <div className="flex items-center gap-2">
          <span className="text-xs text-neutral-500">置信度</span>
          <input
            type="range"
            min="0.1"
            max="0.9"
            step="0.05"
            value={conf}
            onChange={(e) => setConf(parseFloat(e.target.value))}
            className="w-20 h-1 appearance-none bg-neutral-200 rounded-lg [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-3 [&::-webkit-slider-thumb]:h-3 [&::-webkit-slider-thumb]:rounded-lg [&::-webkit-slider-thumb]:bg-accent [&::-webkit-slider-thumb]:cursor-pointer"
          />
        </div>
        <button
          className="p-2 text-neutral-500 hover:text-ink hover:bg-paper rounded-lg transition-colors"
          onClick={() => document.getElementById("file-input")?.click()}
        >
          <Upload className="w-4 h-4" />
        </button>
        <button
          ref={detectBtnRef}
          onClick={handleDetect}
          disabled={loading || files.length === 0}
          className="flex items-center gap-2 px-6 py-2.5 bg-accent hover:bg-red-700 rounded-lg font-medium  transition-colors text-white text-sm disabled:opacity-50"
        >
          {loading ? (
            <motion.div
              animate={{ rotate: 360 }}
              transition={{ repeat: Infinity, duration: 1, ease: "linear" }}
            >
              <Settings2 className="w-4 h-4" />
            </motion.div>
          ) : (
            <Play className="w-4 h-4" />
          )}
          {loading ? "处理中..." : mode === "video" ? "开始分析" : "开始检测"}
        </button>
      </div>
    </div>
  );

  // Loading state
  if (loading) {
    return (
      <div className="flex flex-col h-full bg-paper rounded-lg">
        {renderToolbar()}
        <div className="flex-1 flex items-center justify-center bg-white rounded-lg">
          <div className="flex flex-col items-center">
            <div className="w-16 h-16 border-4 border-zinc-100/10 border-t-accent rounded-lg animate-spin mb-4" />
            <div className="text-ink font-medium tracking-widest text-sm mb-2">
              {mode === "video"
                ? "视频逐帧分割中..."
                : "YOLO11-seg 实例分割中..."}
            </div>
            {files[0] && (
              <div className="text-xs text-neutral-500">{files[0].name}</div>
            )}
            <div className="w-48 h-1 bg-neutral-200 rounded-lg mt-4 overflow-hidden">
              <motion.div
                className="h-full bg-accent"
                initial={{ width: "0%" }}
                animate={{ width: "100%" }}
                transition={{ duration: 3, ease: "easeInOut" }}
              />
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Error state
  if (error) {
    return (
      <div className="flex flex-col h-full bg-paper rounded-lg">
        {renderToolbar()}
        <div className="flex-1 flex items-center justify-center bg-white rounded-lg">
          <div className="panel p-6 max-w-md text-left">
            <div className="text-accent text-lg font-semibold mb-2">
              检测失败
            </div>
            <p className="text-sm text-neutral-500 mb-4">{error}</p>
            <button
              onClick={() => clear()}
              className="px-4 py-2 bg-accent hover:bg-red-700 rounded-lg text-ink text-sm "
            >
              清除重试
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full bg-paper rounded-lg">
      {renderToolbar()}

      <div className="flex flex-1 overflow-hidden">
        {/* Left: File uploader + Canvas area */}
        <div className="flex-1 flex flex-col overflow-hidden">
          {/* File upload area */}
          {!hasDetected && files.length === 0 && (
            <div className="flex-1 flex items-center justify-center p-6">
              <FileUploader
                mode={mode}
                files={files}
                previews={previews}
                onFile={(f) => {
                  handleFile(f);
                  setPreviews(f.map((file) => URL.createObjectURL(file)));
                }}
                onClear={handleClear}
              />
            </div>
          )}

          {/* Detection canvas area */}
          {previews.length > 0 && (
            <div className="flex-1 relative overflow-hidden">
              {mode === "video" && videoUrl ? (
                <DetectionCanvas
                  mode={mode}
                  imageSrc={videoUrl}
                  results={results}
                  confidence={conf}
                />
              ) : previews.length === 1 ? (
                <DetectionCanvas
                  mode="image"
                  imageSrc={previews[0]}
                  results={results}
                  confidence={conf}
                />
              ) : (
                <div className="p-4 overflow-y-auto scrollbar-hide">
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {previews.map((src, i) => (
                      <div
                        key={i}
                        onMouseEnter={() => setHoveredIndex(i)}
                        onMouseLeave={() => setHoveredIndex(null)}
                        className={cn(
                          "relative bg-white border overflow-hidden transition-all duration-300",
                          hoveredIndex === i
                            ? "border-accent/40 "
                            : "border-ink",
                        )}
                      >
                        <img
                          src={src}
                          alt={`preview-${i}`}
                          className="w-full h-auto"
                        />
                        <div className="absolute bottom-0 left-0 right-0 p-2 bg-neutral-200/80 text-xs text-neutral-700 truncate">
                          {files[i]?.name}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right: Results panel */}
        {hasDetected && results && (
          <DetectionResultPanel
            results={results}
            mode={mode}
            task={task || "construction"}
            colors={colors}
          />
        )}
      </div>

      {/* Bottom: Detection table */}
      {hasDetected && detections.length > 0 && (
        <div className="border-t-2 border-2 border-ink">
          <DetectionTable detections={detections} colors={colors} />
        </div>
      )}
    </div>
  );
}

function cn(...classes: (string | boolean | undefined)[]) {
  return classes.filter(Boolean).join(" ");
}
