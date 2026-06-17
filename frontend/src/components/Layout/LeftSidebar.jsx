import React, { useState, useEffect } from 'react';

/* ── 导航分组定义 ── */
export const NAV_GROUPS = [
  {
    label: '',
    items: [
      {
        key: 'dashboard',
        label: '仪表盘',
        icon: (a) => (
          <svg viewBox="0 0 22 22" fill="none" width="20" height="20">
            <rect x="1.5" y="1.5" width="8" height="8" rx="1.5" stroke="currentColor" strokeWidth="1.3" />
            <rect x="12.5" y="1.5" width="8" height="8" rx="1.5" stroke="currentColor" strokeWidth="1.3" opacity={a ? '.7' : '.35'} />
            <rect x="1.5" y="12.5" width="8" height="8" rx="1.5" stroke="currentColor" strokeWidth="1.3" opacity={a ? '.5' : '.2'} />
            <rect x="12.5" y="12.5" width="8" height="8" rx="1.5" stroke="currentColor" strokeWidth="1.3" opacity={a ? '.9' : '.5'} />
          </svg>
        ),
      },
    ],
  },
  {
    label: '检测任务',
    items: [
      {
        key: 'detect-image',
        label: '图像检测',
        icon: (a) => (
          <svg viewBox="0 0 22 22" fill="none" width="20" height="20">
            <rect x="1.5" y="2.5" width="19" height="17" rx="2" stroke="currentColor" strokeWidth="1.4" />
            <circle cx="7.5" cy="8" r="1.8" fill="currentColor" opacity={a ? '.7' : '.35'} />
            <path d="M1.5 16.5l5-4.5 3.5 3.5 3-2.5 7.5 6.5" stroke="currentColor" strokeWidth="1.1" strokeLinecap="round" strokeLinejoin="round" opacity={a ? '.6' : '.3'} />
          </svg>
        ),
      },
      {
        key: 'detect-batch',
        label: '批量检测',
        icon: (a) => (
          <svg viewBox="0 0 22 22" fill="none" width="20" height="20">
            <rect x="1.5" y="1.5" width="8.5" height="8.5" rx="1" stroke="currentColor" strokeWidth="1.4" />
            <rect x="12" y="1.5" width="8.5" height="8.5" rx="1" stroke="currentColor" strokeWidth="1.4" opacity={a ? '.7' : '.35'} />
            <rect x="1.5" y="12" width="8.5" height="8.5" rx="1" stroke="currentColor" strokeWidth="1.4" opacity={a ? '.45' : '.2'} />
            <rect x="12" y="12" width="8.5" height="8.5" rx="1" stroke="currentColor" strokeWidth="1.4" opacity={a ? '.85' : '.5'} />
          </svg>
        ),
      },
      {
        key: 'detect-video',
        label: '视频检测',
        icon: (a) => (
          <svg viewBox="0 0 22 22" fill="none" width="20" height="20">
            <rect x="1.5" y="4" width="14" height="14" rx="1.5" stroke="currentColor" strokeWidth="1.4" />
            <path d="M15.5 8l5-3.5v13l-5-3.5" stroke="currentColor" strokeWidth="1.2" fill="currentColor" opacity={a ? '.35' : '.18'} />
          </svg>
        ),
      },
    ],
  },
  {
    label: '数据管理',
    items: [
      {
        key: 'history',
        label: '检测历史',
        badge: true,
        icon: (a) => (
          <svg viewBox="0 0 22 22" fill="none" width="20" height="20">
            <circle cx="11" cy="11" r="9" stroke="currentColor" strokeWidth="1.4" />
            <path d="M11 5.5v5.5l3.5 2" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
            <path d="M3 3l2 2M19 3l-2 2" stroke="currentColor" strokeWidth="1" strokeLinecap="round" opacity={a ? '.5' : '.25'} />
          </svg>
        ),
      },
      {
        key: 'models',
        label: '模型信息',
        icon: (a) => (
          <svg viewBox="0 0 22 22" fill="none" width="20" height="20">
            <circle cx="6" cy="6" r="1.4" fill="currentColor" opacity={a ? '.6' : '.3'} />
            <circle cx="16" cy="6" r="1.4" fill="currentColor" opacity={a ? '.9' : '.5'} />
            <circle cx="11" cy="14" r="1.4" fill="currentColor" opacity={a ? '.75' : '.4'} />
            <line x1="6" y1="7.4" x2="11" y2="12.6" stroke="currentColor" strokeWidth=".8" opacity={a ? '.4' : '.2'} />
            <line x1="16" y1="7.4" x2="11" y2="12.6" stroke="currentColor" strokeWidth=".8" opacity={a ? '.4' : '.2'} />
          </svg>
        ),
      },
      {
        key: 'ai',
        label: 'AI 智能分析',
        icon: (a) => (
          <svg viewBox="0 0 22 22" fill="none" width="20" height="20">
            <circle cx="11" cy="11" r="9" stroke="currentColor" strokeWidth="1.3" />
            <circle cx="11" cy="11" r="3.5" fill="currentColor" opacity={a ? '.7' : '.35'} />
            <circle cx="11" cy="11" r="1.5" fill="#fff" />
            <line x1="11" y1="2" x2="11" y2="4.5" stroke="currentColor" strokeWidth="1" strokeLinecap="round" />
            <line x1="11" y1="17.5" x2="11" y2="20" stroke="currentColor" strokeWidth="1" strokeLinecap="round" />
            <line x1="2" y1="11" x2="4.5" y2="11" stroke="currentColor" strokeWidth="1" strokeLinecap="round" />
            <line x1="17.5" y1="11" x2="20" y2="11" stroke="currentColor" strokeWidth="1" strokeLinecap="round" />
          </svg>
        ),
      },
      {
        key: 'export',
        label: '数据导出',
        icon: (a) => (
          <svg viewBox="0 0 22 22" fill="none" width="20" height="20">
            <path d="M11 3v12M6 10l5 5 5-5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M3 17v1.5A1.5 1.5 0 004.5 20h13a1.5 1.5 0 001.5-1.5V17" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
          </svg>
        ),
      },
    ],
  },
];

