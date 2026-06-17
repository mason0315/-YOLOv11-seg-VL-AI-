import React, { useState, useEffect } from 'react';

/* ── 任务配置 ── */
const TASKS = [
  {
    key: 'construction',
    title: '施工区域检测',
    subtitle: 'Construction Area Detection',
    desc: '高精度实例分割，自动识别遥感影像中的建筑物、道路和施工场地边界',
    tags: ['实例分割', '变化检测', '合规监测'],
    icon: (
      <svg viewBox="0 0 64 64" fill="none" width="48" height="48">
        <rect x="14" y="24" width="36" height="36" rx="3" stroke="currentColor" strokeWidth="1.5" />
        <rect x="18" y="28" width="6" height="6" rx="1" fill="currentColor" opacity=".5" />
        <rect x="28" y="28" width="8" height="6" rx="1" fill="currentColor" opacity=".5" />
        <rect x="40" y="28" width="6" height="6" rx="1" fill="currentColor" opacity=".5" />
        <rect x="18" y="38" width="6" height="6" rx="1" fill="currentColor" opacity=".5" />
        <rect x="28" y="38" width="8" height="6" rx="1" fill="currentColor" opacity=".5" />
        <rect x="40" y="38" width="6" height="6" rx="1" fill="currentColor" opacity=".5" />
        <rect x="18" y="48" width="6" height="6" rx="1" fill="currentColor" opacity=".5" />
        <rect x="28" y="48" width="8" height="6" rx="1" fill="currentColor" opacity=".5" />
        <rect x="40" y="48" width="6" height="6" rx="1" fill="currentColor" opacity=".5" />
        <path d="M50 12v18" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
        <line x1="44" y1="16" x2="56" y2="16" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
      </svg>
    ),
    accent: 'var(--primary)',
  },
  {
    key: 'disaster',
    title: '自然灾害检测',
    subtitle: 'Natural Disaster Assessment',
    desc: '深度学习多灾种识别：滑坡、洪水、积雪、林火、焚毁地和泥石流',
    tags: ['滑坡识别', '洪水监测', '火灾评估', '灾后分析'],
    icon: (
      <svg viewBox="0 0 64 64" fill="none" width="48" height="48">
        <path d="M4 52l12-18 6 8 10-16 14 22 5-10 9 14H4z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
        <path d="M10 36l4-6 2 3 3-5 5 7" stroke="currentColor" strokeWidth="1.1" strokeLinejoin="round" opacity=".5" />
        <path d="M8 54c6-2 10-2 16 0 6-2 10-2 16 0 6-2 10-2 16 0" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" opacity=".45" />
        <circle cx="18" cy="32" r="2.8" fill="currentColor" opacity=".65" />
        <circle cx="38" cy="28" r="2.8" fill="currentColor" opacity=".65" />
      </svg>
    ),
    accent: 'var(--cyan)',
  },
];

/* ── 数据统计 ── */
const STATS = [
  { val: '85%+', lbl: '检测精度 mAP' },
  { val: '6', lbl: '灾害类别覆盖' },
  { val: '< 50ms', lbl: '单图推理延迟' },
  { val: '2', lbl: '模型版本可选' },
];

/* ── 核心能力 ── */
const FEATURES = [
  {
    title: '高精度实例分割', desc: 'YOLOv11-seg 模型，mAP 超 85%，像素级分割精度，支持施工区域和六类自然灾害的自动识别与标注。',
  },
  {
    title: '多模态数据支持', desc: '单张图像 (.jpg/.png/.tif)、批量处理、视频流 — 全方位覆盖遥感数据输入场景，自动适配不同分辨率。',
  },
  {
    title: 'AI 智能分析', desc: '多 Agent 协作框架，自动评估检测质量，交叉验证识别结果，生成可信度报告与专业改进建议。',
  },
  {
    title: '丰富导出格式', desc: 'COCO JSON / YOLO txt / Shapefile / GeoJSON 多种标注格式，无缝对接 ArcGIS、QGIS 等专业平台。',
  },
];

