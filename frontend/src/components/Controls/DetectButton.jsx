import React from 'react';
import { IconScan } from '../Icons';

export default function DetectButton({ loading, disabled, onClick }) {
  return (
    <div className="btn-detect-wrap">
      <button className={`btn-detect ${loading ? 'loading' : ''}`} disabled={disabled || loading} onClick={onClick}>
        <span style={{ display: 'flex', alignItems: 'center', gap: 8, position: 'relative', zIndex: 1 }}>
          <IconScan style={{ width: 18, height: 18 }} />
          {loading ? '检测中...' : '开始检测'}
        </span>
      </button>
    </div>
  );
}
