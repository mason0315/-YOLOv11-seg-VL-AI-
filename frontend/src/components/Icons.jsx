import React from 'react';

/* ── Logo / System ── */
export const IconSatellite = (p) => (
  <svg viewBox="0 0 40 40" fill="none" {...p}>
    {/* Orbital ellipses */}
    <ellipse cx="20" cy="20" rx="18" ry="7" stroke="currentColor" strokeWidth=".8" opacity=".25" />
    <ellipse cx="20" cy="20" rx="7" ry="18" stroke="currentColor" strokeWidth=".8" opacity=".25" />
    <ellipse cx="20" cy="20" rx="13.5" ry="5" stroke="currentColor" strokeWidth=".5" opacity=".4" strokeDasharray="2.5 3" />
    {/* Crosshair */}
    <path d="M20 2.5v5M20 32.5v5M2.5 20h5M32.5 20h5" stroke="currentColor" strokeWidth="1.2" opacity=".45" strokeLinecap="round" />
    {/* Satellite body - hexagonal */}
    <path d="M14 14h12l2 3-2 3H14l-2-3 2-3z" fill="currentColor" opacity=".75" />
    {/* Solar panels */}
    <rect x="7" y="17" width="5" height="6" rx="1" fill="currentColor" opacity=".4" />
    <rect x="28" y="17" width="5" height="6" rx="1" fill="currentColor" opacity=".4" />
    {/* Antenna dish */}
    <path d="M20 10v4" stroke="currentColor" strokeWidth="1" opacity=".5" strokeLinecap="round" />
    <circle cx="20" cy="9.5" r="1.5" fill="currentColor" opacity=".3" />
  </svg>
);

export const IconStatusOnline = (p) => (
  <svg viewBox="0 0 16 16" fill="none" {...p}>
    <circle cx="8" cy="8" r="7" stroke="currentColor" strokeWidth="1" opacity=".2" />
    <circle cx="8" cy="8" r="4.5" stroke="currentColor" strokeWidth="1" opacity=".45" />
    <circle cx="8" cy="8" r="2.5" fill="currentColor" opacity=".8" />
    <circle cx="8" cy="8" r="1" fill="#fff" />
  </svg>
);

export const IconGPU = (p) => (
  <svg viewBox="0 0 16 16" fill="none" {...p}>
    <rect x="1" y="2.5" width="14" height="11" rx="2.5" stroke="currentColor" strokeWidth="1.2" />
    {/* Memory chips */}
    <rect x="2.5" y="4" width="2.2" height="3" rx=".6" fill="currentColor" opacity=".5" />
    <rect x="5.5" y="4" width="2.2" height="3" rx=".6" fill="currentColor" opacity=".5" />
    <rect x="8.5" y="4" width="2.2" height="3" rx=".6" fill="currentColor" opacity=".5" />
    <rect x="11.5" y="4" width="2.2" height="3" rx=".6" fill="currentColor" opacity=".5" />
    {/* GPU die */}
    <rect x="5.5" y="8.5" width="5" height="3.5" rx=".8" stroke="currentColor" strokeWidth=".7" opacity=".6" />
  </svg>
);

/* ── Upload / File ── */
export const IconUpload = (p) => (
  <svg viewBox="0 0 48 48" fill="none" {...p}>
    {/* Inbox tray */}
    <path d="M8 28h32l-4 14H12l-4-14z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
    {/* Up arrow */}
    <path d="M24 26V8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    <path d="M17 15l7-7 7 7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    {/* Satellite orbits */}
    <ellipse cx="24" cy="10" rx="14" ry="3" stroke="currentColor" strokeWidth=".6" opacity=".2" />
  </svg>
);

export const IconImage = (p) => (
  <svg viewBox="0 0 24 24" fill="none" {...p}>
    <rect x="1.5" y="3" width="21" height="18" rx="3" stroke="currentColor" strokeWidth="1.5" />
    {/* Mountain landscape */}
    <path d="M1.5 17.5l5.5-7 4 5 4-5 7.5 10" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" opacity=".65" />
    {/* Sun with corona */}
    <circle cx="6.5" cy="7.5" r="2.5" fill="currentColor" opacity=".5" />
    <circle cx="6.5" cy="7.5" r="4" stroke="currentColor" strokeWidth=".3" opacity=".2" />
  </svg>
);

