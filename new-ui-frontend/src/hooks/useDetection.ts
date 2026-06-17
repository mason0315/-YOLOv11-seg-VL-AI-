import { useState, useCallback } from "react";
import { detectImage, detectBatch, detectVideo } from "../lib/api";
import { useAppContext } from "../app/context/AppContext";
import type { DetectMode } from "../app/context/AppContext";

function saveHistory(
  result: Record<string, unknown>,
  task: string,
  mode: string,
) {
  try {
    const raw = localStorage.getItem("detection_history");
    const list = raw ? JSON.parse(raw) : [];
    const count =
      (result.count as number) ??
      (result.summary as Record<string, number>)?.total_detection_instances ??
      (result.aggregated_statistics as Record<string, number>)
        ?.total_detections ??
      0;
    const filename =
      (result.filename as string) ?? (result.video_info ? "视频" : "批量");
    list.unshift({ task, mode, filename, count, time: Date.now() });
    if (list.length > 50) list.length = 50;
    localStorage.setItem("detection_history", JSON.stringify(list));
  } catch {
    /* ignore */
  }
}

function extractCount(result: Record<string, unknown>): number {
  return (
    (result.count as number) ??
    (result.summary as Record<string, number>)?.total_detection_instances ??
    (result.aggregated_statistics as Record<string, number>)
      ?.total_detections ??
    0
  );
}

function extractTime(result: Record<string, unknown>): number {
  return (
    (result.inference_time_ms as number) ??
    (result.total_inference_time_ms as number) ??
    0
  );
}

interface DetectionState {
  loading: boolean;
  error: string | null;
  results: unknown | null;
}

export function useDetection() {
  const { task, currentMode, addSessionResult } = useAppContext();
  const [state, setState] = useState<DetectionState>({
    loading: false,
    error: null,
    results: null,
  });

  const detect = useCallback(
    async (files: File[], conf = 0.5, iou = 0.7, mode?: DetectMode) => {
      if (!task || files.length === 0) return;

      const m = mode || currentMode;
      setState({ loading: true, error: null, results: null });

      try {
        let res;
        if (m === "batch") {
          res = await detectBatch(task, files, conf, iou);
        } else if (m === "video") {
          res = await detectVideo(task, files[0], conf, iou);
        } else {
          res = await detectImage(task, files[0], conf, iou);
        }
        const data = res.data as Record<string, unknown>;
        setState({ loading: false, error: null, results: data });

        // Persist latest detection for AIAnalysisView
        try {
          localStorage.setItem(
            "latest_detection",
            JSON.stringify({
              task,
              results: data,
              mode: m,
              timestamp: Date.now(),
            }),
          );
        } catch {
          /* ignore */
        }

        // Save history + track session stats
        const count = extractCount(data);
        const time = extractTime(data);
        saveHistory(data, task, m);
        addSessionResult({
          mode: m,
          count,
          time,
          batchFiles:
            m === "batch"
              ? (data.total_files as number) || files.length
              : undefined,
        });

        return data;
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : "检测失败";
        setState({ loading: false, error: msg, results: null });
      }
    },
    [task, currentMode, addSessionResult],
  );

  const clear = useCallback(() => {
    setState({ loading: false, error: null, results: null });
  }, []);

  return { ...state, detect, clear };
}
