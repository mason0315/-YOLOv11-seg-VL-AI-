import { motion, AnimatePresence } from "motion/react";
import { useAppContext } from "../../context/AppContext";
import {
  Activity,
  Clock,
  Layers,
  Image as ImageIcon,
  Video,
} from "lucide-react";

export function RightFloatingPanel() {
  const { rightPanelOpen, sessionStats } = useAppContext();
  const avgTime =
    sessionStats.runs > 0
      ? Math.round(sessionStats.totalTime / sessionStats.runs)
      : 0;

  return (
    <AnimatePresence>
      {rightPanelOpen && (
        <motion.aside
          initial={{ width: 0, opacity: 0 }}
          animate={{ width: 280, opacity: 1 }}
          exit={{ width: 0, opacity: 0 }}
          transition={{ type: "spring", stiffness: 300, damping: 30 }}
          className="bg-white rounded-lg border-l-2 border-ink overflow-y-auto shrink-0"
        >
          <div className="w-[280px] p-5 space-y-8">
            {/* Stats */}
            <section>
              <h3 className="text-xs font-semibold text-neutral-400 uppercase tracking-wider mb-4">
                会话统计
              </h3>
              <div className="grid grid-cols-2 gap-3">
                <StatCard
                  icon={<ImageIcon />}
                  label="处理图片"
                  value={String(sessionStats.images)}
                />
                <StatCard
                  icon={<Video />}
                  label="处理视频"
                  value={String(sessionStats.videos)}
                />
                <StatCard
                  icon={<Activity />}
                  label="检测实例"
                  value={String(sessionStats.detections)}
                />
                <StatCard
                  icon={<Clock />}
                  label="平均耗时"
                  value={avgTime + "ms"}
                  color="text-accent-2"
                />
              </div>
            </section>

            {/* Presets */}
            <section>
              <h3 className="text-xs font-semibold text-neutral-400 uppercase tracking-wider mb-4">
                快捷预设
              </h3>
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-neutral-500">置信度阈值</span>
                  <div className="flex gap-1">
                    <PresetButton>0.3</PresetButton>
                    <PresetButton active>0.5</PresetButton>
                    <PresetButton>0.7</PresetButton>
                  </div>
                </div>
                <div className="flex items-center justify-between mt-2">
                  <span className="text-sm text-neutral-500">IoU 阈值</span>
                  <div className="flex gap-1">
                    <PresetButton>0.4</PresetButton>
                    <PresetButton active>0.45</PresetButton>
                    <PresetButton>0.6</PresetButton>
                  </div>
                </div>
              </div>
            </section>

            {/* Shortcuts */}
            <section>
              <h3 className="text-xs font-semibold text-neutral-400 uppercase tracking-wider mb-4">
                快捷键
              </h3>
              <ul className="space-y-2">
                <ShortcutItem keys={["Space"]} label="播放/暂停" />
                <ShortcutItem keys={["Enter"]} label="执行检测" />
                <ShortcutItem keys={["Esc"]} label="取消操作" />
                <ShortcutItem keys={["Ctrl", "Z"]} label="撤销标记" />
              </ul>
            </section>
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}

function StatCard({
  icon,
  label,
  value,
  color = "text-accent",
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  color?: string;
}) {
  return (
    <div className="p-3 bg-paper rounded-lg border border-2 border-ink">
      <div className={`w-6 h-6 mb-2 ${color}`}>{icon}</div>
      <div className="text-lg font-semibold text-ink">{value}</div>
      <div className="text-xs text-neutral-400">{label}</div>
    </div>
  );
}

function PresetButton({
  children,
  active,
}: {
  children: React.ReactNode;
  active?: boolean;
}) {
  return (
    <button
      className={`px-2 py-1 text-xs rounded-lg transition-colors ${
        active
          ? "bg-accent text-ink"
          : "bg-paper text-neutral-400 hover:bg-neutral-100 hover:text-neutral-500"
      }`}
    >
      {children}
    </button>
  );
}

function ShortcutItem({ keys, label }: { keys: string[]; label: string }) {
  return (
    <li className="flex items-center justify-between text-sm">
      <span className="text-neutral-500">{label}</span>
      <div className="flex gap-1">
        {keys.map((k, i) => (
          <kbd
            key={i}
            className="px-1.5 py-0.5 bg-neutral-100 border border-2 border-ink rounded text-xs text-neutral-500 font-mono"
          >
            {k}
          </kbd>
        ))}
      </div>
    </li>
  );
}
