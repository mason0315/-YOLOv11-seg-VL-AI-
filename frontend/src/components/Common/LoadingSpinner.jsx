import React from 'react';

export default function LoadingSpinner({ text = '处理中', subtext, progress }) {
  return (
    <div className="loading-block">
      <div className="spinner-ring" />
      <div className="loading-label">{text}</div>
      {subtext && <div className="loading-sub">{subtext}</div>}
      {progress !== undefined && (
        <div className="progress-bar">
          <div className="progress-fill" style={{ width: `${progress}%` }} />
        </div>
      )}
    </div>
  );
}
