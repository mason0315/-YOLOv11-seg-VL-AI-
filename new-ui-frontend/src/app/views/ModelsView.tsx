import { useState, useEffect } from "react";
import { Cpu } from "lucide-react";
import { motion } from "motion/react";
import { getModelInfo } from "../../lib/api";

interface ModelInfo {
  task: string;
  loaded: boolean;
  num_classes: number;
  class_names: string[];
  class_colors: Record<string, string>;
  load_time_seconds: number;
}

export function ModelsView() {
  const [models, setModels] = useState<Record<string, ModelInfo>>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchModels = async () => {
      setLoading(true);
      const results: Record<string, ModelInfo> = {};
      for (const t of ["construction", "disaster"]) {
        try {
          const res = await getModelInfo(t);
          results[t] = res.data;
        } catch {
          results[t] = {
            task: t,
            loaded: false,
            num_classes: 0,
            class_names: [],
            class_colors: {},
            load_time_seconds: 0,
          };
        }
      }
      setModels(results);
      setLoading(false);
    };
    fetchModels();
  }, []);

  const modelConfigs = [
    {
      key: "construction",
      name: "YOLO11m-seg",
      title: "施工区域检测",
      params: "22M",
      map: "0.95",
      color: "#30d158",
    },
    {
      key: "disaster",
      name: "YOLO11l-seg",
      title: "自然灾害检测",
      params: "25M",
      map: "0.92",
      color: "#0a84ff",
    },
  ];

  return (
    <div className="flex-1 overflow-y-auto p-6 lg:p-10 scrollbar-hide">
      <div className="max-w-4xl mx-auto space-y-8">
        <div>
          <h1 className="text-2xl font-bold text-ink mb-2">模型信息</h1>
          <p className="text-[rgba(255,255,255,0.4)]">
            当前部署的 YOLO11-seg 实例分割模型
          </p>
        </div>

        <div className="grid md:grid-cols-2 gap-6">
          {modelConfigs.map((cfg) => {
            const info = models[cfg.key];
            return (
              <motion.div
                key={cfg.key}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="card-glow rounded-lg p-6 space-y-6"
              >
                <div className="flex items-start justify-between">
                  <div>
                    <div className="flex items-center gap-2 mb-2">
                      <div
                        className="w-3 h-3 rounded-lg"
                        style={{
                          backgroundColor: info?.loaded ? cfg.color : "#ff453a",
                        }}
                      />
                      <span className="text-xs font-medium text-[rgba(255,255,255,0.5)]">
                        {info?.loaded ? "已加载" : "未加载"}
                      </span>
                    </div>
                    <h3 className="text-xl font-bold text-ink">
                      {cfg.title}
                    </h3>
                    <p className="text-sm text-[#0a84ff] mt-1">{cfg.name}</p>
                  </div>
                  <div className="p-3 rounded-lg bg-white/5 text-[rgba(255,255,255,0.5)]">
                    <Cpu className="w-6 h-6" />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div className="p-3 rounded-lg bg-white/5 border border-[rgba(255,255,255,0.05)]">
                    <div className="text-xs text-[rgba(255,255,255,0.4)] mb-1">
                      参数量
                    </div>
                    <div className="text-lg font-semibold text-ink">
                      {cfg.params}
                    </div>
                  </div>
                  <div className="p-3 rounded-lg bg-white/5 border border-[rgba(255,255,255,0.05)]">
                    <div className="text-xs text-[rgba(255,255,255,0.4)] mb-1">
                      类别数
                    </div>
                    <div className="text-lg font-semibold text-ink">
                      {info?.num_classes ?? "-"}
                    </div>
                  </div>
                  <div className="p-3 rounded-lg bg-white/5 border border-[rgba(255,255,255,0.05)]">
                    <div className="text-xs text-[rgba(255,255,255,0.4)] mb-1">
                      mAP50
                    </div>
                    <div className="text-lg font-semibold text-[#30d158]">
                      {cfg.map}
                    </div>
                  </div>
                </div>

                {info?.class_names && info.class_names.length > 0 && (
                  <div>
                    <h4 className="text-xs font-semibold text-[rgba(255,255,255,0.4)] uppercase tracking-wider mb-3">
                      检测类别
                    </h4>
                    <div className="flex flex-wrap gap-2">
                      {info.class_names.map((name) => (
                        <div
                          key={name}
                          className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white/5 border border-[rgba(255,255,255,0.05)] text-xs text-[rgba(255,255,255,0.7)]"
                        >
                          <div
                            className="w-2 h-2 rounded-lg"
                            style={{
                              backgroundColor:
                                info.class_colors?.[name] || "#0a84ff",
                            }}
                          />
                          {name}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </motion.div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
