import { createContext, useContext, useState, type ReactNode } from "react";

export type TaskType = "construction" | "disaster" | null;
export type DetectMode = "image" | "batch" | "video";

export interface SessionStats {
  images: number;
  videos: number;
  detections: number;
  totalTime: number;
  runs: number;
}

interface AppState {
  task: TaskType;
  setTask: (task: TaskType) => void;
  sidebarCollapsed: boolean;
  setSidebarCollapsed: (collapsed: boolean) => void;
  rightPanelOpen: boolean;
  setRightPanelOpen: (open: boolean) => void;
  model: string;
  setModel: (model: string) => void;
  currentMode: DetectMode;
  setCurrentMode: (mode: DetectMode) => void;
  sessionStats: SessionStats;
  addSessionResult: (result: {
    mode: string;
    count: number;
    time: number;
    batchFiles?: number;
  }) => void;
}

const AppContext = createContext<AppState | undefined>(undefined);

export function AppProvider({ children }: { children: ReactNode }) {
  const [task, setTask] = useState<TaskType>(null);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [rightPanelOpen, setRightPanelOpen] = useState(false);
  const [model, setModel] = useState("YOLO11m-seg");
  const [currentMode, setCurrentMode] = useState<DetectMode>("image");
  const [sessionStats, setSessionStats] = useState<SessionStats>({
    images: 0,
    videos: 0,
    detections: 0,
    totalTime: 0,
    runs: 0,
  });

  const addSessionResult = (result: {
    mode: string;
    count: number;
    time: number;
    batchFiles?: number;
  }) => {
    setSessionStats((prev) => ({
      images:
        prev.images +
        (result.mode === "image"
          ? 1
          : result.mode === "batch"
            ? (result.batchFiles ?? 0)
            : 0),
      videos: prev.videos + (result.mode === "video" ? 1 : 0),
      detections: prev.detections + result.count,
      totalTime: prev.totalTime + result.time,
      runs: prev.runs + 1,
    }));
  };

  return (
    <AppContext.Provider
      value={{
        task,
        setTask,
        sidebarCollapsed,
        setSidebarCollapsed,
        rightPanelOpen,
        setRightPanelOpen,
        model,
        setModel,
        currentMode,
        setCurrentMode,
        sessionStats,
        addSessionResult,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useAppContext() {
  const context = useContext(AppContext);
  if (context === undefined) {
    throw new Error("useAppContext must be used within an AppProvider");
  }
  return context;
}
