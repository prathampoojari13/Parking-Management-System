import { useState } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { motion } from "framer-motion";
import { Sidebar } from "@/components/layout/Sidebar";
import { Topbar } from "@/components/layout/Topbar";
import { ErrorBoundary } from "@/components/ui/ErrorBoundary";

export function AppLayout() {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();

  return (
    <div className="flex min-h-screen bg-gradient-to-br from-[#F4F7FE] via-[#EDF2FC] to-[#E6ECFA]">
      <Sidebar
        collapsed={collapsed}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar
          onToggleSidebar={() => setCollapsed((c) => !c)}
          onOpenMobileMenu={() => setMobileOpen(true)}
        />

        <main className="flex-1 p-4 sm:p-6">
          <motion.div
            key={location.pathname}
            initial={{ y: 6 }}
            animate={{ y: 0 }}
            transition={{ duration: 0.16, ease: "easeOut" }}
            className="mx-auto w-full max-w-[1680px]"
          >
            <ErrorBoundary
              resetKey={location.pathname}
              fallbackTitle="Page failed to render"
              fallbackMessage="An unexpected error occurred on this page. Try again or choose another section from the sidebar."
            >
              <Outlet />
            </ErrorBoundary>
          </motion.div>
        </main>
      </div>
    </div>
  );
}
