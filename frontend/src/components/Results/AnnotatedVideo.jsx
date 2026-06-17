import React, { useState, useRef, useEffect, useCallback } from 'react';

export default function AnnotatedVideo({ previewFrames, previewFps, videoUrl }) {
  const [current, setCurrent] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const intervalRef = useRef(null);
  const scrubRef = useRef(null);

  const frames = previewFrames || [];
  const fps = previewFps || 10;
  const total = frames.length;

  /* ── 播放 ── */
  const play = useCallback(() => {
    if (total === 0) return;
    setPlaying(true);
  }, [total]);

  const pause = useCallback(() => {
    setPlaying(false);
  }, []);

  const togglePlay = useCallback(() => {
    if (total === 0) return;
    setPlaying(p => !p);
  }, [total]);

  /* ── 播放循环 ── */
  useEffect(() => {
    if (!playing || total === 0) {
      if (intervalRef.current) { clearInterval(intervalRef.current); intervalRef.current = null; }
      return;
    }
    const ms = Math.max(30, 1000 / (fps * speed));
    intervalRef.current = setInterval(() => {
      setCurrent(prev => {
        if (prev >= total - 1) { setPlaying(false); return prev; }
        return prev + 1;
      });
    }, ms);
    return () => { if (intervalRef.current) { clearInterval(intervalRef.current); intervalRef.current = null; } };
  }, [playing, total, fps, speed]);

  /* ── 键盘控制 ── */
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === ' ') { e.preventDefault(); togglePlay(); }
      if (e.key === 'ArrowLeft') setCurrent(c => Math.max(0, c - 1));
      if (e.key === 'ArrowRight') setCurrent(c => Math.min(total - 1, c + 1));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [togglePlay, total]);

  if (total === 0) {
    // 无预览帧 → 尝试直接播放视频文件
    if (videoUrl) {
      return (
        <div className="video-wrap">
          <video controls autoPlay muted loop style={{ width: '100%', maxHeight: 460, display: 'block' }}>
            <source src={videoUrl} type="video/mp4" />
          </video>
        </div>
      );
    }
    return null;
  }

  const frame = frames[current];
  const canPlay = playing;

  return (
    <div className="video-wrap frame-player">
      {/* ── 画面 ── */}
      <div className="fp-screen" onClick={togglePlay}>
        {frame && (
          <img
            src={frame.base64}
            alt={`帧 #${frame.frame_number}`}
            className={`fp-img ${canPlay ? '' : 'paused'}`}
          />
        )}
        {/* 播放/暂停覆盖 */}
        {!canPlay && (
          <div className="fp-play-overlay">
            <svg width="48" height="48" viewBox="0 0 24 24" fill="currentColor" opacity="0.8"><polygon points="5,3 19,12 5,21"/></svg>
          </div>
        )}
        {/* 帧号 */}
        <span className="fp-frame-badge">
          帧 {frame?.frame_number ?? 0} · {(frame?.time_seconds ?? 0).toFixed(1)}s
        </span>
      </div>

      {/* ── 控制栏 ── */}
      <div className="fp-controls">
        <button className="fp-btn" onClick={togglePlay} title={canPlay ? '暂停' : '播放'}>
          {canPlay ? (
            <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/></svg>
          ) : (
            <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><polygon points="5,3 19,12 5,21"/></svg>
          )}
        </button>

        <button className="fp-btn" onClick={() => setCurrent(c => Math.max(0, c - 1))} title="上一帧">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="15 18 9 12 15 6"/></svg>
        </button>

        {/* 进度条 */}
        <input
          ref={scrubRef}
          type="range"
          className="fp-scrubber"
          min={0}
          max={total - 1}
          value={current}
          onChange={e => { setCurrent(Number(e.target.value)); }}
          title="拖动跳转"
        />

        <button className="fp-btn" onClick={() => setCurrent(c => Math.min(total - 1, c + 1))} title="下一帧">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="9 18 15 12 9 6"/></svg>
        </button>

        {/* 速度 */}
        <button
          className="fp-btn fp-speed"
          onClick={() => setSpeed(s => (s >= 4 ? 1 : s * 2))}
          title="切换速度"
        >
          {speed}x
        </button>

        <span className="fp-counter">{current + 1}/{total}</span>
      </div>
    </div>
  );
}
