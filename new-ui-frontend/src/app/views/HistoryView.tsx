import { useState, useEffect } from "react";
import {
  History,
  Trash2,
  Clock,
  Image as ImageIcon,
  Copy,
  Video,
} from "lucide-react";
import { motion } from "motion/react";

interface HistoryItem {
  task: string;
  mode: string;
  filename: string;
  count: number;
  time: number;
}

export function HistoryView() {
  const [history, setHistory] = useState<HistoryItem[]>([]);

  useEffect(() => {
    try {
      const raw = localStorage.getItem("detection_history");
      setHistory(raw ? JSON.parse(raw) : []);
    } catch {
      setHistory([]);
    }
  }, []);

  const clearHistory = () => {
    localStorage.removeItem("detection_history");
    setHistory([]);
  };

  const modeIcon = (mode: string) => {
    switch (mode) {
      case "batch":
        return <Copy className="w-4 h-4" />;
      case "video":
        return <Video className="w-4 h-4" />;
      default:
        return <ImageIcon className="w-4 h-4" />;
    }
  };

  return (
    <div className="flex-1 overflow-y-auto p-6 lg:p-10 scrollbar-hide">
      <div className="max-w-4xl mx-auto space-y-8">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-ink mb-2">检测历史</h1>
            <p className="text-neutral-500">最近 50 条检测记录</p>
          </div>
          {history.length > 0 && (
            <button
              onClick={clearHistory}
              className="flex items-center gap-2 px-4 py-2 text-sm text-accent hover:bg-accent/10 rounded-lg transition-colors"
            >
              <Trash2 className="w-4 h-4" />
              清空记录
            </button>
          )}
        </div>

        {history.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-left">
            <div className="w-20 h-20 rounded-lg bg-neutral-100 flex items-center justify-center mb-6">
              <History className="w-8 h-8 text-neutral-400" />
            </div>
            <h3 className="text-lg font-medium text-ink mb-2">
              暂无检测记录
            </h3>
            <p className="text-sm text-neutral-500">
              完成一次检测后，记录将自动保存在这里
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {history.map((item, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.03 }}
                className="flex items-center gap-4 p-4 rounded-lg panel hover:bg-paper transition-colors"
              >
                <div className="w-10 h-10 rounded-lg bg-accent/10 flex items-center justify-center text-accent">
                  {modeIcon(item.mode)}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-medium text-ink truncate">
                    {item.filename}
                  </div>
                  <div className="flex items-center gap-3 text-xs text-neutral-500 mt-0.5">
                    <span>
                      {item.task === "construction" ? "施工区域" : "自然灾害"}
                    </span>
                    <span>{item.count} 个实例</span>
                    <span className="flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {new Date(item.time).toLocaleString("zh-CN")}
                    </span>
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
