import { BrowserRouter, Navigate, Outlet, Route, Routes } from "react-router-dom";
import { MotionConfig } from "framer-motion";
import { AlertTriangle, Loader2, LogOut, RefreshCw } from "lucide-react";
import { Toaster } from "sonner";
import { AppLayout } from "@/components/layout/AppLayout";
import { Button } from "@/components/ui/Button";
import { AuthProvider, useAuth } from "@/context/AuthContext";
import { DashboardPage } from "@/pages/DashboardPage";
import { LoginPage } from "@/pages/LoginPage";
import { RatesPage } from "@/pages/RatesPage";
import { SlotsPage } from "@/pages/SlotsPage";
import { VehicleEntryPage } from "@/pages/VehicleEntryPage";
import { VehicleExitPage } from "@/pages/VehicleExitPage";

function AuthCheckingScreen() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F2F6FC] p-4">
      <div className="flex items-center gap-2.5 rounded-2xl border border-slate-200 bg-white px-5 py-3.5 text-sm font-medium text-slate-700 shadow-card">
        <Loader2 className="h-4 w-4 animate-spin text-[#2563EB]" />
        Verifying administrator session...
      </div>
    </div>
  );
}

function ProtectedRoute() {
  const { isAuthenticated, isCheckingAuth, authError, retryAuth, logout } =
    useAuth();

  if (isCheckingAuth) {
    return <AuthCheckingScreen />;
  }

  if (!isAuthenticated && authError) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F2F6FC] p-4">
        <div
          role="alert"
          className="w-full max-w-md rounded-2xl border border-amber-200 bg-white p-6 text-center shadow-card"
        >
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-amber-50 text-amber-600">
            <AlertTriangle className="h-6 w-6" />
          </div>
          <h2 className="text-base font-bold text-slate-900">
            Connecting to Backend Server
          </h2>
          <p className="mt-1.5 text-xs text-slate-600">{authError}</p>
          <div className="mt-5 flex items-center justify-center gap-2.5">
            <Button type="button" size="sm" onClick={retryAuth}>
              <RefreshCw className="h-3.5 w-3.5" />
              Retry Connection
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void logout()}
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign Out
            </Button>
          </div>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  return <Outlet />;
}

function PublicLoginRoute() {
  const { isAuthenticated, isCheckingAuth } = useAuth();
  if (isCheckingAuth) {
    return <AuthCheckingScreen />;
  }
  if (isAuthenticated) {
    return <Navigate to="/" replace />;
  }
  return <LoginPage />;
}

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<PublicLoginRoute />} />
      <Route element={<ProtectedRoute />}>
        <Route element={<AppLayout />}>
          <Route path="/" element={<DashboardPage />} />
          <Route path="/slots" element={<SlotsPage />} />
          <Route path="/entry" element={<VehicleEntryPage />} />
          <Route path="/exit" element={<VehicleExitPage />} />
          <Route path="/charges" element={<RatesPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Route>
    </Routes>
  );
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <AuthProvider>
        <BrowserRouter>
          <AppRoutes />
          <Toaster position="top-right" richColors closeButton />
        </BrowserRouter>
      </AuthProvider>
    </MotionConfig>
  );
}