export const IconBatch = (p) => (
  <svg viewBox="0 0 24 24" fill="none" {...p}>
    {/* Grid layout */}
    <rect x="1.5" y="1.5" width="9.5" height="9.5" rx="1.8" stroke="currentColor" strokeWidth="1.3" />
    <rect x="1.5" y="1.5" width="9.5" height="9.5" rx="1.8" fill="currentColor" opacity=".05" />
    <rect x="13" y="1.5" width="9.5" height="9.5" rx="1.8" stroke="currentColor" strokeWidth="1.3" />
    <rect x="1.5" y="13" width="9.5" height="9.5" rx="1.8" stroke="currentColor" strokeWidth="1.3" />
    <rect x="13" y="13" width="9.5" height="9.5" rx="1.8" stroke="currentColor" strokeWidth="1.3" />
    <rect x="13" y="13" width="9.5" height="9.5" rx="1.8" fill="currentColor" opacity=".07" />
    {/* Bbox indicators */}
    <rect x="4" y="4" width="4.5" height="4.5" rx=".7" stroke="currentColor" strokeWidth=".8" opacity=".45" />
    <rect x="15.5" y="15.5" width="4.5" height="4.5" rx=".7" stroke="currentColor" strokeWidth=".8" opacity=".35" />
  </svg>
);

export const IconVideo = (p) => (
  <svg viewBox="0 0 24 24" fill="none" {...p}>
    <rect x="1.5" y="4.5" width="16" height="15" rx="2.5" stroke="currentColor" strokeWidth="1.5" />
    {/* Play button */}
    <path d="M17.5 8.5l6 3.5-6 3.5V8.5z" stroke="currentColor" strokeWidth="1" fill="currentColor" opacity=".35" strokeLinejoin="round" />
    {/* Scan lines */}
    <line x1="1.5" y1="10" x2="17.5" y2="10" stroke="currentColor" strokeWidth=".4" opacity=".18" />
    <line x1="1.5" y1="14" x2="17.5" y2="14" stroke="currentColor" strokeWidth=".4" opacity=".1" />
  </svg>
);

/* ── Detection / Scan ── */
export const IconScan = (p) => (
  <svg viewBox="0 0 24 24" fill="none" {...p}>
    {/* Radar rings */}
    <circle cx="12" cy="12" r="10.5" stroke="currentColor" strokeWidth=".8" opacity=".18" />
    <circle cx="12" cy="12" r="7.5" stroke="currentColor" strokeWidth=".6" opacity=".25" strokeDasharray="4 4" />
    <circle cx="12" cy="12" r="4.5" stroke="currentColor" strokeWidth="1" opacity=".45" />
    <circle cx="12" cy="12" r="1.8" fill="currentColor" opacity=".75" />
    <circle cx="12" cy="12" r=".7" fill="#fff" opacity=".8" />
    {/* Sweep arm */}
    <line x1="12" y1="12" x2="12" y2="1.5" stroke="currentColor" strokeWidth="1" opacity=".5" strokeLinecap="round" />
    {/* Corner brackets */}
    <path d="M2 6V2h4M22 6V2h-4M2 18v4h4M22 18v4h-4" stroke="currentColor" strokeWidth=".8" strokeLinecap="round" strokeLinejoin="round" opacity=".25" />
  </svg>
);

export const IconTarget = (p) => (
  <svg viewBox="0 0 24 24" fill="none" {...p}>
    <circle cx="12" cy="12" r="10.5" stroke="currentColor" strokeWidth="1" opacity=".18" />
    <circle cx="12" cy="12" r="7" stroke="currentColor" strokeWidth="1.2" opacity=".4" />
    <circle cx="12" cy="12" r="3.5" stroke="currentColor" strokeWidth="1.5" />
    <circle cx="12" cy="12" r="1.5" fill="currentColor" opacity=".8" />
    <line x1="12" y1="1.5" x2="12" y2="5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    <line x1="12" y1="19" x2="12" y2="22.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    <line x1="1.5" y1="12" x2="5" y2="12" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    <line x1="19" y1="12" x2="22.5" y2="12" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
  </svg>
);

/* ── Task icons ── */
export const IconConstruction = (p) => (
  <svg viewBox="0 0 20 20" fill="none" {...p}>
    {/* Building structure */}
    <rect x="2.5" y="5" width="15" height="13" rx="1.5" stroke="currentColor" strokeWidth="1.2" />
    {/* Grid windows */}
    <rect x="4.5" y="7" width="2.5" height="2.2" rx=".5" fill="currentColor" opacity=".45" />
    <rect x="8.5" y="7" width="3" height="2.2" rx=".5" fill="currentColor" opacity=".45" />
    <rect x="13" y="7" width="2.5" height="2.2" rx=".5" fill="currentColor" opacity=".45" />
    <rect x="4.5" y="11" width="2.5" height="2.2" rx=".5" fill="currentColor" opacity=".45" />
    <rect x="8.5" y="11" width="3" height="2.2" rx=".5" fill="currentColor" opacity=".45" />
    <rect x="13" y="11" width="2.5" height="2.2" rx=".5" fill="currentColor" opacity=".45" />
    {/* Site boundary */}
    <path d="M1 3l3-2 6 3 9-2v3l-9 2-6-3-3 2V3z" stroke="currentColor" strokeWidth=".6" opacity=".2" />
  </svg>
);

