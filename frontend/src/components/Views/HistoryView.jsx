import React, { useState, useEffect, useCallback } from 'react';

export default function HistoryView() {
  const [history, setHistory] = useState([]);
  const [selected, setSelected] = useState(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem('detection_history');
      setHistory(raw ? JSON.parse(raw) : []);
    } catch { setHistory([]); }
  }, []);

  const clearHistory = useCallback(() => {
    localStorage.removeItem('detection_history');
    setHistory([]);
  }, []);

  const formatTime = (ts) => {
    const d = new Date(ts);
    return d.toLocaleString('zh-CN', { hour12: false });
  };

  const taskLabel = (t) => t === 'construction' ? '施工区域' : '自然灾害';
  const modeLabel = (m) => ({ image: '单图', batch: '批量', video: '视频' }[m] || m);

  if (history.length === 0) {
    return (
      <div className="panel" style={{ marginTop: 12 }}>
        <div className="empty-box">
          <div className="empty-icon">
            <svg viewBox="0 0 48 48" fill="none" width="44" height="44">
              <circle cx="24" cy="24" r="20" stroke="currentColor" strokeWidth="1.2" opacity=".3" />
              <path d="M24 12v12l7 4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" opacity=".5" />
              <path d="M8 8l4 4M40 8l-4 4" stroke="currentColor" strokeWidth="1" strokeLinecap="round" opacity=".25" />
            </svg>
          </div>
          <span className="empty-text">暂无检测历史</span>
          <span className="empty-hint">完成检测后将自动记录</span>
        </div>
      </div>
    );
  }

  return (
    <div style={{ marginTop: 12 }}>
      <div className="panel" style={{ marginBottom: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '14px 18px' }}>
          <span className="panel-title" style={{ padding: 0 }}>检测历史</span>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <span style={{ fontFamily: 'var(--font-mono)', fontSize: 10, color: '#4a6282' }}>{history.length} 条记录</span>
            <button className="btn-export" onClick={clearHistory} style={{ color: 'var(--red)', borderColor: 'rgba(239,68,68,.2)' }}>
              <svg width="11" height="11" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3"><circle cx="8" cy="8" r="6.5"/><path d="M5.5 5.5l5 5M10.5 5.5l-5 5" strokeLinecap="round"/></svg>
              清空
            </button>
          </div>
        </div>
      </div>

      <div className="history-grid">
        {history.map((h, i) => (
          <div
            key={i}
            className="panel history-card"
            style={{ animation: `fadeUp .4s ease-out ${i * .04}s both`, opacity: 0 }}
          >
            <div className="hist-card-top">
              <span className={`hist-badge ${h.task === 'construction' ? 'con' : 'dis'}`}>{taskLabel(h.task)}</span>
              <span className="hist-mode">{modeLabel(h.mode)}</span>
            </div>
            <div className="hist-card-file" title={h.filename}>{h.filename?.slice(0, 28)}{(h.filename?.length > 28) ? '...' : ''}</div>
            <div className="hist-card-footer">
              <span className="hist-card-count">{h.count || 0} <span style={{ fontSize: 9, fontWeight: 400 }}>个实例</span></span>
              <span className="hist-card-time">{formatTime(h.time)}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
