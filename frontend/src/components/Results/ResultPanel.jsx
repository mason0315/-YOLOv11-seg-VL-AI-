import React, { useState, useCallback } from 'react';
import AnnotatedImage from './AnnotatedImage';
import AnnotatedVideo from './AnnotatedVideo';
import DetectionTable from './DetectionTable';
import ClassChart from './ClassChart';
import ExportButton from './ExportButton';
import EmptyState from '../Common/EmptyState';
import { IconDetections, IconConfidence, IconClock } from '../Icons';

const CLASS_COLORS = {
  construction: { construction_area: '#FFD700' },
  disaster: {
    landslide: '#c4875d', flood: '#38bdf8', snow: '#e2e8f0',
    fire: '#f97316', burnt_land: '#787878', debris_flow: '#d49b5f',
  },
};

export default function ResultPanel({ results, mode, task, onNavigateToAI }) {
  const [hoveredIndex, setHoveredIndex] = useState(null);
  const onHoverDet = useCallback((i) => setHoveredIndex(i), []);
  const onClickDet = useCallback((i) => {
    // 滚动表格到对应行
    const row = document.querySelector(`.det-row[data-idx="${i}"]`);
    row?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    setHoveredIndex(i);
    setTimeout(() => setHoveredIndex(null), 2000);
  }, []);
  if (!results) {
    return (
      <div className="panel" style={{ marginTop: 12 }}>
        <EmptyState text="等待上传" hint="上传文件并点击「开始检测」查看结果" />
      </div>
    );
  }

  /* ── 批量 ── */
  if (mode === 'batch' && results.results) {
    const agg = results.aggregated_statistics || {};
    return (
      <div style={{ marginTop: 12 }}>
        <div className="stats-row">
          <div className="stat-badge a-d1 a-fade-up">
            <div className="stat-badge-val">{results.total_files}</div>
            <div className="stat-badge-lbl">处理文件数</div>
          </div>
          <div className="stat-badge a-d2 a-fade-up">
            <div className="stat-badge-val">{agg.total_detections || 0}</div>
            <div className="stat-badge-lbl">分割实例总数</div>
          </div>
          <div className="stat-badge a-d3 a-fade-up">
            <div className="stat-badge-val gold">{((agg.avg_confidence || 0) * 100).toFixed(1)}%</div>
            <div className="stat-badge-lbl">平均置信度</div>
          </div>
        </div>
        <div className="ai-cta-banner" onClick={onNavigateToAI}>
          <div className="ai-cta-glow" />
          <div className="ai-cta-left">
            <div className="ai-cta-icon">
              <svg viewBox="0 0 32 32" fill="none" width="28" height="28">
                <circle cx="16" cy="16" r="14" stroke="currentColor" strokeWidth="1.2" opacity=".5"/>
                <circle cx="16" cy="16" r="5" fill="currentColor" opacity=".8"/>
                <circle cx="16" cy="16" r="2" fill="#fff"/>
                <line x1="16" y1="2" x2="16" y2="7" stroke="currentColor" strokeWidth="1" strokeLinecap="round"/>
                <line x1="16" y1="25" x2="16" y2="30" stroke="currentColor" strokeWidth="1" strokeLinecap="round"/>
              </svg>
            </div>
            <div className="ai-cta-text">
              <span className="ai-cta-title">AI 智能分析</span>
              <span className="ai-cta-sub">标注合理性分析 · 风险识别 · 应对措施建议</span>
            </div>
          </div>
          <div className="ai-cta-arrow">
            <svg viewBox="0 0 16 16" fill="none" width="20" height="20"><polyline points="5 3 11 8 5 13" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/></svg>
          </div>
        </div>
        {results.results.map((r, i) => (
          <div key={i} className="panel" style={{ marginBottom: 8, animation: `fadeUp .4s ease-out ${i * .06}s both` }}>
            <div className="panel-title" style={{ color: r.success ? 'var(--primary)' : 'var(--red)' }}>
              ◉ {r.filename} {!r.success && '— 失败'}
            </div>
            {r.success && (
              <div style={{ padding: '12px 0 0' }}>
                <ExportButton results={r} annotatedImageBase64={r.annotated_image_base64} />
                <div className="result-grid">
                  <AnnotatedImage base64={r.annotated_image_base64} detections={r.detections} hoveredIndex={hoveredIndex} onHoverDet={onHoverDet} onClickDet={onClickDet} />
                  <div className="side-stack">
                    <DetectionTable detections={r.detections} onHighlight={onHoverDet} hoveredIndex={hoveredIndex} />
                    <ClassChart classDistribution={r.statistics?.class_distribution} colors={CLASS_COLORS[task] || {}} />
                  </div>
                </div>
              </div>
            )}
          </div>
        ))}
      </div>
    );
  }

  /* ── 视频 ── */
  if (mode === 'video' && results.video_info) {
    const s = results.summary || {}, vi = results.video_info;
    return (
      <div style={{ marginTop: 12 }}>
        <div className="stats-row">
          <div className="stat-badge a-d1 a-fade-up"><div className="stat-badge-val">{vi.total_frames}</div><div className="stat-badge-lbl">总帧数</div></div>
          <div className="stat-badge a-d2 a-fade-up"><div className="stat-badge-val">{s.frames_with_detections || 0}</div><div className="stat-badge-lbl">有检测帧</div></div>
          <div className="stat-badge a-d3 a-fade-up"><div className="stat-badge-val">{s.total_detection_instances || 0}</div><div className="stat-badge-lbl">分割实例</div></div>
          <div className="stat-badge a-d4 a-fade-up"><div className="stat-badge-val amber">{s.detection_rate || 0}%</div><div className="stat-badge-lbl">检测率</div></div>
        </div>
        <div className="ai-cta-banner" onClick={onNavigateToAI}>
          <div className="ai-cta-glow" />
          <div className="ai-cta-left">
            <div className="ai-cta-icon">
              <svg viewBox="0 0 32 32" fill="none" width="28" height="28">
                <circle cx="16" cy="16" r="14" stroke="currentColor" strokeWidth="1.2" opacity=".5"/>
                <circle cx="16" cy="16" r="5" fill="currentColor" opacity=".8"/>
                <circle cx="16" cy="16" r="2" fill="#fff"/>
              </svg>
            </div>
            <div className="ai-cta-text">
              <span className="ai-cta-title">AI 智能分析</span>
              <span className="ai-cta-sub">基于峰值帧 + 全视频检测汇总数据分析</span>
            </div>
          </div>
          <div className="ai-cta-arrow">
            <svg viewBox="0 0 16 16" fill="none" width="20" height="20"><polyline points="5 3 11 8 5 13" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/></svg>
          </div>
        </div>
        <div className="result-grid">
          <AnnotatedVideo previewFrames={results.preview_frames} previewFps={results.preview_fps} videoUrl={results.annotated_video_url} />
          <div className="side-stack">
            <ClassChart classDistribution={s.class_distribution} colors={CLASS_COLORS[task] || {}} />
            {s.peak_frame && (
              <div className="peak-card">
                <div className="peak-card-title">峰值帧</div>
                <div className="peak-card-meta">帧 #{s.peak_frame.frame_number} · {s.peak_frame.time_seconds}秒</div>
                <div className="peak-card-val">{s.peak_frame.detection_count} 个目标</div>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  /* ── 单图 ── */
  const dets = results.detections || [];
  // 计算总 mask 面积
  const totalMaskArea = dets.reduce((sum, d) => sum + (d.area_percent || 0), 0);
  return (
    <div style={{ marginTop: 12 }}>
      <div className="stats-row">
        <div className="stat-badge a-d1 a-fade-up">
          <div className="stat-badge-val">{results.count || 0}</div>
          <div className="stat-badge-lbl">分割实例数</div>
        </div>
        <div className="stat-badge a-d2 a-fade-up">
          <div className="stat-badge-val">{totalMaskArea.toFixed(1)}%</div>
          <div className="stat-badge-lbl">总 Mask 面积占比</div>
        </div>
        <div className="stat-badge a-d3 a-fade-up">
          <div className="stat-badge-val gold">{((results.statistics?.avg_confidence || 0) * 100).toFixed(1)}%</div>
          <div className="stat-badge-lbl">平均置信度</div>
        </div>
        <div className="stat-badge a-d4 a-fade-up">
          <div className="stat-badge-val">{results.inference_time_ms}ms</div>
          <div className="stat-badge-lbl">推理耗时</div>
        </div>
      </div>

      {/* AI 分析醒目入口 */}
      <div className="ai-cta-banner" onClick={onNavigateToAI}>
        <div className="ai-cta-glow" />
        <div className="ai-cta-left">
          <div className="ai-cta-icon">
            <svg viewBox="0 0 32 32" fill="none" width="28" height="28">
              <circle cx="16" cy="16" r="14" stroke="currentColor" strokeWidth="1.2" opacity=".5"/>
              <circle cx="16" cy="16" r="5" fill="currentColor" opacity=".8"/>
              <circle cx="16" cy="16" r="2" fill="#fff"/>
              <line x1="16" y1="2" x2="16" y2="7" stroke="currentColor" strokeWidth="1" strokeLinecap="round"/>
              <line x1="16" y1="25" x2="16" y2="30" stroke="currentColor" strokeWidth="1" strokeLinecap="round"/>
              <line x1="2" y1="16" x2="7" y2="16" stroke="currentColor" strokeWidth="1" strokeLinecap="round"/>
              <line x1="25" y1="16" x2="30" y2="16" stroke="currentColor" strokeWidth="1" strokeLinecap="round"/>
            </svg>
          </div>
          <div className="ai-cta-text">
            <span className="ai-cta-title">AI 智能分析</span>
            <span className="ai-cta-sub">标注合理性分析 · 风险识别 · 应对措施建议</span>
          </div>
        </div>
        <div className="ai-cta-arrow">
          <svg viewBox="0 0 16 16" fill="none" width="20" height="20"><polyline points="5 3 11 8 5 13" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/></svg>
        </div>
      </div>

      <ExportButton results={results} annotatedImageBase64={results.annotated_image_base64} />

      <div className="result-grid">
        <AnnotatedImage base64={results.annotated_image_base64} detections={dets} hoveredIndex={hoveredIndex} onHoverDet={onHoverDet} onClickDet={onClickDet} />
        <div className="side-stack">
          <DetectionTable detections={dets} onHighlight={onHoverDet} hoveredIndex={hoveredIndex} />
          <ClassChart classDistribution={results.statistics?.class_distribution} colors={CLASS_COLORS[task] || {}} />
        </div>
      </div>
    </div>
  );
}