export const IconDisaster = (p) => (
  <svg viewBox="0 0 20 20" fill="none" {...p}>
    {/* Warning triangle */}
    <path d="M10 2l9 16.5H1L10 2z" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round" opacity=".35" />
    {/* Earthquake waves + mountain */}
    <path d="M2 16l3-6 2 3 2.5-4 3 5 3-4 3 6" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
    {/* Alert dot */}
    <circle cx="10" cy="8.5" r="1.5" fill="currentColor" opacity=".7" />
  </svg>
);

/* ── Result / Data ── */
export const IconDetections = (p) => (
  <svg viewBox="0 0 20 20" fill="none" {...p}>
    <rect x="1.5" y="1.5" width="7.5" height="7.5" rx="1.8" stroke="currentColor" strokeWidth="1.3" />
    <rect x="11" y="1.5" width="7.5" height="7.5" rx="1.8" stroke="currentColor" strokeWidth="1.3" />
    <rect x="1.5" y="11" width="7.5" height="7.5" rx="1.8" stroke="currentColor" strokeWidth="1.3" />
    <rect x="11" y="11" width="7.5" height="7.5" rx="1.8" stroke="currentColor" strokeWidth="1.3" />
    {/* Bbox annotation highlights */}
    <rect x="3" y="3" width="4.5" height="4.5" rx=".6" fill="currentColor" opacity=".4" />
    <rect x="12.5" y="12.5" width="4.5" height="4.5" rx=".6" fill="currentColor" opacity=".3" />
  </svg>
);

export const IconConfidence = (p) => (
  <svg viewBox="0 0 20 20" fill="none" {...p}>
    {/* Area chart */}
    <path d="M1 18l3-9 3 3 4-9 4 6 3-5 1.5 9V18H1z" fill="currentColor" opacity=".08" />
    <path d="M1 18l3-9 3 3 4-9 4 6 3-5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    {/* Peak dot */}
    <circle cx="14" cy="4" r="2.5" fill="currentColor" opacity=".6" />
    <circle cx="14" cy="4" r="1" fill="#fff" opacity=".8" />
  </svg>
);

export const IconClock = (p) => (
  <svg viewBox="0 0 20 20" fill="none" {...p}>
    <circle cx="10" cy="10" r="9" stroke="currentColor" strokeWidth="1.2" />
    <circle cx="10" cy="10" r="9" stroke="currentColor" strokeWidth=".3" opacity=".15" strokeDasharray="2.5 4" />
    <path d="M10 4.5v6l3.5 3" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
    <circle cx="10" cy="10" r="1.2" fill="currentColor" />
  </svg>
);

/* ── Actions ── */
export const IconExport = (p) => (
  <svg viewBox="0 0 16 16" fill="none" {...p}>
    <path d="M8 1.5v9.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    <path d="M4 7l4 4 4-4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M2 12.5v2a1.5 1.5 0 001.5 1.5h9a1.5 1.5 0 001.5-1.5v-2" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
  </svg>
);

export const IconClear = (p) => (
  <svg viewBox="0 0 16 16" fill="none" {...p}>
    <circle cx="8" cy="8" r="7" stroke="currentColor" strokeWidth="1.3" />
    <path d="M5.5 5.5l5 5M10.5 5.5l-5 5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
  </svg>
);

/* ── Sidebar / System ── */
export const IconSidebar = (p) => (
  <svg viewBox="0 0 16 16" fill="none" {...p}>
    <rect x="1" y="2" width="14" height="12" rx="2" stroke="currentColor" strokeWidth="1.3" />
    <line x1="5.5" y1="2" x2="5.5" y2="14" stroke="currentColor" strokeWidth=".8" />
    {/* Menu items */}
    <circle cx="3" cy="5" r=".7" fill="currentColor" opacity=".5" />
    <line x1="4.2" y1="5" x2="4.8" y2="5" stroke="currentColor" strokeWidth=".8" strokeLinecap="round" />
    <circle cx="3" cy="8" r=".7" fill="currentColor" opacity=".5" />
    <line x1="4.2" y1="8" x2="4.8" y2="8" stroke="currentColor" strokeWidth=".8" strokeLinecap="round" />
    <circle cx="3" cy="11" r=".7" fill="currentColor" opacity=".5" />
    <line x1="4.2" y1="11" x2="4.8" y2="11" stroke="currentColor" strokeWidth=".8" strokeLinecap="round" />
    {/* Content placeholders */}
    <rect x="7" y="4.2" width="6.5" height="1.2" rx=".6" fill="currentColor" opacity=".18" />
    <rect x="7" y="7.2" width="5" height="1.2" rx=".6" fill="currentColor" opacity=".15" />
    <rect x="7" y="10.2" width="6" height="1.2" rx=".6" fill="currentColor" opacity=".13" />
  </svg>
);

