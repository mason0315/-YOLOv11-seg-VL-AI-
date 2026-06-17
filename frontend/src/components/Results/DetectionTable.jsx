import React, { useState } from 'react';

export default function DetectionTable({ detections, onHighlight, hoveredIndex }) {
  const [localHl, setLocalHl] = useState(null);
  const hl = hoveredIndex !== undefined ? hoveredIndex : localHl;
  if (!detections || detections.length === 0) return null;

  return (
    <div className="det-panel">
      <div className="det-panel-head">
        <span>实例分割结果</span>
        <span className="det-panel-count">{detections.length}</span>
      </div>
      {detections.map((d, i) => (
        <div
          key={i}
          className={`det-row ${hl === i ? 'hl' : ''}`}
          data-idx={i}
          style={{ animation: `itemSlide .25s ease-out ${i * .04}s both` }}
          onMouseEnter={() => { setLocalHl(i); onHighlight?.(i); }}
          onMouseLeave={() => { setLocalHl(null); onHighlight?.(null); }}
        >
          <div className="det-dot" style={{ backgroundColor: d.color }} />
          <div className="det-info">
            <div className="det-info-name">#{i + 1} {d.class_name}</div>
            <div className="det-info-sub">
              {d.area_percent != null ? (
                <span style={{ color: 'var(--cyan)', fontWeight: 600 }}>mask {d.area_percent}%</span>
              ) : ''}
              {d.bbox ? ` · bbox [${d.bbox.x1.toFixed(0)} ${d.bbox.y1.toFixed(0)} ${d.bbox.x2.toFixed(0)} ${d.bbox.y2.toFixed(0)}]` : ''}
            </div>
          </div>
          <div className="det-score">{(d.confidence * 100).toFixed(1)}%</div>
        </div>
      ))}
    </div>
  );
}