export default function LeftSidebar({ current, onNavigate, collapsed, onToggleCollapse }) {
  const [backendOnline, setBackendOnline] = useState(false);
  const [historyCount, setHistoryCount] = useState(0);

  useEffect(() => {
    let cancel = false;
    const check = () => {
      fetch('/api/health')
        .then(r => { if (!cancel) setBackendOnline(r.ok); })
        .catch(() => { if (!cancel) setBackendOnline(false); });
    };
    const loadHistory = () => {
      try {
        const raw = localStorage.getItem('detection_history');
        if (!cancel) setHistoryCount(raw ? JSON.parse(raw).length : 0);
      } catch {}
    };
    check(); loadHistory();
    const t = setInterval(check, 20000);
    const h = setInterval(loadHistory, 5000);
    return () => { cancel = true; clearInterval(t); clearInterval(h); };
  }, []);

  return (
    <nav className={`lsb ${collapsed ? 'collapsed' : ''}`}>
      {/* Logo */}
      <div className="lsb-brand" onClick={onToggleCollapse}>
        <svg viewBox="0 0 36 36" fill="none" width="28" height="28" className="lsb-logo-icon">
          <ellipse cx="18" cy="18" rx="16" ry="5.5" stroke="currentColor" strokeWidth="1.1" opacity=".35" />
          <ellipse cx="18" cy="18" rx="5.5" ry="16" stroke="currentColor" strokeWidth="1.1" opacity=".35" />
          <path d="M18 2v5M18 29v5M2 18h5M29 18h5" stroke="currentColor" strokeWidth="1.4" opacity=".5" />
          <rect x="13" y="13" width="10" height="10" rx="2" fill="currentColor" opacity=".8" />
          <circle cx="18" cy="18" r="3" fill="#fff" />
        </svg>
        {!collapsed && <span className="lsb-brand-text">遥感分割</span>}
      </div>

      <div className="lsb-divider" />

      {/* 导航分组 */}
      <div className="lsb-nav">
        {NAV_GROUPS.map((group, gi) => (
          <div key={gi} className="lsb-group">
            {group.label && !collapsed && (
              <div className="lsb-group-label">{group.label}</div>
            )}
            {group.items.map(item => {
              const active = current === item.key;
              return (
                <button
                  key={item.key}
                  className={`lsb-item ${active ? 'active' : ''}`}
                  onClick={() => onNavigate(item.key)}
                  title={collapsed ? item.label : undefined}
                >
                  <span className="lsb-item-icon">{item.icon(active)}</span>
                  {!collapsed && (
                    <>
                      <span className="lsb-item-label">{item.label}</span>
                      {item.badge && historyCount > 0 && (
                        <span className="lsb-item-badge">{historyCount > 99 ? '99+' : historyCount}</span>
                      )}
                      {active && <span className="lsb-item-indicator" />}
                    </>
                  )}
                  {collapsed && active && <span className="lsb-item-dot" />}
                  {collapsed && item.badge && historyCount > 0 && (
                    <span className="lsb-item-dot-badge" />
                  )}
                </button>
              );
            })}
          </div>
        ))}
      </div>

      <div className="lsb-spacer" />

      {/* 后端状态指示器 */}
      {!collapsed && (
        <div className="lsb-status">
          <span className={`lsb-status-dot ${backendOnline ? 'on' : 'off'}`} />
          <span className="lsb-status-text">{backendOnline ? '后端在线' : '后端离线'}</span>
        </div>
      )}

      {/* 折叠按钮 */}
      <button className="lsb-collapse-btn" onClick={onToggleCollapse} title={collapsed ? '展开' : '收起'}>
        <svg viewBox="0 0 16 16" fill="none" width="14" height="14" style={{ transform: collapsed ? 'rotate(180deg)' : 'none', transition: 'transform .3s' }}>
          <polyline points="6 3 12 8 6 13" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
    </nav>
  );
}
