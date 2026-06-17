import { useState, useEffect, useCallback } from "react";
import { FileJson, Table, Download, Trash2 } from "lucide-react";
import { motion } from "motion/react";

interface HistoryItem {
  task: string;
  mode: string;
  filename: string;
  count: number;
  time: number;
}

export function ExportView() {
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem("detection_history");
      setHistory(raw ? JSON.parse(raw) : []);
    } catch {
      setHistory([]);
    }
  }, []);

  const exportJSON = useCallback(() => {
    const blob = new Blob([JSON.stringify(history, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `detection_history_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setMsg("JSON 导出成功");
    setTimeout(() => setMsg(null), 2000);
  }, [history]);

  const exportCSV = useCallback(() => {
    const header = "时间,任务,模式,文件名,检测数\n";
    const rows = history
      .map((h) => {
        const time = new Date(h.time).toLocaleString("zh-CN", {
          hour12: false,
        });
        const task = h.task === "construction" ? "施工区域" : "自然灾害";
        const mode =
          { image: "单图", batch: "批量", video: "视频" }[h.mode] || h.mode;
        return `${time},${task},${mode},"${h.filename || ""}",${h.count || 0}`;
      })
      .join("\n");
    const blob = new Blob(["\uFEFF" + header + rows], {
      type: "text/csv;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `detection_history_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    setMsg("CSV 导出成功");
    setTimeout(() => setMsg(null), 2000);
  }, [history]);

  const clearAll = useCallback(() => {
    localStorage.removeItem("detection_history");
    setHistory([]);
    setMsg("已清空");
    setTimeout(() => setMsg(null), 2000);
  }, []);

  return (
    <div className="flex-1 overflow-y-auto p-6 lg:p-10 scrollbar-hide">
      <div className="max-w-4xl mx-auto space-y-8">
        <div>
          <h1 className="text-2xl font-bold text-ink mb-2">数据导出</h1>
          <p className="text-neutral-500">导出检测历史记录为 JSON 或 CSV 格式</p>
        </div>

        <div className="panel rounded-lg p-6">
          <h3 className="text-lg font-medium text-ink mb-4">导出格式</h3>

          <div className="grid sm:grid-cols-2 gap-4">
            {/* JSON Card */}
            <motion.div
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              className="flex flex-col p-5 rounded-lg panel hover:border-2 border-ink transition-colors"
            >
              <div className="w-10 h-10 rounded-lg bg-accent-4/10 flex items-center justify-center mb-3">
                <FileJson className="w-5 h-5 text-accent-4" />
              </div>
              <h4 className="text-sm font-semibold text-ink mb-1">
                JSON 格式
              </h4>
              <p className="text-xs text-neutral-500 mb-1">
                完整检测数据，含坐标和置信度
              </p>
              <p className="text-xs text-neutral-400 mb-4">
                {history.length} 条记录
              </p>
              <button
                onClick={exportJSON}
                className="flex items-center justify-center gap-1.5 w-full py-2 bg-accent hover:bg-accent/90 text-ink text-xs font-medium rounded-lg transition-colors "
              >
                <Download className="w-3.5 h-3.5" />
                导出 JSON
              </button>
            </motion.div>

            {/* CSV Card */}
            <motion.div
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              className="flex flex-col p-5 rounded-lg panel hover:border-2 border-ink transition-colors"
            >
              <div className="w-10 h-10 rounded-lg bg-emerald-400/10 flex items-center justify-center mb-3">
                <Table className="w-5 h-5 text-accent-2" />
              </div>
              <h4 className="text-sm font-semibold text-ink mb-1">
                CSV 格式
              </h4>
              <p className="text-xs text-neutral-500 mb-1">
                表格数据，可用 Excel 打开
              </p>
              <p className="text-xs text-neutral-400 mb-4">
                {history.length} 条记录
              </p>
              <button
                onClick={exportCSV}
                className="flex items-center justify-center gap-1.5 w-full py-2 bg-emerald-500 hover:bg-emerald-600 text-ink text-xs font-medium rounded-lg transition-colors "
              >
                <Download className="w-3.5 h-3.5" />
                导出 CSV
              </button>
            </motion.div>
          </div>

          <div className="mt-6 pt-5 border-t-2 border-2 border-ink flex items-center justify-between">
            <button
              onClick={clearAll}
              className="flex items-center gap-2 px-4 py-2 text-sm text-accent hover:bg-accent/10 rounded-lg transition-colors"
            >
              <Trash2 className="w-4 h-4" />
              清空全部历史
            </button>
            {msg && (
              <span className="text-xs text-accent-2 font-mono">{msg}</span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
