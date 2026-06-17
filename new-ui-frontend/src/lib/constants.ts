/** Backend task types */
export const TASKS = {
  CONSTRUCTION: 'construction',
  DISASTER: 'disaster',
} as const

export type TaskType = (typeof TASKS)[keyof typeof TASKS] | null

/** Detection modes */
export const DETECT_MODES = {
  IMAGE: 'image',
  BATCH: 'batch',
  VIDEO: 'video',
} as const

export type DetectMode = (typeof DETECT_MODES)[keyof typeof DETECT_MODES]

/** Default detection parameters */
export const DEFAULT_CONF = 0.5
export const DEFAULT_IOU = 0.7

/** Class names for each task */
export const CLASS_NAMES: Record<string, string[]> = {
  construction: ['construction_area'],
  disaster: ['landslide', 'flood', 'snow', 'fire', 'burnt_land', 'debris_flow'],
}

/** Class hex colors for each task */
export const CLASS_HEX_COLORS: Record<string, Record<string, string>> = {
  construction: { construction_area: '#FFD700' },
  disaster: {
    landslide: '#8B4513',
    flood: '#1E90FF',
    snow: '#FFFAFA',
    fire: '#FF4500',
    burnt_land: '#696969',
    debris_flow: '#A0522D',
  },
}

/** macOS Vibrancy accent colors */
export const MV_COLORS = {
  accent: '#0a84ff',
  accent2: '#30d158',
  accent3: '#ff9f0a',
  accent4: '#ff453a',
  primary: '#3a3a3c',
  secondary: '#1c1c1e',
  surface: '#3a3a3c',
  border: 'rgba(255, 255, 255, 0.08)',
  text: 'rgba(255, 255, 255, 0.95)',
  textSecondary: 'rgba(255, 255, 255, 0.7)',
  textMuted: 'rgba(255, 255, 255, 0.4)',
}

/** Nav items */
export interface NavItem {
  path: string
  label: string
  icon: string
  group: string
}
export const NAV_ITEMS: NavItem[] = [
  { path: '/dashboard', label: '仪表盘', icon: 'LayoutDashboard', group: 'detection' },
  { path: '/detect-image', label: '图像检测', icon: 'Image', group: 'detection' },
  { path: '/detect-batch', label: '批量检测', icon: 'Copy', group: 'detection' },
  { path: '/detect-video', label: '视频检测', icon: 'Video', group: 'detection' },
  { path: '/ai', label: 'AI 智能分析', icon: 'BrainCircuit', group: 'data' },
  { path: '/history', label: '检测历史', icon: 'History', group: 'data' },
  { path: '/models', label: '模型信息', icon: 'Cpu', group: 'data' },
  { path: '/export', label: '数据导出', icon: 'Download', group: 'data' },
]
