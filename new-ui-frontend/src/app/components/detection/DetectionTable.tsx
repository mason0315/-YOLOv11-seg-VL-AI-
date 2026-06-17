import { cn } from "../../../lib/utils";

interface Detection {
  class_name: string;
  confidence: number;
  bbox?: { x1: number; y1: number; x2: number; y2: number };
  area_percent?: number;
  color?: string;
}

export function DetectionTable({
  detections,
  onHighlight,
  hoveredIndex,
}: {
  detections: Detection[];
  onHighlight?: (i: number | null) => void;
  hoveredIndex?: number | null;
}) {
  if (!detections || detections.length === 0) return null;

  return (
    <div className="panel rounded-lg overflow-hidden">
      <div className="flex items-center justify-between px-4 py-3 border-b-2 border-2 border-ink">
        <span className="text-sm font-medium text-ink">实例分割结果</span>
        <span className="text-xs px-2 py-0.5 rounded-lg bg-accent/20 text-accent">
          {detections.length}
        </span>
      </div>
      <div className="max-h-[320px] overflow-y-auto">
        {detections.map((d, i) => (
          <div
            key={i}
            className={cn(
              "flex items-center gap-3 px-4 py-2.5 border-b-2 border-ink transition-colors cursor-pointer",
              hoveredIndex === i ? "bg-accent/10" : "hover:bg-neutral-100",
            )}
            onMouseEnter={() => onHighlight?.(i)}
            onMouseLeave={() => onHighlight?.(null)}
          >
            <div
              className="w-2.5 h-2.5 rounded-lg shrink-0"
              style={{ backgroundColor: d.color || "#0a84ff" }}
            />
            <div className="flex-1 min-w-0">
              <div className="text-sm text-gray-800 truncate">
                #{i + 1} {d.class_name}
              </div>
              <div className="text-xs text-neutral-400">
                {d.area_percent != null && (
                  <span className="text-accent-2 font-medium">
                    mask {d.area_percent}%
                  </span>
                )}
                {d.bbox
                  ? ` bbox [${d.bbox.x1.toFixed(0)} ${d.bbox.y1.toFixed(0)} ${d.bbox.x2.toFixed(0)} ${d.bbox.y2.toFixed(0)}]`
                  : ""}
              </div>
            </div>
            <div className="text-xs font-mono text-neutral-500">
              {(d.confidence * 100).toFixed(1)}%
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
