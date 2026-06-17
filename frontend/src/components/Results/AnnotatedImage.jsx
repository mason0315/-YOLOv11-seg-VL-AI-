import React, { useState, useRef, useCallback, useEffect } from 'react';

let rippleId = 0;

export default function AnnotatedImage({ base64, detections, hoveredIndex, onHoverDet, onClickDet }) {
  const [scale, setScale] = useState(1);
  const [pos, setPos] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const [imgNatural, setImgNatural] = useState({ w: 0, h: 0 });
  const [displaySize, setDisplaySize] = useState({ w: 0, h: 0 });

  /* 增强互动状态 */
  const [magOn, setMagOn] = useState(false);
  const [mouseInImg, setMouseInImg] = useState({ rx: 0, ry: 0, x: 0, y: 0 }); // rx,ry 相对于图片的归一化位置
  const [tooltip, setTooltip] = useState(null); // { i, x, y } | null
  const [ripples, setRipples] = useState([]);
  const [activeIdx, setActiveIdx] = useState(null);
  const [popupDet, setPopupDet] = useState(null);

  const containerRef = useRef(null);
  const imgRef = useRef(null);

  /* ── 图片尺寸 ── */
  const updateSizes = useCallback(() => {
    if (imgRef.current) {
      const rect = imgRef.current.getBoundingClientRect();
      setDisplaySize({ w: rect.width, h: rect.height });
      setImgNatural({ w: imgRef.current.naturalWidth, h: imgRef.current.naturalHeight });
    }
  }, []);

  useEffect(() => { updateSizes(); window.addEventListener('resize', updateSizes); return () => window.removeEventListener('resize', updateSizes); }, [base64, updateSizes]);

  /* 放大镜背景图 */
  useEffect(() => {
    if (magOn && containerRef.current && base64) {
      containerRef.current.style.setProperty('--mag-bg', `url(${base64})`);
      containerRef.current.style.setProperty('--mag-scale', String(scale * 2.5));
    }
  }, [magOn, base64, scale]);

  /* ── 键盘导航 ── */
  useEffect(() => {
    if (!detections?.length) return;
    const onKey = (e) => {
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        e.preventDefault();
        setActiveIdx(prev => {
          const n = detections.length;
          if (prev === null) return e.key === 'ArrowRight' ? 0 : n - 1;
          return e.key === 'ArrowRight' ? (prev + 1) % n : (prev - 1 + n) % n;
        });
      }
      if (e.key === 'Escape') { setActiveIdx(null); setPopupDet(null); setMagOn(false); }
      if (e.key === 'Alt') setMagOn(true);
    };
    const onKeyUp = (e) => { if (e.key === 'Alt') setMagOn(false); };
    window.addEventListener('keydown', onKey);
    window.addEventListener('keyup', onKeyUp);
    return () => { window.removeEventListener('keydown', onKey); window.removeEventListener('keyup', onKeyUp); };
  }, [detections]);

  /* activeIdx 变化时通知外部 */
  useEffect(() => {
    onHoverDet?.(activeIdx);
  }, [activeIdx, onHoverDet]);

  /* ── 滚轮缩放 ── */
  const onWheel = useCallback((e) => {
    e.preventDefault();
    setScale(s => Math.min(6, Math.max(0.5, s + (e.deltaY > 0 ? -0.2 : 0.2))));
  }, []);

  /* ── 拖拽平移 ── */
  const onMouseDown = useCallback((e) => {
    if (scale <= 1) return;
    e.preventDefault();
    setDragging(true);
    setDragStart({ x: e.clientX - pos.x, y: e.clientY - pos.y });
  }, [scale, pos]);

  const onMouseMove = useCallback((e) => {
    // 拖拽
    if (dragging) { setPos({ x: e.clientX - dragStart.x, y: e.clientY - dragStart.y }); return; }
    // 鼠标位置追踪（用于放大镜 & tooltip 定位）
    if (containerRef.current) {
      const cr = containerRef.current.getBoundingClientRect();
      const rx = (e.clientX - cr.left) / cr.width;
      const ry = (e.clientY - cr.top) / cr.height;
      setMouseInImg({ rx, ry, x: e.clientX - cr.left, y: e.clientY - cr.top });
    }
  }, [dragging, dragStart]);

  const onMouseUp = useCallback(() => { setDragging(false); }, []);

  /* ── 双击重置 ── */
  const onDblClick = useCallback(() => {
    setScale(1); setPos({ x: 0, y: 0 });
  }, []);

  /* ── 点击检测框 ── */
  const handleSpotClick = useCallback((e, i) => {
    e.stopPropagation();
    // Ripple
    const cr = containerRef.current?.getBoundingClientRect();
    const rid = ++rippleId;
    setRipples(prev => [...prev, { id: rid, x: e.clientX - (cr?.left || 0), y: e.clientY - (cr?.top || 0) }]);
    setTimeout(() => setRipples(prev => prev.filter(r => r.id !== rid)), 700);
    // 选中
    setActiveIdx(i);
    setPopupDet(detections[i]);
    onClickDet?.(i);
  }, [detections, onClickDet]);

  /* ── tooltip 跟随 ── */
  const handleSpotEnter = useCallback((e, i) => {
    const cr = containerRef.current?.getBoundingClientRect();
    setTooltip({ i, x: e.clientX - (cr?.left || 0), y: e.clientY - (cr?.top || 0) });
    setActiveIdx(i);
    onHoverDet?.(i);
  }, [onHoverDet]);

  const handleSpotMove = useCallback((e) => {
    if (!tooltip) return;
    const cr = containerRef.current?.getBoundingClientRect();
    setTooltip(prev => prev ? { ...prev, x: e.clientX - (cr?.left || 0), y: e.clientY - (cr?.top || 0) } : null);
  }, [tooltip]);

  const handleSpotLeave = useCallback(() => {
    setTooltip(null);
    onHoverDet?.(null);
  }, [onHoverDet]);

  if (!base64) return null;

  const showReset = scale !== 1 || pos.x !== 0 || pos.y !== 0;

  /* popup 导航（避免闭包陷阱） */
  const goPopup = useCallback((dir) => {
    if (!detections?.length) return;
    setActiveIdx(prev => {
      const n = detections.length;
      const next = dir === 'prev' ? ((prev ?? 0) - 1 + n) % n : ((prev ?? -1) + 1) % n;
      setPopupDet(detections[next]);
      return next;
    });
  }, [detections]);

  return (
    <div
      ref={containerRef}
      className={`img-viewer ${dragging ? 'dragging' : ''} ${magOn ? 'mag-active' : ''}`}
      onWheel={onWheel}
      onMouseDown={onMouseDown}
      onMouseMove={onMouseMove}
      onMouseUp={onMouseUp}
      onMouseLeave={onMouseUp}
      onDoubleClick={onDblClick}
      style={{ overflow: 'hidden', position: 'relative' }}
    >
      {/* ── 图片变换层 ── */}
      <div className="img-transform-layer" style={{
        transform: `translate(${pos.x}px, ${pos.y}px) scale(${scale})`,
        transformOrigin: 'center center',
        transition: dragging ? 'none' : 'transform .3s cubic-bezier(.23,1,.32,1)',
        position: 'relative', display: 'inline-block', lineHeight: 0,
      }}>
        <img
          ref={imgRef} src={base64} alt="检测结果"
          style={{ maxWidth: '100%', display: 'block', cursor: scale > 1 ? (dragging ? 'grabbing' : 'grab') : (magOn ? 'none' : 'zoom-in') }}
          onLoad={updateSizes} draggable={false}
        />

        {/* ── 检测框热区 ── */}
        {detections?.length > 0 && imgNatural.w > 0 && displaySize.w > 0 && (
          <div className="img-overlay-layer" style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
            {detections.map((det, i) => {
              if (!det.bbox) return null;
              const sx = displaySize.w / imgNatural.w;
              const sy = displaySize.h / imgNatural.h;
              const isActive = activeIdx === i;
              return (
                <div
                  key={i}
                  className={`img-bbox-spot ${isActive ? 'spot-active' : ''}`}
                  style={{
                    position: 'absolute',
                    left: det.bbox.x1 * sx, top: det.bbox.y1 * sy,
                    width: (det.bbox.x2 - det.bbox.x1) * sx,
                    height: (det.bbox.y2 - det.bbox.y1) * sy,
                    pointerEvents: 'auto', cursor: 'pointer',
                    borderColor: det.color || '#1890ff',
                    '--spot-color': det.color || '#1890ff',
                  }}
                  onMouseEnter={(e) => handleSpotEnter(e, i)}
                  onMouseMove={handleSpotMove}
                  onMouseLeave={handleSpotLeave}
                  onClick={(e) => handleSpotClick(e, i)}
                >
                  {/* 激活时的四角标记 */}
                  {isActive && (
                    <div className="spot-corners">
                      <i className="sc tl" /><i className="sc tr" /><i className="sc bl" /><i className="sc br" />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* ── Ripple 波纹 ── */}
      {ripples.map(r => (
        <div key={r.id} className="img-ripple" style={{ left: r.x, top: r.y }} />
      ))}

      {/* ── 悬浮 Tooltip ── */}
      {tooltip && detections?.[tooltip.i] && (() => {
        const td = detections[tooltip.i];
        const tx = Math.min(tooltip.x + 16, (containerRef.current?.clientWidth || 400) - 190);
        const ty = Math.max(8, tooltip.y - 110);
        return (
          <div className="img-tooltip" style={{ left: tx, top: ty }}>
            <div className="img-tt-color" style={{ background: td.color }} />
            <div className="img-tt-body">
              <span className="img-tt-name">#{tooltip.i + 1} {td.class_name}</span>
              <div className="img-tt-bar-track">
                <div className="img-tt-bar-fill" style={{ width: `${td.confidence * 100}%`, background: td.color }} />
              </div>
              <span className="img-tt-meta">
                置信度 {(td.confidence * 100).toFixed(1)}%
                {td.area_percent != null && ` · Mask ${td.area_percent}%`}
              </span>
            </div>
          </div>
        );
      })()}

      {/* ── 放大镜 ── */}
      {magOn && mouseInImg.rx > 0 && (
        <div
          className="img-magnifier"
          style={{
            left: Math.min(Math.max(mouseInImg.x - 80, 10), (containerRef.current?.clientWidth || 400) - 170),
            top: Math.min(Math.max(mouseInImg.y - 80, 10), (containerRef.current?.clientHeight || 300) - 170),
            '--mag-x': `${mouseInImg.rx * 100}%`,
            '--mag-y': `${mouseInImg.ry * 100}%`,
          }}
        />
      )}

      {/* ── Detail Popup ── */}
      {popupDet && (
        <div className="img-popup-backdrop" onClick={() => setPopupDet(null)}>
          <div className="img-popup-card" onClick={e => e.stopPropagation()}>
            <button className="img-popup-close" onClick={() => setPopupDet(null)}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
            </button>
            <div className="img-popup-header">
              <span className="img-popup-dot" style={{ background: popupDet.color }} />
              <span className="img-popup-title">#{activeIdx + 1} {popupDet.class_name}</span>
            </div>
            <div className="img-popup-stats">
              <div className="img-popup-stat">
                <span className="ips-label">置信度</span>
                <div className="ips-bar-track"><div className="ips-bar-fill" style={{ width: `${popupDet.confidence * 100}%`, background: popupDet.color }} /></div>
                <span className="ips-val">{(popupDet.confidence * 100).toFixed(2)}%</span>
              </div>
              {popupDet.area_percent != null && (
                <div className="img-popup-stat">
                  <span className="ips-label">Mask 面积占比</span>
                  <span className="ips-val highlight">{popupDet.area_percent}%</span>
                </div>
              )}
              {popupDet.mask_area_pixels != null && (
                <div className="img-popup-stat">
                  <span className="ips-label">Mask 像素面积</span>
                  <span className="ips-val">{popupDet.mask_area_pixels.toLocaleString()} px²</span>
                </div>
              )}
              {popupDet.bbox && (
                <div className="img-popup-stat">
                  <span className="ips-label">边界框 (BBox)</span>
                  <span className="ips-val mono">[{popupDet.bbox.x1.toFixed(0)}, {popupDet.bbox.y1.toFixed(0)}] → [{popupDet.bbox.x2.toFixed(0)}, {popupDet.bbox.y2.toFixed(0)}]</span>
                </div>
              )}
            </div>
            <div className="img-popup-nav">
              <button className="ipn-btn" onClick={() => goPopup('prev')}>← 上一个</button>
              <span className="ipn-idx">{activeIdx + 1} / {detections.length}</span>
              <button className="ipn-btn" onClick={() => goPopup('next')}>下一个 →</button>
            </div>
          </div>
        </div>
      )}

      {/* ── 底部导航指示器 ── */}
      {detections?.length > 1 && (
        <div className="img-nav-dots">
          {detections.map((_, i) => (
            <button
              key={i}
              className={`img-nav-dot ${activeIdx === i ? 'active' : ''}`}
              style={activeIdx === i && detections[i]?.color ? { '--dot-color': detections[i].color, boxShadow: `0 0 8px ${detections[i].color}40` } : {}}
              onClick={(e) => { e.stopPropagation(); setActiveIdx(i); onHoverDet?.(i); }}
            />
          ))}
          <span className="img-nav-label">
            {activeIdx !== null ? `${activeIdx + 1}/${detections.length}` : `${detections.length}个`}
          </span>
        </div>
      )}

      {/* ── 工具栏 ── */}
      <div className="img-toolbar">
        <button
          className={`img-ctrl-btn ${magOn ? 'active' : ''}`}
          onClick={(e) => { e.stopPropagation(); setMagOn(v => !v); }}
          title="放大镜 (Alt)"
        >
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
          放大镜
        </button>
        {showReset && (
          <button className="img-ctrl-btn" onClick={(e) => { e.stopPropagation(); onDblClick(); }} title="重置视图">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
            重置
          </button>
        )}
        <span className="img-zoom-badge">{Math.round(scale * 100)}%</span>
      </div>

      <span className="img-viewer-hint">
        {scale > 1 ? '拖拽平移 · 滚轮缩放 · 双击重置' : '滚轮缩放 · 悬浮框 · ←→切换 · Alt放大镜'}
      </span>
    </div>
  );
}
