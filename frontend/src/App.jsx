import React, { useEffect, useRef, useCallback, useState, useMemo } from 'react';
import { useDetection } from './hooks/useDetection';
import Header from './components/Header';
import LeftSidebar from './components/Layout/LeftSidebar';
import Sidebar from './components/Layout/Sidebar';
import ImageUploader from './components/Uploader/ImageUploader';
import BatchUploader from './components/Uploader/BatchUploader';
import VideoUploader from './components/Uploader/VideoUploader';
import ThresholdSlider from './components/Controls/ThresholdSlider';
import DetectButton from './components/Controls/DetectButton';
import ResultPanel from './components/Results/ResultPanel';
import LoadingSpinner from './components/Common/LoadingSpinner';
import ErrorAlert from './components/Common/ErrorAlert';
import HistoryView from './components/Views/HistoryView';
import ModelsView from './components/Views/ModelsView';
import DashboardView from './components/Views/DashboardView';
import ExportView from './components/Views/ExportView';
import AIAnalysisView from './components/Views/AIAnalysisView';
import LandingPage from './components/LandingPage';

/* ── 保存检测历史到 localStorage ── */
function saveHistory(result, task, mode) {
  try {
    const raw = localStorage.getItem('detection_history');
    const list = raw ? JSON.parse(raw) : [];
    const count = result.count
      ?? result.summary?.total_detection_instances
      ?? result.aggregated_statistics?.total_detections
      ?? 0;
    list.unshift({
      task, mode,
      filename: result.filename || (result.video_info ? '视频' : '批量'),
      count,
      time: Date.now(),
    });
    if (list.length > 50) list.length = 50;
    localStorage.setItem('detection_history', JSON.stringify(list));
  } catch { /* ignore */ }
}


