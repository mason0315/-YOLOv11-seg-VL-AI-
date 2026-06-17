import {
  LayoutDashboard,
  Image,
  Copy,
  Video,
  BrainCircuit,
  History,
  Cpu,
  Download,
  Wifi,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { NavLink } from "react-router";
import { useAppContext } from "../../context/AppContext";
import { useRef } from "react";
import { cn } from "../../../lib/utils";
import { useMagnetic } from "../../../lib/effects";

export function Sidebar() {
  const { sidebarCollapsed, setSidebarCollapsed } = useAppContext();
  const collapseBtnRef = useRef<HTMLButtonElement>(null);
  useMagnetic(collapseBtnRef);

  return (
    <aside
      className={cn(
        "flex flex-col bg-white rounded-lg border-r-2 border-ink transition-all duration-300 relative",
        sidebarCollapsed ? "w-16" : "w-64",
      )}
    >
      {/* Left-side accent line — red instead of indigo */}
      <div className="absolute left-0 top-0 bottom-0 w-px bg-gradient-to-b from-transparent via-accent/30 to-transparent pointer-events-none" />
      <div className="absolute left-1 top-0 bottom-0 w-px bg-gradient-to-b from-transparent via-accent/10 to-transparent pointer-events-none" />
      <div className="flex-1 overflow-y-auto py-4 scrollbar-hide">
        <NavGroup title="检测任务" collapsed={sidebarCollapsed}>
          <NavItem
            to="/dashboard"
            icon={<LayoutDashboard />}
            label="仪表盘"
            collapsed={sidebarCollapsed}
            highlight
          />
          <NavItem
            to="/detect-image"
            icon={<Image />}
            label="图像检测"
            collapsed={sidebarCollapsed}
          />
          <NavItem
            to="/detect-batch"
            icon={<Copy />}
            label="批量检测"
            collapsed={sidebarCollapsed}
          />
          <NavItem
            to="/detect-video"
            icon={<Video />}
            label="视频检测"
            collapsed={sidebarCollapsed}
          />
        </NavGroup>

        <NavGroup title="分析与数据" collapsed={sidebarCollapsed}>
          <NavItem
            to="/ai"
            icon={<BrainCircuit />}
            label="AI 智能分析"
            collapsed={sidebarCollapsed}
          />
          <NavItem
            to="/history"
            icon={<History />}
            label="检测历史"
            collapsed={sidebarCollapsed}
          />
          <NavItem
            to="/models"
            icon={<Cpu />}
            label="模型信息"
            collapsed={sidebarCollapsed}
          />
          <NavItem
            to="/export"
            icon={<Download />}
            label="数据导出"
            collapsed={sidebarCollapsed}
          />
        </NavGroup>
      </div>

      <div className="p-4 border-t-2 border-2 border-ink flex items-center justify-between">
        {!sidebarCollapsed && (
          <div className="flex items-center gap-2 text-xs text-neutral-400">
            <Wifi className="w-4 h-4 text-accent-2" />
            <span>引擎在线</span>
          </div>
        )}
        {sidebarCollapsed && (
          <div
            className="w-full flex justify-center text-accent-2"
            title="引擎在线"
          >
            <Wifi className="w-4 h-4" />
          </div>
        )}
      </div>

      {/* Collapse Toggle */}
      <button
        ref={collapseBtnRef}
        onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
        className="absolute -right-3 top-6 w-6 h-6 bg-neutral-100 border border-2 border-ink rounded-lg flex items-center justify-center text-neutral-400 hover:text-neutral-700 hover:bg-neutral-200 transition-colors z-10 "
      >
        {sidebarCollapsed ? (
          <ChevronRight className="w-3 h-3" />
        ) : (
          <ChevronLeft className="w-3 h-3" />
        )}
      </button>
    </aside>
  );
}

function NavGroup({
  title,
  children,
  collapsed,
}: {
  title: string;
  children: React.ReactNode;
  collapsed: boolean;
}) {
  return (
    <div className="mb-6 px-3">
      {!collapsed && (
        <h4 className="px-3 mb-2 text-[11px] font-semibold text-neutral-400 uppercase tracking-wider">
          {title}
        </h4>
      )}
      <nav className="space-y-0.5">{children}</nav>
    </div>
  );
}

function NavItem({
  to,
  icon,
  label,
  collapsed,
  highlight,
}: {
  to: string;
  icon: React.ReactNode;
  label: string;
  collapsed: boolean;
  highlight?: boolean;
}) {
  return (
    <NavLink
      to={to}
      className={({ isActive }) =>
        cn(
          "flex items-center gap-3 px-3 py-2 rounded-lg transition-colors group relative border border-transparent",
          isActive
            ? "bg-accent/10 text-accent border-accent/20"
            : "text-neutral-400 hover:bg-neutral-100 hover:text-neutral-700",
        )
      }
      title={collapsed ? label : undefined}
    >
      {({ isActive }) => (
        <>
          {isActive && (
            <div className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-5 bg-accent rounded-lg" />
          )}
          <div
            className={cn(
              "w-5 h-5 flex items-center justify-center",
              highlight &&
                isActive &&
                "text-accent drop-shadow-[0_0_8px_rgba(230,57,70,0.8)]",
            )}
          >
            {icon}
          </div>
          {!collapsed && <span className="text-sm font-medium">{label}</span>}
        </>
      )}
    </NavLink>
  );
}
