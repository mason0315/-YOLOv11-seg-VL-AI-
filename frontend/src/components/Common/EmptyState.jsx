import React from 'react';
import { IconUpload } from '../Icons';

export default function EmptyState({ text = '暂无数据', hint }) {
  return (
    <div className="empty-box">
      <div className="empty-icon"><IconUpload /></div>
      <div className="empty-text">{text}</div>
      {hint && <div className="empty-hint">{hint}</div>}
    </div>
  );
}