export default function App() {
  const { state, dispatch, detect } = useDetection();

  /* ── 引导页状态 ── */
  const [showLanding, setShowLanding] = useState(true);

  /* ── 视图状态 ── */
  const [currentView, setCurrentView] = useState('detect-image');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [lsbCollapsed, setLsbCollapsed] = useState(false);

  const toggleSidebar = useCallback(() => setSidebarOpen(v => !v), []);
  const toggleLsb = useCallback(() => setLsbCollapsed(v => !v), []);

  const setTask = useCallback(t => dispatch({ type: 'SET_TASK', payload: t }), [dispatch]);
  const setMode = useCallback(m => dispatch({ type: 'SET_MODE', payload: m }), [dispatch]);
  const setConf = useCallback(v => dispatch({ type: 'SET_CONF', payload: v }), [dispatch]);
  const setIou = useCallback(v => dispatch({ type: 'SET_IOU', payload: v }), [dispatch]);
  const handleFiles = useCallback(f => dispatch({ type: 'SET_FILES', payload: Array.isArray(f) ? f : [f] }), [dispatch]);
  const clearFiles = useCallback(() => dispatch({ type: 'CLEAR' }), [dispatch]);

  /* 左栏导航 → 同步 mode */
  const handleNavigate = useCallback((key) => {
    setCurrentView(key);
    if (key === 'detect-image') setMode('image');
    if (key === 'detect-batch') setMode('batch');
    if (key === 'detect-video') setMode('video');
  }, [setMode]);

  /* ── 会话统计 ── */
  const [sessionStats, setSessionStats] = useState({ images: 0, videos: 0, detections: 0, totalTime: 0, runs: 0 });

  useEffect(() => {
    if (state.results && !state.loading && !state.error) {
      const r = state.results;
      const mode = state.mode;
      const task = state.task;
      setSessionStats(prev => {
        const dCount = r.count ?? r.summary?.total_detection_instances ?? r.aggregated_statistics?.total_detections ?? 0;
        const time = r.inference_time_ms ?? r.total_inference_time_ms ?? 0;
        return {
          images: prev.images + (mode === 'image' ? 1 : mode === 'batch' ? (r.total_files || 0) : 0),
          videos: prev.videos + (mode === 'video' ? 1 : 0),
          detections: prev.detections + dCount,
          totalTime: prev.totalTime + time,
          runs: prev.runs + 1,
        };
      });
      saveHistory(r, task, mode);
    }
  }, [state.results]);

  const stats = useMemo(() => ({
    images: sessionStats.images,
    videos: sessionStats.videos,
    detections: sessionStats.detections,
    avgTime: sessionStats.runs > 0 ? Math.round(sessionStats.totalTime / sessionStats.runs) : 0,
  }), [sessionStats]);

  /* 检测视图是否是当前活跃的 */
  const isDetectView = currentView.startsWith('detect-');
  const mode = state.mode;

  /* ── 入场动画状态 ── */
  const [entering, setEntering] = useState(true);

  /* 引导页选择后触发 staggered 入场 */
  const handleLandingSelectWithAnim = useCallback((taskKey) => {
    dispatch({ type: 'SET_TASK', payload: taskKey });
    setShowLanding(false);
    setEntering(true);
    // 600ms 后清除入场状态（动画完成）
    setTimeout(() => setEntering(false), 800);
  }, [dispatch]);

  /* ── 引导页 ── */
  if (showLanding) {
    return <LandingPage onSelectTask={handleLandingSelectWithAnim} />;
  }

  return (
    <div className={entering ? 'app-entering' : ''}>
      <div id="bg-layer" />
      <Header task={state.task} onChangeTask={setTask} sidebarOpen={sidebarOpen} onToggleSidebar={toggleSidebar} />

      <div className="app-layout">
        {/* ── 左侧功能导航栏 ── */}
        <LeftSidebar current={currentView} onNavigate={handleNavigate} collapsed={lsbCollapsed} onToggleCollapse={toggleLsb} />

        {/* ── 主内容区 ── */}
        <div className={`app-main ${sidebarOpen ? 'sidebar-open' : ''} ${lsbCollapsed ? 'lsb-collapsed' : ''}`}>
          <div className="app-shell">

            {/* ========= 检测视图 ========= */}
            {isDetectView && !state.results && !state.loading && !state.error && (
              /* ── 无结果：居中 Hero 布局 ── */
              <div className="detect-hero">
                <div className="detect-hero-inner">
                  <div className="detect-hero-upload panel">
                    {mode === 'image' && (
                      <ImageUploader file={state.files[0]} preview={state.previews[0]} onFile={handleFiles} onClear={clearFiles} />
                    )}
                    {mode === 'batch' && (
                      <BatchUploader files={state.files} previews={state.previews} onFiles={handleFiles} onClear={clearFiles} />
                    )}
                    {mode === 'video' && (
                      <VideoUploader file={state.files[0]} preview={state.previews[0]} onFile={handleFiles} onClear={clearFiles} />
                    )}
                  </div>

                  <div className="detect-hero-controls">
                    <ThresholdSlider label="置信度阈值" value={state.conf} onChange={setConf} />
                    <ThresholdSlider label="IoU 阈值" value={state.iou} onChange={setIou} />
                    <DetectButton loading={state.loading} disabled={state.files.length === 0} onClick={detect} />
                    {state.files.length > 0 && (
                      <button className="btn-clear" onClick={clearFiles}>清除</button>
                    )}
                  </div>
                </div>
              </div>
            )}

            {isDetectView && (state.results || state.loading || state.error) && (
              /* ── 有结果/加载中/错误：紧凑工具栏 + 结果区 ── */
              <>
                <div className="detect-bar panel">
                  <div className="detect-bar-left">
                    {/* 模式指示 */}
                    <span className="detect-bar-mode">
                      {mode === 'image' ? '单图' : mode === 'batch' ? '批量' : '视频'}
                    </span>
                    {/* 文件信息 */}
                    {state.files[0] && (
                      <span className="detect-bar-file" title={state.files[0].name}>
                        {state.files[0].name.length > 30 ? state.files[0].name.slice(0, 28) + '...' : state.files[0].name}
                      </span>
                    )}
                    {/* 结果计数 */}
                    {state.results && (
                      <span className="detect-bar-count">
                        {state.results.count ?? state.results.summary?.total_detection_instances ?? state.results.aggregated_statistics?.total_detections ?? 0} 个实例
                      </span>
                    )}
                  </div>
                  <div className="detect-bar-right">
                    <ThresholdSlider label="置信度" value={state.conf} onChange={setConf} />
                    <ThresholdSlider label="IoU" value={state.iou} onChange={setIou} />
                    <DetectButton loading={state.loading} disabled={state.files.length === 0} onClick={detect} />
                    {state.files.length > 0 && (
                      <button className="btn-clear" onClick={clearFiles}>清除</button>
                    )}
                  </div>
                </div>

                {state.loading && (
                  <LoadingSpinner
                    text={mode === 'video' ? '视频逐帧分割中，请耐心等待...' : 'YOLOv11-seg 实例分割中...'}
                    subtext={state.files[0]?.name}
                  />
                )}

                {state.error && !state.loading && (
                  <ErrorAlert message="检测失败" detail={state.error} onRetry={detect} />
                )}

                {state.results && !state.loading && !state.error && (
                  <ResultPanel results={state.results} mode={mode} task={state.task} onNavigateToAI={() => setCurrentView('ai')} />
                )}
              </>
            )}

            {/* ========= 仪表盘 ========= */}
            {currentView === 'dashboard' && <DashboardView sessionStats={stats} onNavigate={handleNavigate} />}

            {/* ========= 历史记录视图 ========= */}
            {currentView === 'history' && <HistoryView />}

            {/* ========= 模型信息视图 ========= */}
            {currentView === 'models' && <ModelsView task={state.task} />}

            {/* ========= 数据导出 ========= */}
            {currentView === 'export' && <ExportView />}

            {/* ========= AI 多 Agent 分析 ========= */}
            {currentView === 'ai' && <AIAnalysisView task={state.task} results={state.results} mode={state.mode} />}
          </div>
        </div>

        {/* ── 右侧信息面板 ── */}
        <Sidebar open={sidebarOpen} onToggle={toggleSidebar} task={state.task} sessionStats={stats} conf={state.conf} onSetConf={setConf} />
      </div>
    </div>
  );
}