/* ── 工作流程步骤 ── */
const WORKFLOW = [
  { step: '01', title: '选择任务', desc: '根据应用场景选择施工区域检测或自然灾害评估模式' },
  { step: '02', title: '上传数据', desc: '拖拽或点击上传单张/批量遥感影像，支持视频流实时分析' },
  { step: '03', title: '参数调节', desc: '灵活调整置信度阈值与 IoU 参数，平衡精度与召回率' },
  { step: '04', title: '一键检测', desc: 'GPU 加速推理，单图 < 50ms，结果实时渲染至标注图层' },
  { step: '05', title: '导出分析', desc: '一键导出检测报告与标注数据，AI 辅助生成分析建议' },
];

/* ── 应用场景 ── */
const SCENARIOS = [
  { title: '城市规划', desc: '施工区域变化监测，辅助城市管理部门及时发现违建与土地用途变更', tag: '政府' },
  { title: '灾害应急', desc: '灾后快速评估受灾范围与程度，为应急救援决策提供实时数据支撑', tag: '应急' },
  { title: '环境保护', desc: '林火焚毁地识别、洪水淹没范围分析，支持生态恢复监测与评估', tag: '环保' },
  { title: '基础设施', desc: '道路、桥梁等基础设施周边地质灾害风险排查，预防性维护决策支持', tag: '工程' },
  { title: '农业监测', desc: '耕地变化检测、农作物受灾评估，服务精准农业与粮食安全保障', tag: '农业' },
  { title: '科研教学', desc: '为遥感与计算机视觉研究提供高质量标注数据与基准测试平台', tag: '教育' },
];

