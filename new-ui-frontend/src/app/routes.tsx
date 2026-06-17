import { createBrowserRouter, Outlet, Navigate } from "react-router";
import { AppProvider, useAppContext } from "./context/AppContext";
import { RootLayout } from "./components/layout/RootLayout";
import { DashboardView } from "./views/DashboardView";
import { DetectWorkspace } from "./views/DetectWorkspace";
import { HistoryView } from "./views/HistoryView";
import { ModelsView } from "./views/ModelsView";
import { ExportView } from "./views/ExportView";
import { AIAnalysisView } from "./views/AIAnalysisView";

function AppRoot() {
  const { task } = useAppContext();
  if (!task) return <RootLayout showBannerOnly />;
  return <RootLayout />;
}

export const router = createBrowserRouter([
  {
    path: "/",
    element: (
      <AppProvider>
        <AppRoot />
      </AppProvider>
    ),
    children: [
      { index: true, element: <Navigate to="/dashboard" replace /> },
      { path: "dashboard", element: <DashboardView /> },
      { path: "detect-image", element: <DetectWorkspace mode="image" /> },
      { path: "detect-batch", element: <DetectWorkspace mode="batch" /> },
      { path: "detect-video", element: <DetectWorkspace mode="video" /> },
      { path: "history", element: <HistoryView /> },
      { path: "models", element: <ModelsView /> },
      { path: "export", element: <ExportView /> },
      { path: "ai", element: <AIAnalysisView /> },
    ],
  },
]);
