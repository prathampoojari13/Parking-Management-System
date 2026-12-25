import { NavLink, useLocation, useNavigate } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import {
  Car,
  CarFront,
  Home,
  LogOut,
  ReceiptText,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { SidebarParkingIllustration } from "@/components/layout/SidebarParkingIllustration";
import { useAuth } from "@/context/AuthContext";
import { cn } from "@/lib/utils";

const MAIN_NAV = [
  { to: "/", label: "Dashboard", icon: Home },
  { to: "/slots", label: "Parking Slots", icon: Car },
  { to: "/entry", label: "Vehicle Entry", icon: CarFront },
  { to: "/exit", label: "Vehicle Exit", icon: LogOut },
  { to: "/charges", label: "Parking Charges", icon: ReceiptText },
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
  const { logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const handleLogout = async () => {
    onCloseMobile();
    await logout();
    toast.success("Signed out successfully.");
    navigate("/login", { replace: true });
  };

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
              <path
                d="M7 27V12.5C7 9.46243 9.46243 7 12.5 7H23.5C26.5376 7 29 9.46243 29 12.5V27"
                stroke="white"
                strokeOpacity="0.45"
                strokeWidth="2.2"
                strokeLinecap="round"
              />
              <path
                d="M14 25V12.5H19.5C21.9853 12.5 24 14.2909 24 16.5C24 18.7091 21.9853 20.5 19.5 20.5H14"
                stroke="white"
                strokeWidth="3.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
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
        <nav aria-label="Primary Navigation" className="mt-2 space-y-1 px-3">
          {MAIN_NAV.map((item) => {
            const Icon = item.icon;
            const isActive =
              item.to === "/"
                ? location.pathname === "/"
                : location.pathname.startsWith(item.to);
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === "/"}
                onClick={onCloseMobile}
                title={isCollapsed ? item.label : undefined}
                className={cn(
                  "group/nav relative flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-[14px] font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-300",
                  isCollapsed && "justify-center px-2.5",
                  isActive
                    ? "text-white"
                    : "text-[#DCE8FF] hover:bg-white/10 hover:text-white"
                )}
              >
                {isActive && (
                  <motion.span
                    layoutId={
                      isCollapsed ? "sidebarActivePillCollapsed" : "sidebarActivePill"
                    }
                    transition={{ type: "spring", stiffness: 360, damping: 32 }}
                    className="absolute inset-0 rounded-xl bg-gradient-to-r from-[#1265F5] to-[#1D74FF] shadow-[0_6px_18px_-4px_rgba(18,101,245,0.6)]"
                  />
                )}
                <Icon
                  className={cn(
                    "relative z-10 h-[18px] w-[18px] shrink-0 transition-transform duration-150 group-hover/nav:scale-105",
                    isActive ? "text-white" : "text-[#B6CEFA]"
                  )}
                />
                {!isCollapsed && (
                  <span className="relative z-10 truncate transition-transform duration-150 group-hover/nav:translate-x-0.5">
                    {item.label}
                  </span>
                )}
                {isCollapsed && (
                  <span
                    role="tooltip"
                    className="pointer-events-none absolute left-full z-50 ml-3 whitespace-nowrap rounded-lg border border-white/15 bg-[#091D42] px-2.5 py-1 text-xs font-medium text-white opacity-0 shadow-lg transition-opacity duration-150 group-hover/nav:opacity-100 group-focus-visible/nav:opacity-100"
                  >
                    {item.label}
                  </span>
                )}
              </NavLink>
            );
          })}
        </nav>

        {/* Divider + Logout */}
        <div className="mx-4 my-3 border-t border-white/15" />

        <div className="px-3">
          <button
            type="button"
            title={isCollapsed ? "Logout" : undefined}
            onClick={handleLogout}
            className={cn(
              "group flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-[14px] font-medium text-[#DCE8FF] transition-all duration-150 hover:bg-white/10 hover:text-white active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-300",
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
      <motion.aside
        initial={false}
        animate={{ width: collapsed ? 76 : 256 }}
        transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
        className="hidden shrink-0 lg:block"
      >
        <div className="sticky top-0 h-screen">{renderNavContent(collapsed)}</div>
      </motion.aside>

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
