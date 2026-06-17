import React, { useState, useEffect, useCallback } from 'react';
import { IconHistory, IconStats, IconChip, IconModel, IconChevronRight, IconGPU } from '../Icons';
import { healthCheck } from '../../api/index';

const CLASS_NAMES = {
  construction: ['construction_area'],
  disaster: ['landslide', 'flood', 'snow', 'fire', 'burnt_land', 'debris_flow'],
};
const CLASS_CN = {
  construction: '施工区域检测',
  disaster: '自然灾害检测',
};

const CONF_PRESETS = [0.3, 0.5, 0.7];
const SHORTCUTS = [
  ['Space', '播放/暂停'],
  ['← →', '切换检测框'],
  ['Alt', '放大镜'],
  ['Esc', '关闭弹窗'],
  ['滚轮', '缩放图片'],
  ['双击', '重置视图'],
];

/* ── localStorage 检测历史 ── */
function useHistory() {
  const [items, setItems] = useState([]);
  const refresh = useCallback(() => {
    try {
      const raw = localStorage.getItem('detection_history');
      setItems(raw ? JSON.parse(raw) : []);
    } catch { setItems([]); }
  }, []);
  useEffect(() => { refresh(); }, [refresh]);
  return { items, refresh };
}

function timeAgo(ts) {
  const sec = Math.floor((Date.now() - ts) / 1000);
  if (sec < 60) return `${sec}秒前`;
  if (sec < 3600) return `${Math.floor(sec / 60)}分钟前`;
  if (sec < 86400) return `${Math.floor(sec / 3600)}小时前`;
  return `${Math.floor(sec / 86400)}天前`;
}

