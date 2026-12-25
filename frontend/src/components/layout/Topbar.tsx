import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import {
  CalendarClock,
  ChevronDown,
  ChevronRight,
  Home,
  LogOut,
  Menu,
  Wifi,
  WifiOff,
} from "lucide-react";
import { toast } from "sonner";
import { parkingApi } from "@/api/client";
import { useAuth } from "@/context/AuthContext";
import { scalePop } from "@/lib/motion";
import { cn } from "@/lib/utils";

const ROUTE_TITLES: Record<string, string> = {
  "/": "Dashboard",
  "/slots": "Parking Slots",
  "/entry": "Vehicle Entry",
  "/exit": "Vehicle Exit",
  "/charges": "Parking Charges",
};

interface TopbarProps {
  onToggleSidebar: () => void;
  onOpenMobileMenu: () => void;
}

export function Topbar({ onToggleSidebar, onOpenMobileMenu }: TopbarProps) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { admin, logout } = useAuth();
  const [backendOnline, setBackendOnline] = useState<boolean | null>(null);
  const [now, setNow] = useState<Date>(() => new Date());
  const [profileOpen, setProfileOpen] = useState(false);
  const profileRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!profileOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setProfileOpen(false);
    };
    const onClickOutside = (e: MouseEvent) => {
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setProfileOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("mousedown", onClickOutside);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("mousedown", onClickOutside);
    };
  }, [profileOpen]);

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

  const initials = (admin?.full_name || "PA")
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");

  const handleLogout = async () => {
    setProfileOpen(false);
    await logout();
    toast.success("Signed out successfully.");
    navigate("/login", { replace: true });
  };

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/75 bg-white/80 backdrop-blur-md">
      <div className="flex h-16 items-center justify-between gap-4 px-4 sm:px-6">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Open navigation menu"
            className="rounded-xl p-2 text-slate-600 transition-colors hover:bg-slate-100 lg:hidden"
          >
            <Menu className="h-5 w-5" />
          </button>

          <button
            type="button"
            onClick={onToggleSidebar}
            aria-label="Toggle sidebar"
            className="hidden rounded-xl p-2 text-slate-600 transition-colors hover:bg-slate-100 lg:inline-flex"
          >
            <Menu className="h-5 w-5" />
          </button>

          <div className="hidden items-center gap-2 sm:flex">
            <Home className="h-4 w-4 text-slate-400" />
            <span className="text-xs font-medium text-slate-500">
              Parking Management
            </span>
            <ChevronRight className="h-3.5 w-3.5 text-slate-300" />
            <h1 className="text-sm font-semibold text-slate-900">{pageTitle}</h1>
          </div>
        </div>

        <div className="flex items-center gap-3 sm:gap-4">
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

          <div className="hidden items-center gap-1.5 text-xs font-medium text-slate-500 md:flex">
            <CalendarClock className="h-4 w-4 text-slate-400" />
            <span>{formattedClock}</span>
          </div>

          <div className="relative" ref={profileRef}>
            <button
              type="button"
              onClick={() => setProfileOpen((v) => !v)}
              aria-expanded={profileOpen}
              aria-label="Admin profile menu"
              className="flex items-center gap-1.5 rounded-full p-0.5 transition-colors hover:bg-slate-100"
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-[#0D224A] to-[#1D4ED8] text-xs font-bold text-white shadow-xs">
                {initials || "PA"}
              </span>
              <ChevronDown
                className={cn(
                  "hidden h-3.5 w-3.5 text-slate-500 transition-transform duration-150 sm:block",
                  profileOpen && "rotate-180"
                )}
              />
            </button>

            <AnimatePresence>
              {profileOpen && (
                <motion.div
                  variants={scalePop}
                  initial="hidden"
                  animate="visible"
                  exit="exit"
                  className="absolute right-0 mt-2 w-56 origin-top-right rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg"
                >
                  <div className="border-b border-slate-100 px-3 py-2">
                    <p className="truncate text-xs font-semibold text-slate-900">
                      {admin?.full_name ?? "Parking Administrator"}
                    </p>
                    <p className="truncate text-[11px] text-slate-500">
                      {admin?.email ?? "Admin Session"}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="mt-1 flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-rose-700 transition-colors hover:bg-rose-50"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    Logout
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>
    </header>
  );
}
