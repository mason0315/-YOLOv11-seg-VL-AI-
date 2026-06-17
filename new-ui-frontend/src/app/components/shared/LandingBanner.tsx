import { motion } from "motion/react";
import { HardHat, Tornado } from "lucide-react";
import { useAppContext, type TaskType } from "../../context/AppContext";

export function LandingBanner() {
  const { setTask } = useAppContext();

  const handleSelect = (task: TaskType) => {
    setTask(task);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5 }}
      className="relative z-10 max-w-4xl w-full mx-4"
    >
      <div className="text-left mb-12">
        <h1 className="text-4xl md:text-5xl font-bold mb-4 tracking-tight gradient-text">
          选择检测任务
        </h1>
        <p className="text-neutral-500 text-lg">
          MasterVision AI 智能视觉分析系统
        </p>
      </div>

      <div className="grid md:grid-cols-2 gap-6">
        <TaskCard
          title="施工区域监控"
          description="安全帽检测、违规作业识别、工程进度追踪与风险预警。"
          icon={<HardHat className="w-12 h-12 text-accent-2" />}
          gradient="from-emerald-400/10 to-teal-900/10"
          border="hover:border-emerald-400/50"
          onClick={() => handleSelect("construction")}
        />
        <TaskCard
          title="自然灾害分析"
          description="洪水评估、森林火灾监测、地质灾害识别与灾后救援分析。"
          icon={<Tornado className="w-12 h-12 text-rose-400" />}
          gradient="from-rose-400/10 to-orange-900/10"
          border="hover:border-rose-400/50"
          onClick={() => handleSelect("disaster")}
        />
      </div>
    </motion.div>
  );
}

function TaskCard({
  title,
  description,
  icon,
  gradient,
  border,
  onClick,
}: {
  title: string;
  description: string;
  icon: React.ReactNode;
  gradient: string;
  border: string;
  onClick: () => void;
}) {
  return (
    <motion.button
      whileHover={{ scale: 1.02 }}
      whileTap={{ scale: 0.98 }}
      onClick={onClick}
      className={`text-left p-8 border border-2 border-ink bg-gradient-to-br ${gradient} backdrop-blur-xl transition-all duration-500 ${border} group card-glow rounded-lg`}
    >
      {/* Accent border overlay on hover */}
      <div className="absolute inset-0 border-2 border-accent/0 group-hover:border-accent/20 transition-colors duration-500 pointer-events-none rounded-lg" />
      <div className="mb-6 p-4 bg-neutral-100 rounded-lg inline-block group-hover:scale-110 transition-transform duration-500 ">
        {icon}
      </div>
      <h3 className="text-2xl font-semibold mb-3 text-ink">{title}</h3>
      <p className="text-neutral-500 leading-relaxed">{description}</p>
    </motion.button>
  );
}
