import { Outlet } from "react-router";
import { TopBar } from "./TopBar";
import { Sidebar } from "./Sidebar";
import { RightFloatingPanel } from "./RightFloatingPanel";
import { LandingBanner } from "../shared/LandingBanner";

export function RootLayout({
  showBannerOnly = false,
}: {
  showBannerOnly?: boolean;
}) {
  if (showBannerOnly) {
    return (
      <div className="min-h-screen bg-paper rounded-lg text-ink flex items-center justify-center relative overflow-hidden grid-bg">
        <LandingBanner />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-paper rounded-lg text-ink flex flex-col overflow-hidden">
      <TopBar />
      <div className="flex flex-1 overflow-hidden">
        <Sidebar />
        <main className="flex-1 relative overflow-hidden bg-white rounded-lg border-t-2 border-l-2 border-ink flex flex-col">
          <Outlet />
        </main>
        <RightFloatingPanel />
      </div>
    </div>
  );
}
