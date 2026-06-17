import React from 'react';

const TASKS = [
  { key: 'construction', label: '施工区域检测', desc: '单类别分割 · 识别无人机航拍中的施工区域', icon: '⬡' },
  { key: 'disaster', label: '自然灾害检测', desc: '6 类检测 · 滑坡 洪水 雪灾 火灾 火烧迹地 泥石流', icon: '◈' },
];

export default function TaskSelector({ current, onChange }) {
  return (
    <div className="task-bar">
      {TASKS.map(t => (
        <button
          key={t.key}
          className={`task-option ${current === t.key ? 'active' : ''}`}
          onClick={() => onChange(t.key)}
        >
          <span className="task-icon">{t.icon}</span>
          <span className="task-info">
            <span className="task-label">{t.label}</span>
            <span className="task-desc">{t.desc}</span>
          </span>
        </button>
      ))}
    </div>
  );
}
