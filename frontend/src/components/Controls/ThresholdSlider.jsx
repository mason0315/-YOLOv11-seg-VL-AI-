import React, { useRef, useEffect, useState, useCallback } from 'react';

export default function ThresholdSlider({ label, value, min = 0, max = 1, step = 0.05, onChange }) {
  const trackRef = useRef(null);
  const [dragging, setDragging] = useState(false);

  const calc = useCallback(clientX => {
    if (!trackRef.current) return value;
    const r = trackRef.current.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (clientX - r.left) / r.width));
    return Math.round((ratio * (max - min) + min) / step) * step;
  }, [min, max, step, value]);

  const onDown = e => { setDragging(true); onChange(calc(e.clientX)); };

  useEffect(() => {
    if (!dragging) return;
    const move = e => onChange(calc(e.clientX));
    const up = () => setDragging(false);
    window.addEventListener('mousemove', move);
    window.addEventListener('mouseup', up);
    return () => { window.removeEventListener('mousemove', move); window.removeEventListener('mouseup', up); };
  }, [dragging, calc, onChange]);

  const pct = ((value - min) / (max - min)) * 100;

  return (
    <div className="ctrl-group">
      <div className="ctrl-label">
        <span>{label}</span>
        <span className="ctrl-value">{value.toFixed(2)}</span>
      </div>
      <div ref={trackRef} className="slider-track" onMouseDown={onDown}>
        <div className="slider-fill" style={{ width: `${pct}%` }}>
          <div className="slider-thumb" />
        </div>
      </div>
    </div>
  );
}
