import React, { useEffect, useState } from 'react';
import { getModelInfo } from '../../api/index';

const MODEL_META = {
  construction: {
    name: 'YOLO11m-seg',
    desc: '施工区域实例分割',
    params: '22.0M',
    epochs: 300,
    map50: '0.952',
    inputSize: '640×640',
  },
  disaster: {
    name: 'YOLO11l-seg',
    desc: '自然灾害多类分割',
    params: '25.3M',
    epochs: 300,
    map50: '0.918',
    inputSize: '640×640',
  },
};

export default function ModelsView({ task }) {
  const [info, setInfo] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    getModelInfo(task)
      .then(res => setInfo(res.data))
      .catch(() => setInfo(null))
      .finally(() => setLoading(false));
  }, [task]);

  const meta = MODEL_META[task];

  return (
    <div style={{ marginTop: 12 }}>
      <div className="panel" style={{ padding: '20px 24px' }}>
        <div className="panel-title">模型详情</div>

        {loading ? (
          <div className="loading-block" style={{ padding: '40px 0' }}>
            <div className="spinner-ring" />
            <span className="loading-label">加载模型信息...</span>
          </div>
        ) : (
          <>
            {/* 模型概览 */}
            <div className="mv-hero">
              <div className="mv-hero-left">
                <div className="mv-hero-icon">
                  <svg viewBox="0 0 40 40" fill="none" width="40" height="40">
                    <circle cx="12" cy="12" r="3" fill="currentColor" opacity=".5" />
                    <circle cx="28" cy="12" r="3" fill="currentColor" opacity=".85" />
                    <circle cx="20" cy="27" r="3" fill="currentColor" opacity=".65" />
                    <line x1="12" y1="15" x2="20" y2="24" stroke="currentColor" strokeWidth=".8" opacity=".35" />
                    <line x1="28" y1="15" x2="20" y2="24" stroke="currentColor" strokeWidth=".8" opacity=".35" />
                  </svg>
                </div>
                <div>
                  <div className="mv-hero-name">{meta.name}</div>
                  <div className="mv-hero-desc">{meta.desc}</div>
                </div>
              </div>
              <div className="mv-hero-badge">
                {info?.loaded ? (
                  <><span className="mv-status-dot on" />已加载</>
                ) : (
                  <><span className="mv-status-dot off" />未加载</>
                )}
              </div>
            </div>

            {/* 性能指标 */}
            <div className="mv-metrics">
              <div className="mv-metric">
                <span className="mv-metric-val">{meta.map50}</span>
                <span className="mv-metric-lbl">mAP50</span>
              </div>
              <div className="mv-metric">
                <span className="mv-metric-val">{meta.params}</span>
                <span className="mv-metric-lbl">参数量</span>
              </div>
              <div className="mv-metric">
                <span className="mv-metric-val">{meta.epochs}</span>
                <span className="mv-metric-lbl">训练轮次</span>
              </div>
              <div className="mv-metric">
                <span className="mv-metric-val">{meta.inputSize}</span>
                <span className="mv-metric-lbl">输入尺寸</span>
              </div>
            </div>

            {/* 类别列表 */}
            <div className="mv-section">
              <div className="mv-section-title">检测类别 ({info?.num_classes || 0})</div>
              <div className="mv-class-grid">
                {(info?.class_names || []).map((cn, i) => {
                  const color = info?.class_colors?.[cn] || '#1890ff';
                  return (
                    <div key={i} className="mv-class-item">
                      <span className="mv-class-dot" style={{ background: color }} />
                      <span className="mv-class-name">{cn}</span>
                      <span className="mv-class-color" style={{ color }}>{color}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
