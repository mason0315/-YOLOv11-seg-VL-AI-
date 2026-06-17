import React, { useState, useEffect } from 'react';
import { IconSatellite, IconGPU, IconChip, IconSidebar } from './Icons';

export default function Header({ task, onChangeTask, sidebarOpen, onToggleSidebar }) {
  const [clock, setClock] = useState(new Date());

  useEffect(() => {
    const t = setInterval(() => setClock(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  const timeStr = clock.toLocaleTimeString('zh-CN', { hour12: false });

  return (
    <header className="header">
      <div className="header-left">
        <div className="header-logo">
          <IconSatellite />
        </div>
        <span className="header-title">遥感图像智能分割</span>
        <div className="header-divider" />

        {/* 任务选择器 */}
        <div className="header-tasks">
          <button className={`htask-btn ${task === 'construction' ? 'active' : ''}`} onClick={() => onChangeTask('construction')}>
            施工区域
          </button>
          <button className={`htask-btn ${task === 'disaster' ? 'active' : ''}`} onClick={() => onChangeTask('disaster')}>
            自然灾害
          </button>
        </div>
      </div>

      <div className="header-right">
        {/* 模型徽章 */}
        <div className="header-model-pill">
          <IconChip />
          <span>YOLO11{task === 'construction' ? 'm' : 'l'}-seg</span>
        </div>

        {/* GPU 状态 */}
        <div className="header-gpu">
          <IconGPU />
          <div className="header-gpu-info">
            <span className="header-gpu-name">RTX 4060</span>
            <div className="header-gpu-bar">
              <div className="header-gpu-fill" />
            </div>
          </div>
        </div>

        {/* 系统在线指示 */}
        <div className="header-status">
          <span className="dot" />
          <span>在线</span>
        </div>

        {/* 实时时钟 */}
        <div className="header-clock">
          <span className="header-clock-time">{timeStr}</span>
        </div>

        {/* 侧栏切换 */}
        <button
          className={`header-sidebar-btn ${sidebarOpen ? 'active' : ''}`}
          onClick={onToggleSidebar}
          title={sidebarOpen ? '收起面板' : '展开面板'}
        >
          <IconSidebar />
        </button>
      </div>
    </header>
  );
}