export default function Sidebar({ open, onToggle, task, sessionStats, onSetConf, conf }) {
  const { items: history, refresh: refreshHistory } = useHistory();
  const [clock, setClock] = useState(new Date());
  const [collapsed, setCollapsed] = useState({});

  /* 后端健康检查 */
  const [backendStatus, setBackendStatus] = useState(null);
  const checkBackend = useCallback(async () => {
    const t0 = performance.now();
    try {
      const res = await healthCheck();
      const lat = Math.round(performance.now() - t0);
      setBackendStatus({ ok: true, latency: lat, gpu: res.data?.gpu_name, models: res.data?.models });
    } catch {
      setBackendStatus({ ok: false });
    }
  }, []);

  useEffect(() => { checkBackend(); const t = setInterval(checkBackend, 15000); return () => clearInterval(t); }, [checkBackend]);

  useEffect(() => {
    const t = setInterval(() => setClock(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  const toggleSection = (k) => setCollapsed(prev => ({ ...prev, [k]: !prev[k] }));

  const timeStr = clock.toLocaleTimeString('zh-CN', { hour12: false });
  const dateStr = clock.toLocaleDateString('zh-CN', { month: '2-digit', day: '2-digit', weekday: 'short' });

  const Section = ({ id, icon, title, children }) => {
    const folded = collapsed[id];
    return (
      <div className={`sb-section ${folded ? 'folded' : ''}`}>
        <div className="sb-section-title" onClick={() => toggleSection(id)} style={{ cursor: 'pointer' }}>
          {icon}
          <span>{title}</span>
          <span className="sb-fold-arrow">{folded ? '▸' : '▾'}</span>
        </div>
        {!folded && <div className="sb-section-body">{children}</div>}
      </div>
    );
  };

  return (
    <>
      {open && <div className="sidebar-overlay" onClick={onToggle} />}
      <aside className={`sidebar ${open ? 'open' : ''}`}>
        <button className="sidebar-toggle" onClick={onToggle} title={open ? '收起' : '展开'}>
          <IconChevronRight />
        </button>

        <div className="sidebar-inner">
          {/* ── 时钟 ── */}
          <div className="sb-clock">
            <div className="sb-clock-time">{timeStr}</div>
            <div className="sb-clock-date">{dateStr}</div>
          </div>

          {/* ── 后端状态 ── */}
          <Section id="backend" icon={<IconChip />} title="后端状态">
            {backendStatus?.ok ? (
              <>
                <div className="sb-sys-row">
                  <span className="sb-sys-label">状态</span>
                  <span className="sb-sys-val online">在线</span>
                  <span className="sb-sys-dot" />
                  <span className="sb-sys-val" style={{ fontFamily: 'var(--font-mono)', fontSize: 9, color: '#4a6282' }}>{backendStatus.latency}ms</span>
                </div>
                <div className="sb-sys-row">
                  <span className="sb-sys-label">GPU</span>
                  <span className="sb-sys-val">{backendStatus.gpu || 'N/A'}</span>
                </div>
                <div className="sb-sys-row">
                  <span className="sb-sys-label">模型</span>
                  <span className="sb-sys-val">
                    {backendStatus.models ? Object.keys(backendStatus.models).filter(k => backendStatus.models[k].loaded).join(' · ') : '—'}
                  </span>
                </div>
              </>
            ) : backendStatus === null ? (
              <div className="sb-empty">检测中...</div>
            ) : (
              <div className="sb-empty" style={{ color: 'var(--red)' }}>后端离线</div>
            )}
          </Section>

          {/* ── 当前模型 ── */}
          <Section id="model" icon={<IconModel />} title="当前模型">
            <div className="sb-model-badge">
              <span className="sb-model-name">{CLASS_CN[task] || task}</span>
              <span className="sb-model-classes">{CLASS_NAMES[task]?.length || 0} 类</span>
            </div>
            <div className="sb-class-list">
              {(CLASS_NAMES[task] || []).map((cn, i) => (
                <span key={i} className="sb-class-tag">{cn}</span>
              ))}
            </div>
          </Section>

          {/* ── 快速预设 ── */}
          <Section id="presets" icon={<IconStats />} title="置信度预设">
            <div className="sb-preset-row">
              {CONF_PRESETS.map(v => (
                <button
                  key={v}
                  className={`sb-preset-chip ${conf === v ? 'active' : ''}`}
                  onClick={() => onSetConf?.(v)}
                >
                  {v.toFixed(1)}
                </button>
              ))}
            </div>
          </Section>

          {/* ── 会话统计 ── */}
          <Section id="stats" icon={<IconStats />} title="会话统计">
            <div className="sb-stat-grid">
              <div className="sb-stat-item">
                <span className="sb-stat-val">{sessionStats.images || 0}</span>
                <span className="sb-stat-lbl">图片</span>
              </div>
              <div className="sb-stat-item">
                <span className="sb-stat-val">{sessionStats.videos || 0}</span>
                <span className="sb-stat-lbl">视频</span>
              </div>
              <div className="sb-stat-item">
                <span className="sb-stat-val">{sessionStats.detections || 0}</span>
                <span className="sb-stat-lbl">实例</span>
              </div>
              <div className="sb-stat-item">
                <span className="sb-stat-val">{sessionStats.avgTime || 0}ms</span>
                <span className="sb-stat-lbl">平均</span>
              </div>
            </div>
          </Section>

          {/* ── 快捷键 ── */}
          <Section id="shortcuts" icon={<IconGPU />} title="快捷键">
            <div className="sb-kbd-list">
              {SHORTCUTS.map(([key, desc]) => (
                <div key={key} className="sb-kbd-row">
                  <kbd className="sb-kbd">{key}</kbd>
                  <span>{desc}</span>
                </div>
              ))}
            </div>
          </Section>

          {/* ── 检测历史 ── */}
          <Section id="history" icon={<IconHistory />} title="检测历史">
            {history.length === 0 ? (
              <div className="sb-empty">暂无记录</div>
            ) : (
              <>
                <div className="sb-history-list">
                  {history.slice(0, 15).map((h, i) => (
                    <div key={i} className="sb-hist-item">
                      <span className={`sb-hist-task ${h.task === 'construction' ? 'con' : 'dis'}`}>
                        {h.task === 'construction' ? '施工' : '灾害'}
                      </span>
                      <span className="sb-hist-file" title={h.filename}>{h.filename?.slice(0, 16)}{(h.filename?.length > 16) ? '…' : ''}</span>
                      <span className="sb-hist-count">{h.count || 0}</span>
                      <span className="sb-hist-time">{timeAgo(h.time)}</span>
                    </div>
                  ))}
                </div>
                <button
                  className="sb-clear-btn"
                  onClick={() => { localStorage.removeItem('detection_history'); refreshHistory(); }}
                >
                  清空记录
                </button>
              </>
            )}
          </Section>
        </div>
      </aside>
    </>
  );
}
