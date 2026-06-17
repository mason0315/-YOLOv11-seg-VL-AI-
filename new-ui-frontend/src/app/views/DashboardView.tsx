import {
  Activity,
  Clock,
  Image as ImageIcon,
  Copy,
  Video,
  ArrowRight,
} from "lucide-react";
import { Link } from "react-router";
import { motion } from "motion/react";
import { useState, useEffect } from "react";
import { useAppContext } from "../context/AppContext";

interface HistoryItem {
  task: string;
  mode: string;
  filename: string;
  count: number;
  time: number;
}

function timeAgo(ts: number): string {
  const sec = Math.floor((Date.now() - ts) / 1000);
  if (sec < 60) return `${sec}秒前`;
  if (sec < 3600) return `${Math.floor(sec / 60)}分钟前`;
  if (sec < 86400) return `${Math.floor(sec / 3600)}小时前`;
  return `${Math.floor(sec / 86400)}天前`;
}

export function DashboardView() {
  const { sessionStats } = useAppContext();
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const avgTime =
    sessionStats.runs > 0
      ? Math.round(sessionStats.totalTime / sessionStats.runs)
      : 0;

  useEffect(() => {
    const load = () => {
      try {
        const raw = localStorage.getItem("detection_history");
        setHistory(raw ? JSON.parse(raw).slice(0, 7) : []);
      } catch {
        setHistory([]);
      }
    };
    load();
    const interval = setInterval(load, 5000);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="flex-1 overflow-y-auto p-6 lg:p-10 space-y-8 scrollbar-hide">
      {/* Welcome */}
      <div className="panel rounded-lg p-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <motion.h1
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              className="text-2xl font-bold text-ink mb-1"
            >
              遥感图像智能分割系统
            </motion.h1>
            <motion.p
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.1 }}
              className="text-sm text-neutral-500"
            >
              基于 YOLOv11-seg · 双模型部署 · 实时实例分割
            </motion.p>
          </div>
          <div className="flex gap-6">
            <div className="text-left">
              <div className="text-xl font-bold text-ink">
                {sessionStats.images + sessionStats.videos}
              </div>
              <div className="text-xs text-neutral-500">本次会话处理</div>
            </div>
            <div className="text-left">
              <div className="text-xl font-bold text-ink">
                {sessionStats.detections}
              </div>
              <div className="text-xs text-neutral-500">检测实例</div>
            </div>
            <div className="text-left">
              <div className="text-xl font-bold text-ink">
                {history.length}
              </div>
              <div className="text-xs text-neutral-500">历史记录</div>
            </div>
          </div>
        </div>
      </div>

      {/* Stats grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="处理图片"
          value={String(sessionStats.images)}
          icon={<ImageIcon />}
          color="text-accent"
          delay={0.1}
        />
        <StatCard
          title="处理视频"
          value={String(sessionStats.videos)}
          icon={<Video />}
          color="text-accent-4"
          delay={0.2}
        />
        <StatCard
          title="检测实例"
          value={String(sessionStats.detections)}
          icon={<Activity />}
          color="text-accent-2"
          delay={0.3}
        />
        <StatCard
          title="平均耗时"
          value={avgTime + "ms"}
          icon={<Clock />}
          color="text-accent-2"
          delay={0.4}
        />
      </div>

      {/* Quick actions */}
      <div>
        <h2 className="text-lg font-semibold text-ink mb-4">快捷检测</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <QuickAction
            to="/detect-image"
            icon={<ImageIcon />}
            title="图像检测"
            desc="单张遥感图像实例分割"
          />
          <QuickAction
            to="/detect-batch"
            icon={<Copy />}
            title="批量检测"
            desc="多张图片一键批量处理"
          />
          <QuickAction
            to="/detect-video"
            icon={<Video />}
            title="视频检测"
            desc="视频逐帧检测与播放"
          />
        </div>
      </div>

      {/* Recent records */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-ink">最近记录</h2>
          <Link
            to="/history"
            className="text-sm text-accent hover:text-accent/80 flex items-center gap-1"
          >
            查看全部 <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
        {history.length === 0 ? (
          <div className="panel rounded-lg p-8 text-left">
            <div className="text-sm text-neutral-400">暂无检测记录</div>
            <div className="text-xs text-neutral-400 mt-1">
              完成首次检测后在此查看
            </div>
          </div>
        ) : (
          <div className="space-y-2">
            {history.map((item, i) => (
              <div
                key={i}
                className="flex items-center justify-between p-3 rounded-lg bg-paper/50 border border-2 border-ink hover:bg-paper transition-colors"
              >
                <div className="flex items-center gap-3">
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 ${item.task === "construction" ? "bg-accent/20 text-accent" : "bg-accent-4/20 text-accent-4"}`}
                  >
                    {item.task === "construction" ? "施工" : "灾害"}
                  </span>
                  <span
                    className="text-sm text-ink truncate max-w-[300px]"
                    title={item.filename}
                  >
                    {item.filename}
                  </span>
                </div>
                <div className="flex items-center gap-4">
                  <span className="text-xs text-neutral-500">
                    {item.count ?? 0} 个实例
                  </span>
                  <span className="text-xs text-neutral-400">
                    {timeAgo(item.time)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function StatCard({
  title,
  value,
  icon,
  color,
  delay,
}: {
  title: string;
  value: string;
  icon: React.ReactNode;
  color: string;
  delay: number;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay }}
      className="p-5 rounded-lg panel relative overflow-hidden group hover:border-2 border-ink transition-colors"
    >
      <div className="absolute top-0 right-0 w-24 h-24 bg-gradient-to-br from-transparent to-gray-100 rounded-lg -mr-4 -mt-4 transition-transform group-hover:scale-110" />
      <div className="flex items-start justify-between relative z-10">
        <div>
          <p className="text-sm text-neutral-500 mb-1">{title}</p>
          <h3 className="text-2xl font-bold text-ink">{value}</h3>
        </div>
        <div className={`p-3 rounded-lg bg-neutral-100 ${color}`}>{icon}</div>
      </div>
    </motion.div>
  );
}

function QuickAction({
  to,
  icon,
  title,
  desc,
}: {
  to: string;
  icon: React.ReactNode;
  title: string;
  desc: string;
}) {
  return (
    <Link
      to={to}
      className="flex items-center gap-4 p-4 rounded-lg border border-2 border-ink panel transition-all duration-300 hover:border-2 border-ink flex-1"
    >
      <div className="p-3 bg-neutral-100 rounded-lg text-ink">{icon}</div>
      <div>
        <h4 className="font-semibold text-ink mb-0.5">{title}</h4>
        <p className="text-xs text-neutral-500">{desc}</p>
      </div>
    </Link>
  );
}
