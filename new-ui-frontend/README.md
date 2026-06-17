# MasterVision New UI Frontend

基于 macOS 毛玻璃设计风格的新前端模块，连接现有后端 API。

## 技术栈

- **框架**: React 19 + TypeScript
- **构建**: Vite 6
- **样式**: Tailwind CSS v4 + macOS Vibrancy 设计系统
- **UI库**: shadcn/ui (基于 Radix UI 原语)
- **动画**: Motion (framer-motion)
- **图表**: Recharts
- **HTTP**: Axios
- **路由**: React Router v7
- **图标**: Lucide React

## 设计特性

- macOS 风格毛玻璃效果 (高斯模糊 + 半透明)
- 深色主题，专注视觉分析体验
- 响应式布局 (侧边栏 + 主内容区 + 浮动面板)
- 平滑动画与过渡

## 快速开始

```bash
# 确保后端在 :8000 运行
# 然后：
npm install
npm run dev
# 访问 http://localhost:4000
```

## 项目结构

```
new-ui-frontend/
├── src/
│   ├── app/
│   │   ├── App.tsx                  # 根组件
│   │   ├── routes.tsx               # 路由配置
│   │   ├── context/AppContext.tsx    # 全局状态
│   │   ├── components/
│   │   │   ├── ui/                  # shadcn/ui 原语
│   │   │   ├── layout/              # 布局组件
│   │   │   ├── shared/              # 共享组件
│   │   │   └── detection/           # 检测相关组件
│   │   └── views/                   # 页面视图
│   │       ├── DashboardView.tsx    # 仪表盘
│   │       ├── DetectWorkspace.tsx  # 检测工作区
│   │       ├── HistoryView.tsx      # 历史记录
│   │       ├── ModelsView.tsx       # 模型管理
│   │       ├── ExportView.tsx       # 数据导出
│   │       └── AIAnalysisView.tsx   # AI 分析
│   ├── hooks/                       # 自定义 Hooks
│   ├── lib/
│   │   ├── api.ts                   # API 客户端
│   │   ├── constants.ts             # 常量定义
│   │   └── utils.ts                 # 工具函数
│   └── styles/                      # macOS Vibrancy 样式
```

## 后端 API 代理

所有 `/api/*` 请求通过 Vite 代理转发到 `http://localhost:8000`，支持：

- 健康检查
- 施工检测/自然灾害检测
- 图像/批量/视频三种检测模式
- AI 分析 (质量、风险、对话)
- 模型信息查询
- 视频检测进度轮询
