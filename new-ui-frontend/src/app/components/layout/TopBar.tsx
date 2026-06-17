import {
  Layers,
  ChevronDown,
  Activity,
  User,
  PanelRightOpen,
  PanelRightClose,
} from "lucide-react";
import { useAppContext } from "../../context/AppContext";

export function TopBar() {
  const { task, rightPanelOpen, setRightPanelOpen, model, setModel } =
    useAppContext();

  return (
    <header className="h-14 shrink-0 flex items-center justify-between px-4 bg-white rounded-lg border-b-2 border-ink relative z-20">
      <div className="flex items-center gap-4">
        <div className="flex items-center gap-2 text-ink font-semibold tracking-wide">
          {/* Red accent logo square */}
          <div className="w-8 h-8 rounded-lg bg-accent flex items-center justify-center ">
            <Layers className="w-5 h-5 text-white" />
          </div>
          <span className="hidden sm:inline">MasterVision</span>
        </div>

        {task && (
          <div className="hidden md:flex items-center px-3 py-1 bg-paper border border-2 border-ink ml-4 rounded-lg">
            <span className="w-2 h-2 bg-emerald-400 mr-2 " />
            <span className="text-xs text-neutral-500 font-medium uppercase tracking-wider">
              {task === "construction" ? "施工区域" : "自然灾害"}
            </span>
          </div>
        )}
      </div>

      <div className="flex items-center gap-2 sm:gap-4">
        {/* Model Select */}
        <div className="relative group hidden sm:block">
          <button className="flex items-center gap-2 px-3 py-1.5 bg-paper hover:bg-neutral-100 border border-2 border-ink transition-colors text-sm text-neutral-500 rounded-lg">
            {model}
            <ChevronDown className="w-4 h-4 text-neutral-400" />
          </button>
          <div className="absolute right-0 top-full mt-1 w-40 bg-paper border border-2 border-ink  opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all pointer-events-none group-hover:pointer-events-auto rounded-lg">
            <button
              onClick={() => setModel("YOLO11m-seg")}
              className="w-full text-left px-4 py-2 text-sm text-neutral-500 hover:bg-neutral-100 hover:text-ink"
            >
              YOLO11m-seg
            </button>
            <button
              onClick={() => setModel("YOLO11l-seg")}
              className="w-full text-left px-4 py-2 text-sm text-neutral-500 hover:bg-neutral-100 hover:text-ink"
            >
              YOLO11l-seg
            </button>
          </div>
        </div>

        {/* System Health */}
        <div className="flex items-center gap-2 px-3 py-1.5 text-sm text-neutral-500 bg-paper border border-2 border-ink rounded-lg">
          <Activity className="w-4 h-4 text-accent-2" />
          <span className="hidden lg:inline">GPU: 42%</span>
        </div>

        {/* User */}
        <button className="w-8 h-8 bg-neutral-100 border border-2 border-ink flex items-center justify-center hover:bg-neutral-200 transition-colors">
          <User className="w-4 h-4 text-neutral-500" />
        </button>

        <div className="w-px h-6 bg-neutral-100/50 mx-1" />

        {/* Right Panel Toggle */}
        <button
          onClick={() => setRightPanelOpen(!rightPanelOpen)}
          className={`p-1.5 transition-colors ${
            rightPanelOpen
              ? "bg-accent/10 text-accent"
              : "text-neutral-400 hover:bg-neutral-100 hover:text-neutral-700"
          }`}
        >
          {rightPanelOpen ? (
            <PanelRightClose className="w-5 h-5" />
          ) : (
            <PanelRightOpen className="w-5 h-5" />
          )}
        </button>
      </div>
    </header>
  );
}
