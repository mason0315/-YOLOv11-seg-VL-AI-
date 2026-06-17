import React, { useState, useEffect } from 'react';

export default function DashboardView({ sessionStats, onNavigate }) {
  const [history, setHistory] = useState([]);

  useEffect(() => {
    try {
      const raw = localStorage.getItem('detection_history');
      setHistory(raw ? JSON.parse(raw) : []);
    } catch { setHistory([]); }
  }, []);

  const totalDetections = history.reduce((s, h) => s + (h.count || 0), 0);
  const recent7 = history.slice(0, 7);

  const QuickCard = ({ icon, title, desc, onClick, accent }) => (
    <div className="dash-card panel" onClick={onClick} style={{ cursor: 'pointer' }}>
      <div className="dash-card-icon" style={{ color: accent || 'var(--primary)' }}>{icon}</div>
      <div className="dash-card-body">
        <div className="dash-card-title">{title}</div>
        <div className="dash-card-desc">{desc}</div>
      </div>
      <div className="dash-card-arrow">→</div>
    </div>
  );

  return (
    <div style={{ marginTop: 12 }}>
      {/* ── 欢迎 ── */}
      <div className="panel dash-hero" style={{ marginBottom: 12, padding: '24px 28px' }}>
        <div className="dash-hero-left">
          <div className="dash-hero-greeting">
            <span className="dash-hero-hi">遥感图像智能分割系统</span>
            <span className="dash-hero-sub">基于 YOLOv11-seg · 双模型部署 · 实时实例分割</span>
          </div>
          <div className="dash-hero-stats">
            <div className="dash-hero-stat">
              <span className="dash-hero-stat-val">{sessionStats.images + sessionStats.videos}</span>
              <span className="dash-hero-stat-lbl">本次会话处理</span>
            </div>
            <div className="dash-hero-stat">
              <span className="dash-hero-stat-val">{sessionStats.detections}</span>
              <span className="dash-hero-stat-lbl">检测实例</span>
            </div>
            <div className="dash-hero-stat">
              <span className="dash-hero-stat-val">{history.length}</span>
              <span className="dash-hero-stat-lbl">历史记录</span>
            </div>
          </div>
        </div>
        <div className="dash-hero-right">
          <svg viewBox="0 0 80 80" fill="none" width="80" height="80">
            <ellipse cx="40" cy="40" rx="36" ry="12" stroke="currentColor" strokeWidth="1" opacity=".2" />
            <ellipse cx="40" cy="40" rx="12" ry="36" stroke="currentColor" strokeWidth="1" opacity=".2" />
            <circle cx="40" cy="40" r="16" stroke="currentColor" strokeWidth="1" opacity=".4" />
            <circle cx="40" cy="40" r="6" fill="currentColor" opacity=".8" />
            <circle cx="40" cy="40" r="2" fill="#fff" />
          </svg>
        </div>
      </div>

      {/* ── 快捷入口 ── */}
      <div className="dash-section-title">快捷检测</div>
      <div className="dash-grid-3">
        <QuickCard
          icon={
            <svg viewBox="0 0 24 24" fill="none" width="24" height="24"><rect x="2" y="3" width="20" height="18" rx="2" stroke="currentColor" strokeWidth="1.5"/><circle cx="8" cy="9" r="2" fill="currentColor" opacity=".5"/><path d="M2 17l5-5 4 4 3-3 8 8" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" opacity=".5"/></svg>
          }
          title="图像检测"
          desc="单张遥感图像实例分割"
          accent="#f5c842"
          onClick={() => onNavigate('detect-image')}
        />
        <QuickCard
          icon={
            <svg viewBox="0 0 24 24" fill="none" width="24" height="24"><rect x="2" y="2" width="9" height="9" rx="1" stroke="currentColor" strokeWidth="1.4"/><rect x="13" y="2" width="9" height="9" rx="1" stroke="currentColor" strokeWidth="1.4" opacity=".5"/><rect x="2" y="13" width="9" height="9" rx="1" stroke="currentColor" strokeWidth="1.4" opacity=".3"/><rect x="13" y="13" width="9" height="9" rx="1" stroke="currentColor" strokeWidth="1.4" opacity=".7"/></svg>
          }
          title="批量检测"
          desc="多张图片一键批量处理"
          accent="#22d3ee"
          onClick={() => onNavigate('detect-batch')}
        />
        <QuickCard
          icon={
            <svg viewBox="0 0 24 24" fill="none" width="24" height="24"><rect x="2" y="5" width="15" height="14" rx="1.5" stroke="currentColor" strokeWidth="1.5"/><path d="M17 9.5l5-3.5v12l-5-3.5" stroke="currentColor" strokeWidth="1.2" fill="currentColor" opacity=".3"/></svg>
          }
          title="视频检测"
          desc="视频逐帧检测与播放"
          accent="#a78bfa"
          onClick={() => onNavigate('detect-video')}
        />
      </div>

      {/* ── 最近记录 ── */}
      <div className="dash-section-title" style={{ marginTop: 16 }}>最近记录</div>
      {recent7.length === 0 ? (
        <div className="panel empty-box" style={{ padding: '24px' }}>
          <span className="empty-text">暂无检测记录</span>
          <span className="empty-hint">完成首次检测后在此查看</span>
        </div>
      ) : (
        <div className="dash-recent-list">
          {recent7.map((h, i) => (
            <div key={i} className="dash-recent-item panel">
              <span className={`dash-recent-badge ${h.task === 'construction' ? 'con' : 'dis'}`}>
                {h.task === 'construction' ? '施工' : '灾害'}
              </span>
              <span className="dash-recent-file" title={h.filename}>{h.filename?.slice(0, 30)}{(h.filename?.length > 30) ? '...' : ''}</span>
              <span className="dash-recent-count">{h.count ?? 0} 个实例</span>
              <span className="dash-recent-time">{new Date(h.time).toLocaleString('zh-CN', { hour12: false })}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
