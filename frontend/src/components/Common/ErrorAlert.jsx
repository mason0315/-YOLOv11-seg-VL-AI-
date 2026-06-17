import React from 'react';

export default function ErrorAlert({ message = '发生错误', detail, onRetry }) {
  return (
    <div className="error-box" style={{ marginTop: 12 }}>
      <span className="error-icon">⚠</span>
      <span className="error-msg">{message}</span>
      {detail && <span className="error-detail">{detail}</span>}
      {onRetry && (
        <button className="btn-detect" style={{ marginTop: 6, padding: '9px 24px', fontSize: 11 }} onClick={onRetry}>
          重试
        </button>
      )}
    </div>
  );
}
