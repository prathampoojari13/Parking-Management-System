import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  Bell,
  CalendarClock,
  ChevronDown,
  Menu,
  Settings,
  Wifi,
  WifiOff,
} from "lucide-react";
import { parkingApi } from "@/api/client";
import { cn } from "@/lib/utils";

const ROUTE_TITLES: Record<string, string> = {
  "/": "Dashboard",
  "/slots": "Parking Slots",
  "/entry": "Vehicle Entry",
  "/exit": "Vehicle Exit",
  "/payments": "Payments",
  "/history": "Parking History",
  "/rates": "Parking Rates",
  "/reports": "Reports",
  "/settings": "Settings",
};

interface TopbarProps {
  onToggleSidebar: () => void;
  onOpenMobileMenu: () => void;
}

export function Topbar({ onToggleSidebar, onOpenMobileMenu }: TopbarProps) {
  const { pathname } = useLocation();
  const [backendOnline, setBackendOnline] = useState<boolean | null>(null);
  const [now, setNow] = useState<Date>(() => new Date());
  const [profileOpen, setProfileOpen] = useState(false);

  const pageTitle = ROUTE_TITLES[pathname] ?? "Parking Management";

  useEffect(() => {
    let active = true;
    const checkHealth = async () => {
      try {
        const res = await parkingApi.getHealth();
        if (active) setBackendOnline(res.status === "ok");
      } catch {
        if (active) setBackendOnline(false);
      }
    };
    checkHealth();
    const timer = setInterval(checkHealth, 30000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, []);

  useEffect(() => {
    const clock = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(clock);
  }, []);

  const formattedClock = now.toLocaleString("en-IN", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/95 backdrop-blur-sm">
      <div className="flex h-16 items-center justify-between gap-4 px-4 sm:px-6">
        <div className="flex items-center gap-3">
          {/* Mobile menu button */}
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Open navigation menu"
            className="rounded-xl p-2 text-slate-600 transition-colors hover:bg-slate-100 lg:hidden"
          >
            <Menu className="h-5 w-5" />
          </button>

          {/* Desktop collapse button */}
          <button
            type="button"
            onClick={onToggleSidebar}
            aria-label="Toggle sidebar"
            className="hidden rounded-xl p-2 text-slate-600 transition-colors hover:bg-slate-100 lg:inline-flex"
          >
            <Menu className="h-5 w-5" />
          </button>

          <div className="hidden sm:block">
            <h1 className="text-sm font-semibold text-slate-800">{pageTitle}</h1>
          </div>
        </div>

        <div className="flex items-center gap-3 sm:gap-4">
          {/* Real Backend Connectivity Indicator */}
          <div
            role="status"
            aria-live="polite"
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium",
              backendOnline === true &&
                "border-emerald-200 bg-emerald-50 text-emerald-700",
              backendOnline === false &&
                "border-rose-200 bg-rose-50 text-rose-700",
              backendOnline === null &&
                "border-slate-200 bg-slate-50 text-slate-500"
            )}
          >
            {backendOnline === true ? (
              <>
                <span className="h-2 w-2 rounded-full bg-emerald-500" />
                <Wifi className="hidden h-3.5 w-3.5 sm:inline" />
                <span>System Online</span>
              </>
            ) : backendOnline === false ? (
              <>
                <span className="h-2 w-2 rounded-full bg-rose-500" />
                <WifiOff className="hidden h-3.5 w-3.5 sm:inline" />
                <span>Backend Offline</span>
              </>
            ) : (
              <>
                <span className="h-2 w-2 animate-pulse rounded-full bg-slate-400" />
                <span>Checking...</span>
              </>
            )}
          </div>

          {/* Current Date & Time */}
          <div className="hidden items-center gap-1.5 text-xs font-medium text-slate-500 md:flex">
            <CalendarClock className="h-4 w-4 text-slate-400" />
            <span>{formattedClock}</span>
          </div>

          {/* Notification indicator */}
          <Link
            to="/payments"
            aria-label="View payments and notifications"
            className="relative rounded-xl p-2 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800"
          >
            <Bell className="h-4 w-4" />
          </Link>

          {/* Profile Menu */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setProfileOpen((v) => !v)}
              aria-expanded={profileOpen}
              aria-label="Admin profile menu"
              className="flex items-center gap-1.5 rounded-full p-0.5 transition-colors hover:bg-slate-100"
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#0D224A] text-xs font-bold text-white">
                PJ
              </span>
              <ChevronDown className="hidden h-3.5 w-3.5 text-slate-500 sm:block" />
            </button>

            {profileOpen && (
              <div
                onMouseLeave={() => setProfileOpen(false)}
                className="absolute right-0 mt-2 w-48 rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg"
              >
                <div className="border-b border-slate-100 px-3 py-2">
                  <p className="text-xs font-semibold text-slate-900">
                    Parking Admin
                  </p>
                  <p className="text-[11px] text-slate-500">CCA Project Console</p>
                </div>
                <Link
                  to="/settings"
                  onClick={() => setProfileOpen(false)}
                  className="mt-1 flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100"
                >
                  <Settings className="h-3.5 w-3.5" />
                  Settings
                </Link>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
