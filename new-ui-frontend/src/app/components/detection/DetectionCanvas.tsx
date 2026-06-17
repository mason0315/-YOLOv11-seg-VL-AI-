import { useState, useCallback } from "react";

interface Detection {
  class_name: string;
  confidence: number;
  bbox: { x1: number; y1: number; x2: number; y2: number };
  color?: string;
}

export function DetectionCanvas({
  imageUrl,
  detections,
  hoveredIndex,
  onHoverDet,
  onClickDet,
}: {
  imageUrl: string;
  detections: Detection[];
  hoveredIndex?: number | null;
  onHoverDet?: (i: number | null) => void;
  onClickDet?: (i: number) => void;
}) {
  const [scale, setScale] = useState(1);
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState(false);
  const [panStart, setPanStart] = useState({ x: 0, y: 0 });

  const handleWheel = useCallback((e: React.WheelEvent) => {
    e.preventDefault();
    const delta = e.deltaY > 0 ? 0.9 : 1.1;
    setScale((s) => Math.max(0.5, Math.min(6, s * delta)));
  }, []);

  const handleMouseDown = useCallback(
    (e: React.MouseEvent) => {
      if (e.button === 0) {
        setIsPanning(true);
        setPanStart({ x: e.clientX - position.x, y: e.clientY - position.y });
      }
    },
    [position],
  );

  const handleMouseMove = useCallback(
    (e: React.MouseEvent) => {
      if (isPanning) {
        setPosition({ x: e.clientX - panStart.x, y: e.clientY - panStart.y });
      }
    },
    [isPanning, panStart],
  );

  const handleMouseUp = useCallback(() => setIsPanning(false), []);

  const handleDoubleClick = useCallback(() => {
    setScale(1);
    setPosition({ x: 0, y: 0 });
  }, []);

  return (
    <div
      className="relative flex-1 overflow-hidden bg-paper rounded-lg border border-2 border-ink"
      onWheel={handleWheel}
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onMouseLeave={handleMouseUp}
      onDoubleClick={handleDoubleClick}
      style={{ cursor: isPanning ? "grabbing" : "grab" }}
    >
      <div className="absolute inset-0 mv-grid-bg" />

      <div
        className="absolute inset-0 flex items-center justify-center transition-transform duration-100"
        style={{
          transform: `translate(${position.x}px, ${position.y}px) scale(${scale})`,
        }}
      >
        <div className="relative">
          <img
            src={imageUrl}
            alt="Detection result"
            className="max-w-full max-h-[calc(100vh-16rem)] object-contain rounded-lg "
            draggable={false}
          />

          {detections?.map((d, i) => {
            if (!d.bbox) return null;
            const w = d.bbox.x2 - d.bbox.x1;
            const h = d.bbox.y2 - d.bbox.y1;

            return (
              <div
                key={i}
                className="absolute pointer-events-auto transition-all duration-200"
                style={{
                  left: `${d.bbox.x1}px`,
                  top: `${d.bbox.y1}px`,
                  width: `${w}px`,
                  height: `${h}px`,
                }}
                onMouseEnter={() => onHoverDet?.(i)}
                onMouseLeave={() => onHoverDet?.(null)}
                onClick={() => onClickDet?.(i)}
              >
                <div
                  className={`w-full h-full border-2 rounded-lg transition-all duration-200 ${
                    hoveredIndex === i
                      ? "ring-2 ring-zinc-100/50 brightness-150"
                      : ""
                  }`}
                  style={{
                    borderColor: d.color || "#0a84ff",
                    backgroundColor:
                      hoveredIndex === i
                        ? `${d.color || "#0a84ff"}30`
                        : `${d.color || "#0a84ff"}15`,
                  }}
                >
                  <div
                    className="absolute -top-6 left-0 text-[10px] font-bold px-1.5 py-0.5 rounded-lg-sm whitespace-nowrap"
                    style={{
                      backgroundColor: d.color || "#0a84ff",
                      color: "#000",
                    }}
                  >
                    {d.class_name} {(d.confidence * 100).toFixed(0)}%
                  </div>
                  <div className="absolute top-0 left-0 w-3 h-3 border-t-2 border-l-2 border-zinc-100/60" />
                  <div className="absolute top-0 right-0 w-3 h-3 border-t-2 border-r-2 border-zinc-100/60" />
                  <div className="absolute bottom-0 left-0 w-3 h-3 border-b-2 border-l-2 border-zinc-100/60" />
                  <div className="absolute bottom-0 right-0 w-3 h-3 border-b-2 border-r-2 border-zinc-100/60" />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Zoom controls */}
      <div className="absolute bottom-4 right-4 flex items-center gap-1 bg-paper/85 backdrop-blur-sm p-1 rounded-lg border border-2 border-ink">
        <button
          onClick={() => setScale((s) => Math.max(0.5, s * 0.8))}
          className="p-1.5 text-neutral-400 hover:text-ink rounded hover:bg-neutral-100/50 transition-colors"
        >
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          >
            <circle cx="11" cy="11" r="8" />
            <line x1="21" y1="21" x2="16.65" y2="16.65" />
            <line x1="8" y1="11" x2="14" y2="11" />
          </svg>
        </button>
        <span className="text-xs text-neutral-500 w-10 text-left">
          {Math.round(scale * 100)}%
        </span>
        <button
          onClick={() => setScale((s) => Math.min(6, s * 1.25))}
          className="p-1.5 text-neutral-400 hover:text-ink rounded hover:bg-neutral-100/50 transition-colors"
        >
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          >
            <circle cx="11" cy="11" r="8" />
            <line x1="21" y1="21" x2="16.65" y2="16.65" />
            <line x1="8" y1="11" x2="14" y2="11" />
            <line x1="11" y1="8" x2="11" y2="14" />
          </svg>
        </button>
        <div className="w-px h-4 bg-neutral-100/50 mx-1" />
        <button
          onClick={handleDoubleClick}
          className="p-1.5 text-neutral-400 hover:text-ink rounded hover:bg-neutral-100/50 transition-colors"
        >
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          >
            <path d="M8 3H5a2 2 0 00-2 2v3m18 0V5a2 2 0 00-2-2h-3m0 18h3a2 2 0 002-2v-3M3 16v3a2 2 0 002 2h3" />
          </svg>
        </button>
      </div>

      <div className="absolute top-3 left-3 text-[10px] text-neutral-400">
        滚轮缩放 · 拖拽平移 · 双击重置
      </div>
    </div>
  );
}