export default function LandingPage({ onSelectTask }) {
  const [visible, setVisible] = useState(false);
  const [hovered, setHovered] = useState(null);

  useEffect(() => {
    requestAnimationFrame(() => setVisible(true));
  }, []);

  const handleEnter = (taskKey) => onSelectTask(taskKey);

  return (
    <div className={`landing ${visible ? 'landing--visible' : ''}`}>
      {/* 背景图层 */}
      <div className="landing-bg" />

      {/* 可滚动内容 */}
      <div className="landing-scroll">
        <div className="landing-content">

          {/* ========== SECTION 1: Hero ========== */}
          <section className="landing-section landing-hero-section">
            <div className="landing-brand">
              <div className="landing-logo">
                <svg viewBox="0 0 48 48" fill="none" width="44" height="44">
                  <ellipse cx="24" cy="24" rx="22" ry="8" stroke="currentColor" strokeWidth="1" opacity=".3" />
                  <ellipse cx="24" cy="24" rx="8" ry="22" stroke="currentColor" strokeWidth="1" opacity=".3" />
                  <ellipse cx="24" cy="24" rx="16" ry="5.5" stroke="currentColor" strokeWidth=".7" opacity=".4" strokeDasharray="3 3" />
                  <path d="M24 4v6M24 38v6M4 24h6M38 24h6" stroke="currentColor" strokeWidth="1.3" opacity=".4" strokeLinecap="round" />
                  <rect x="17" y="17" width="14" height="14" rx="3" fill="currentColor" opacity=".7" />
                  <circle cx="24" cy="24" r="3.5" fill="#fff" opacity=".9" />
                </svg>
              </div>
              <h1 className="landing-title">遥感图像智能分割</h1>
              <p className="landing-subtitle">
                Remote Sensing Instance Segmentation · YOLOv11-seg Powered
              </p>
            </div>

            {/* 任务选择卡片 */}
            <div className="landing-cards">
              {TASKS.map((task, i) => (
                <button
                  key={task.key}
                  className={`landing-card ${hovered === task.key ? 'landing-card--hover' : ''}`}
                  style={{ '--card-accent': task.accent, animationDelay: `${0.25 + i * 0.12}s` }}
                  onClick={() => handleEnter(task.key)}
                  onMouseEnter={() => setHovered(task.key)}
                  onMouseLeave={() => setHovered(null)}
                >
                  <div className="landing-card-glow" />
                  <div className="landing-card-icon">{task.icon}</div>
                  <div className="landing-card-header">
                    <h2 className="landing-card-title">{task.title}</h2>
                    <span className="landing-card-subtitle">{task.subtitle}</span>
                  </div>
                  <p className="landing-card-desc">{task.desc}</p>
                  <div className="landing-card-tags">
                    {task.tags.map((tag, j) => (
                      <span key={j} className="landing-card-tag">{tag}</span>
                    ))}
                  </div>
                  <div className="landing-card-cta">
                    <span>进入工作台</span>
                    <svg viewBox="0 0 16 16" fill="none" width="14" height="14">
                      <path d="M6 4l4 4-4 4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </div>
                </button>
              ))}
            </div>

            {/* 统计条 */}
            <div className="landing-stats">
              {STATS.map((s, i) => (
                <div key={i} className="landing-stat-item">
                  <span className="landing-stat-val">{s.val}</span>
                  <span className="landing-stat-lbl">{s.lbl}</span>
                </div>
              ))}
            </div>
          </section>

          {/* ========== SECTION 2: 核心能力 ========== */}
          <section className="landing-section">
            <div className="landing-section-label">核心能力</div>
            <h2 className="landing-section-heading">专业遥感智能分析平台</h2>
            <div className="landing-features">
              {FEATURES.map((f, i) => (
                <div key={i} className="landing-feature">
                  <div className="landing-feature-num">{String(i+1).padStart(2,'0')}</div>
                  <div className="landing-feature-body">
                    <h3 className="landing-feature-title">{f.title}</h3>
                    <p className="landing-feature-desc">{f.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* ========== SECTION 3: 工作流程 ========== */}
          <section className="landing-section">
            <div className="landing-section-label">工作流程</div>
            <h2 className="landing-section-heading">五步完成遥感检测</h2>
            <div className="landing-workflow">
              {WORKFLOW.map((w, i) => (
                <div key={i} className="landing-workflow-item">
                  <div className="landing-workflow-step">{w.step}</div>
                  <div className="landing-workflow-body">
                    <h4 className="landing-workflow-title">{w.title}</h4>
                    <p className="landing-workflow-desc">{w.desc}</p>
                  </div>
                  {i < WORKFLOW.length - 1 && <div className="landing-workflow-line" />}
                </div>
              ))}
            </div>
          </section>

          {/* ========== SECTION 4: 应用场景 ========== */}
          <section className="landing-section">
            <div className="landing-section-label">应用场景</div>
            <h2 className="landing-section-heading">覆盖多行业需求</h2>
            <div className="landing-scenarios">
              {SCENARIOS.map((s, i) => (
                <div key={i} className="landing-scenario">
                  <span className="landing-scenario-tag">{s.tag}</span>
                  <h4 className="landing-scenario-title">{s.title}</h4>
                  <p className="landing-scenario-desc">{s.desc}</p>
                </div>
              ))}
            </div>
          </section>

          {/* ========== SECTION 5: CTA ========== */}
          <section className="landing-section landing-cta-section">
            <h2 className="landing-cta-heading">准备好开始了吗？</h2>
            <p className="landing-cta-sub">选择上方任务卡片，即刻体验智能遥感分割</p>
            <div className="landing-cta-row">
              {TASKS.map((task) => (
                <button
                  key={task.key}
                  className="landing-cta-btn"
                  style={{ '--card-accent': task.accent }}
                  onClick={() => handleEnter(task.key)}
                >
                  {task.title} →
                </button>
              ))}
            </div>
          </section>

          {/* ========== Footer ========== */}
          <div className="landing-footer">
            <span>YOLOv11m-seg · YOLOv11l-seg</span>
            <span className="landing-footer-sep">|</span>
            <span>RTX 4060 GPU Accelerated</span>
            <span className="landing-footer-sep">|</span>
            <span>高精度 · 低延迟 · 实时推理</span>
          </div>

        </div>
      </div>
    </div>
  );
}
