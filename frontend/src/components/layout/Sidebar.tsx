import { NavLink } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import {
  BarChart3,
  Car,
  CarFront,
  CreditCard,
  Home,
  LogOut,
  ReceiptText,
  Settings,
  Tag,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { SidebarParkingIllustration } from "@/components/layout/SidebarParkingIllustration";
import { cn } from "@/lib/utils";

const MAIN_NAV = [
  { to: "/", label: "Dashboard", icon: Home },
  { to: "/slots", label: "Parking Slots", icon: Car },
  { to: "/entry", label: "Vehicle Entry", icon: CarFront },
  { to: "/exit", label: "Vehicle Exit", icon: LogOut },
  { to: "/payments", label: "Payments", icon: CreditCard },
  { to: "/history", label: "Parking History", icon: Tag },
  { to: "/rates", label: "Rates", icon: ReceiptText },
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
    <div className="flex h-full flex-col justify-between overflow-y-auto bg-gradient-to-b from-[#091D42] via-[#0D2757] to-[#102E63] text-white">
      <div className="shrink-0">
        {/* Brand Logo & App Name */}
        <div
          className={cn(
            "flex items-center gap-3 px-5 pb-3 pt-4",
            isCollapsed && "justify-center px-2"
          )}
        >
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#1A74FF] to-[#125BE0] text-white shadow-[0_6px_16px_-4px_rgba(18,101,245,0.55)]">
            <svg
              viewBox="0 0 36 36"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              className="h-7 w-7"
              aria-hidden="true"
            >
              {/* Outer rounded parking bay arch */}
              <path
                d="M7 27V12.5C7 9.46243 9.46243 7 12.5 7H23.5C26.5376 7 29 9.46243 29 12.5V27"
                stroke="white"
                strokeOpacity="0.45"
                strokeWidth="2.2"
                strokeLinecap="round"
              />
              {/* Stylized P + car roofline */}
              <path
                d="M14 25V12.5H19.5C21.9853 12.5 24 14.2909 24 16.5C24 18.7091 21.9853 20.5 19.5 20.5H14"
                stroke="white"
                strokeWidth="3.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {/* Subtle road / bay indicator dot */}
              <circle cx="24" cy="25" r="2" fill="#93C5FD" />
            </svg>
          </div>
          {!isCollapsed && (
            <div className="min-w-0 leading-[1.2]">
              <p className="text-[15px] font-bold tracking-tight text-white">
                Parking
                <br />
                Management
                <br />
                System
              </p>
            </div>
          )}
        </div>

        {/* Primary Navigation */}
        <nav aria-label="Primary Navigation" className="mt-1 space-y-0.5 px-3">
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
                    "group flex items-center gap-3 rounded-xl px-3.5 py-2 text-[13.5px] font-medium transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-300",
                    isCollapsed && "justify-center px-2.5",
                    isActive
                      ? "bg-gradient-to-r from-[#1265F5] to-[#1D74FF] text-white shadow-[0_6px_18px_-4px_rgba(18,101,245,0.6)]"
                      : "text-[#DCE8FF] hover:bg-white/10 hover:text-white"
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    <Icon
                      className={cn(
                        "h-[18px] w-[18px] shrink-0 transition-transform duration-150 group-hover:scale-105",
                        isActive ? "text-white" : "text-[#B6CEFA]"
                      )}
                    />
                    {!isCollapsed && (
                      <span className="truncate">{item.label}</span>
                    )}
                  </>
                )}
              </NavLink>
            );
          })}
        </nav>

        {/* Divider + Secondary Navigation */}
        <div className="mx-4 my-2 border-t border-white/15" />

        <div className="space-y-0.5 px-3">
          <NavLink
            to="/settings"
            onClick={onCloseMobile}
            title={isCollapsed ? "Settings" : undefined}
            className={({ isActive }) =>
              cn(
                "group flex items-center gap-3 rounded-xl px-3.5 py-2 text-[13.5px] font-medium transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-300",
                isCollapsed && "justify-center px-2.5",
                isActive
                  ? "bg-gradient-to-r from-[#1265F5] to-[#1D74FF] text-white shadow-[0_6px_18px_-4px_rgba(18,101,245,0.6)]"
                  : "text-[#DCE8FF] hover:bg-white/10 hover:text-white"
              )
            }
          >
            {({ isActive }) => (
              <>
                <Settings
                  className={cn(
                    "h-[18px] w-[18px] shrink-0 transition-transform duration-150 group-hover:scale-105",
                    isActive ? "text-white" : "text-[#B6CEFA]"
                  )}
                />
                {!isCollapsed && <span>Settings</span>}
              </>
            )}
          </NavLink>

          <button
            type="button"
            title={isCollapsed ? "Logout" : undefined}
            onClick={() =>
              toast.info("Local admin session active. No login required in this mode.")
            }
            className={cn(
              "group flex w-full items-center gap-3 rounded-xl px-3.5 py-2 text-[13.5px] font-medium text-[#DCE8FF] transition-all duration-150 hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-300",
              isCollapsed && "justify-center px-2.5"
            )}
          >
            <LogOut className="h-[18px] w-[18px] shrink-0 text-[#B6CEFA] transition-transform duration-150 group-hover:scale-105" />
            {!isCollapsed && <span>Logout</span>}
          </button>
        </div>
      </div>

      {/* Bottom Parking Gate Illustration (hidden when collapsed) */}
      {!isCollapsed && <SidebarParkingIllustration />}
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
                className="absolute right-3 top-4 z-10 rounded-lg p-1.5 text-[#B6CEFA] hover:bg-white/10 hover:text-white"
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
