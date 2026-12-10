import { NavLink } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import {
  BarChart3,
  CarFront,
  Clock,
  CreditCard,
  IndianRupee,
  LayoutDashboard,
  LogIn,
  LogOut,
  ParkingSquare,
  Settings,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

const MAIN_NAV = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard },
  { to: "/slots", label: "Parking Slots", icon: ParkingSquare },
  { to: "/entry", label: "Vehicle Entry", icon: LogIn },
  { to: "/exit", label: "Vehicle Exit", icon: LogOut },
  { to: "/payments", label: "Payments", icon: CreditCard },
  { to: "/history", label: "Parking History", icon: Clock },
  { to: "/rates", label: "Rates", icon: IndianRupee },
  { to: "/reports", label: "Reports", icon: BarChart3 },
];

interface SidebarProps {
  collapsed: boolean;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export function Sidebar({
  collapsed,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const renderNavContent = (isCollapsed: boolean) => (
    <div className="flex h-full flex-col justify-between bg-gradient-to-b from-[#063B2B] to-[#0B5138] text-white">
      <div>
        {/* Brand */}
        <div
          className={cn(
            "flex items-center gap-3 px-4 py-5",
            isCollapsed && "justify-center px-2"
          )}
        >
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#15803D] text-lg font-extrabold text-white shadow-md">
            P
          </div>
          {!isCollapsed && (
            <div className="min-w-0 leading-tight">
              <p className="truncate text-sm font-bold tracking-tight text-white">
                Parking
              </p>
              <p className="truncate text-xs font-medium text-emerald-100/85">
                Management System
              </p>
            </div>
          )}
        </div>

        {/* Main navigation */}
        <nav aria-label="Primary Navigation" className="mt-2 space-y-1 px-3">
          {MAIN_NAV.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === "/"}
                onClick={onCloseMobile}
                title={isCollapsed ? item.label : undefined}
                className={({ isActive }) =>
                  cn(
                    "group flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-all duration-150",
                    isCollapsed && "justify-center px-2.5",
                    isActive
                      ? "bg-[#15803D] text-white shadow-sm hover:bg-[#16A34A]"
                      : "text-emerald-100/85 hover:bg-white/10 hover:text-white"
                  )
                }
              >
                <Icon className="h-[18px] w-[18px] shrink-0 transition-transform duration-150 group-hover:scale-105" />
                {!isCollapsed && <span className="truncate">{item.label}</span>}
              </NavLink>
            );
          })}
        </nav>

        {/* Secondary navigation */}
        <div className="mt-5 border-t border-white/10 px-3 pt-4 space-y-1">
          <NavLink
            to="/settings"
            onClick={onCloseMobile}
            title={isCollapsed ? "Settings" : undefined}
            className={({ isActive }) =>
              cn(
                "group flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-all duration-150",
                isCollapsed && "justify-center px-2.5",
                isActive
                  ? "bg-[#15803D] text-white shadow-sm hover:bg-[#16A34A]"
                  : "text-emerald-100/85 hover:bg-white/10 hover:text-white"
              )
            }
          >
            <Settings className="h-[18px] w-[18px] shrink-0" />
            {!isCollapsed && <span>Settings</span>}
          </NavLink>

          <button
            type="button"
            title={isCollapsed ? "Logout" : undefined}
            onClick={() =>
              toast.info("Local admin session active. No login required in this mode.")
            }
            className={cn(
              "flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium text-emerald-100/85 transition-all duration-150 hover:bg-white/10 hover:text-white",
              isCollapsed && "justify-center px-2.5"
            )}
          >
            <LogOut className="h-[18px] w-[18px] shrink-0" />
            {!isCollapsed && <span>Logout</span>}
          </button>
        </div>
      </div>

      {/* Bottom decorative parking gate motif (hidden when collapsed) */}
      {!isCollapsed && (
        <div
          aria-hidden="true"
          className="pointer-events-none relative mx-3 mb-4 overflow-hidden rounded-2xl border border-white/10 bg-gradient-to-t from-[#04291E] to-[#0B5138] p-3.5"
        >
          <div className="flex items-end justify-between">
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#15803D] text-white shadow">
                <CarFront className="h-4 w-4" />
              </div>
              <div className="leading-tight">
                <p className="text-[11px] font-semibold text-white">Smart Gate</p>
                <p className="text-[10px] text-emerald-100/80">Auto Slot Control</p>
              </div>
            </div>
            <div className="flex flex-col items-end">
              <span className="inline-flex h-5 w-5 items-center justify-center rounded bg-[#15803D] text-[10px] font-bold text-white">
                P
              </span>
              <div className="mt-1 h-1 w-10 rounded-full bg-gradient-to-r from-rose-500 via-white to-rose-500 opacity-85" />
            </div>
          </div>
        </div>
      )}
    </div>
  );

  return (
    <>
      {/* Desktop Sidebar */}
      <aside
        className={cn(
          "hidden shrink-0 transition-all duration-200 lg:block",
          collapsed ? "w-[76px]" : "w-64"
        )}
      >
        <div className="sticky top-0 h-screen">{renderNavContent(collapsed)}</div>
      </aside>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <div className="fixed inset-0 z-50 flex lg:hidden">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={onCloseMobile}
              className="fixed inset-0 bg-slate-900/50 backdrop-blur-[1px]"
            />
            <motion.div
              initial={{ x: -272 }}
              animate={{ x: 0 }}
              exit={{ x: -272 }}
              transition={{ type: "spring", stiffness: 320, damping: 32 }}
              className="relative z-10 h-full w-64 shadow-2xl"
            >
              <button
                type="button"
                onClick={onCloseMobile}
                aria-label="Close navigation menu"
                className="absolute right-3 top-4 rounded-lg p-1.5 text-emerald-100/85 hover:bg-white/10 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
              {renderNavContent(false)}
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