export const IconHistory = (p) => (
  <svg viewBox="0 0 16 16" fill="none" {...p}>
    <circle cx="8" cy="8" r="7.2" stroke="currentColor" strokeWidth="1.3" />
    <path d="M8 3.5v4.8l3 1.8" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
    <circle cx="8" cy="8" r="1.2" fill="currentColor" />
    {/* Counter-rotate arrows */}
    <path d="M1 2.5l1.8 1.8M15 2.5l-1.8 1.8" stroke="currentColor" strokeWidth=".7" strokeLinecap="round" opacity=".35" />
  </svg>
);

export const IconStats = (p) => (
  <svg viewBox="0 0 16 16" fill="none" {...p}>
    <rect x="1" y="9.5" width="3.5" height="5" rx=".8" fill="currentColor" opacity=".7" />
    <rect x="6.25" y="5" width="3.5" height="9.5" rx=".8" fill="currentColor" opacity=".5" />
    <rect x="11.5" y="2.5" width="3.5" height="12" rx=".8" fill="currentColor" opacity=".3" />
    {/* Trend line */}
    <path d="M2 11l3-3 2.5 2.5 4-5.5" stroke="currentColor" strokeWidth=".7" strokeLinecap="round" strokeLinejoin="round" opacity=".35" />
  </svg>
);

export const IconChip = (p) => (
  <svg viewBox="0 0 16 16" fill="none" {...p}>
    <rect x="2" y="2" width="12" height="12" rx="3" stroke="currentColor" strokeWidth="1.2" />
    <rect x="5.5" y="5.5" width="5" height="5" rx="1.2" fill="currentColor" opacity=".3" />
    {/* Pins top */}
    <line x1="5" y1="2" x2="5" y2="4" stroke="currentColor" strokeWidth="1" strokeLinecap="round" />
    <line x1="8" y1="2" x2="8" y2="4" stroke="currentColor" strokeWidth="1" strokeLinecap="round" />
    <line x1="11" y1="2" x2="11" y2="4" stroke="currentColor" strokeWidth="1" strokeLinecap="round" />
    {/* Pins bottom */}
    <line x1="5" y1="12" x2="5" y2="14" stroke="currentColor" strokeWidth="1" strokeLinecap="round" />
    <line x1="8" y1="12" x2="8" y2="14" stroke="currentColor" strokeWidth="1" strokeLinecap="round" />
    <line x1="11" y1="12" x2="11" y2="14" stroke="currentColor" strokeWidth="1" strokeLinecap="round" />
  </svg>
);

export const IconModel = (p) => (
  <svg viewBox="0 0 16 16" fill="none" {...p}>
    {/* Neural network connections */}
    <circle cx="4" cy="4" r="1.6" fill="currentColor" opacity=".55" />
    <circle cx="12" cy="4" r="1.6" fill="currentColor" opacity=".8" />
    <circle cx="4" cy="12" r="1.6" fill="currentColor" opacity=".4" />
    <circle cx="12" cy="12" r="1.6" fill="currentColor" opacity=".65" />
    {/* Edges */}
    <line x1="5.6" y1="4" x2="10.4" y2="4" stroke="currentColor" strokeWidth=".6" opacity=".3" />
    <line x1="5.6" y1="12" x2="10.4" y2="12" stroke="currentColor" strokeWidth=".6" opacity=".2" />
    <line x1="4" y1="5.6" x2="4" y2="10.4" stroke="currentColor" strokeWidth=".6" opacity=".25" />
    <line x1="12" y1="5.6" x2="12" y2="10.4" stroke="currentColor" strokeWidth=".6" opacity=".3" />
    {/* Cross edges */}
    <line x1="5.2" y1="5.2" x2="10.8" y2="10.8" stroke="currentColor" strokeWidth=".4" opacity=".15" />
    <line x1="10.8" y1="5.2" x2="5.2" y2="10.8" stroke="currentColor" strokeWidth=".4" opacity=".15" />
    <circle cx="8" cy="8" r="1.2" fill="currentColor" opacity=".25" />
  </svg>
);

export const IconChevronRight = (p) => (
  <svg viewBox="0 0 16 16" fill="none" {...p}>
    <polyline points="6 3 12 8 6 13" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);
