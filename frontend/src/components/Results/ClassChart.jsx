import React from 'react';

export default function ClassChart({ classDistribution, colors }) {
  if (!classDistribution || Object.keys(classDistribution).length === 0) return null;
  const entries = Object.entries(classDistribution);
  const maxV = Math.max(...entries.map(([, v]) => v), 1);

  return (
    <div className="cls-panel">
      <div className="cls-panel-title">类别分布</div>
      {entries.map(([name, count]) => {
        const color = colors?.[name] || 'var(--primary)';
        return (
          <div key={name} className="cls-bar">
            <div className="cls-bar-dot" style={{ backgroundColor: color }} />
            <div className="cls-bar-name">{name}</div>
            <div className="cls-bar-track">
              <div className="cls-bar-fill" style={{ width: `${(count / maxV) * 100}%`, backgroundColor: color }} />
            </div>
            <div className="cls-bar-val">{count}</div>
          </div>
        );
      })}
    </div>
  );
}
