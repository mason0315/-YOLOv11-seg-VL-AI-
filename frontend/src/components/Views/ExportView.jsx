import React, { useState, useEffect, useCallback } from 'react';

export default function ExportView() {
  const [history, setHistory] = useState([]);
  const [msg, setMsg] = useState(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem('detection_history');
      setHistory(raw ? JSON.parse(raw) : []);
    } catch { setHistory([]); }
  }, []);

  const exportJSON = useCallback(() => {
    const blob = new Blob([JSON.stringify(history, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = `detection_history_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setMsg('JSON 导出成功');
    setTimeout(() => setMsg(null), 2000);
  }, [history]);

  const exportCSV = useCallback(() => {
    const header = '时间,任务,模式,文件名,检测数\n';
    const rows = history.map(h => {
      const time = new Date(h.time).toLocaleString('zh-CN', { hour12: false });
      const task = h.task === 'construction' ? '施工区域' : '自然灾害';
      const mode = { image: '单图', batch: '批量', video: '视频' }[h.mode] || h.mode;
      return `${time},${task},${mode},"${h.filename || ''}",${h.count || 0}`;
    }).join('\n');
    const blob = new Blob(['﻿' + header + rows], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = `detection_history_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    setMsg('CSV 导出成功');
    setTimeout(() => setMsg(null), 2000);
  }, [history]);

  const clearAll = useCallback(() => {
    localStorage.removeItem('detection_history');
    setHistory([]);
    setMsg('已清空');
    setTimeout(() => setMsg(null), 2000);
  }, []);

  return (
    <div style={{ marginTop: 12 }}>
      <div className="panel" style={{ padding: '24px 28px' }}>
        <div className="panel-title">数据导出</div>

        <div className="export-cards" style={{ marginTop: 14, display: 'flex', gap: 12, flexWrap: 'wrap' }}>
          <div className="export-card">
            <div className="export-card-icon">
              <svg viewBox="0 0 24 24" fill="none" width="28" height="28"><path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z" stroke="currentColor" strokeWidth="1.5"/><polyline points="14 2 14 8 20 8" stroke="currentColor" strokeWidth="1.5"/><line x1="16" y1="13" x2="8" y2="13" stroke="currentColor" strokeWidth="1.3"/><line x1="16" y1="17" x2="8" y2="17" stroke="currentColor" strokeWidth="1.3"/></svg>
            </div>
            <div className="export-card-body">
              <div className="export-card-title">JSON 格式</div>
              <div className="export-card-desc">完整检测数据，含坐标和置信度</div>
              <div className="export-card-count">{history.length} 条记录</div>
            </div>
            <button className="btn-detect" style={{ padding: '8px 20px', fontSize: 11 }} onClick={exportJSON}>
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
              导出 JSON
            </button>
          </div>

          <div className="export-card">
            <div className="export-card-icon">
              <svg viewBox="0 0 24 24" fill="none" width="28" height="28"><rect x="3" y="3" width="18" height="18" rx="2" stroke="currentColor" strokeWidth="1.5"/><line x1="3" y1="9" x2="21" y2="9" stroke="currentColor" strokeWidth="1.3"/><line x1="9" y1="3" x2="9" y2="21" stroke="currentColor" strokeWidth="1.3"/></svg>
            </div>
            <div className="export-card-body">
              <div className="export-card-title">CSV 格式</div>
              <div className="export-card-desc">表格数据，可用 Excel 打开</div>
              <div className="export-card-count">{history.length} 条记录</div>
            </div>
            <button className="btn-detect" style={{ padding: '8px 20px', fontSize: 11, background: 'linear-gradient(135deg,#22c55e,#16a34a)' }} onClick={exportCSV}>
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
              导出 CSV
            </button>
          </div>
        </div>

        <div style={{ marginTop: 16, display: 'flex', alignItems: 'center', gap: 12 }}>
          <button className="btn-clear" onClick={clearAll}>清空全部历史</button>
          {msg && <span style={{ fontFamily: 'var(--font-mono)', fontSize: 10, color: 'var(--green)' }}>{msg}</span>}
        </div>
      </div>
    </div>
  );
}
