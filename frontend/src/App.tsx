import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { MotionConfig } from "framer-motion";
import { Toaster } from "sonner";
import { AppLayout } from "@/components/layout/AppLayout";
import { DashboardPage } from "@/pages/DashboardPage";
import { ParkingHistoryPage } from "@/pages/ParkingHistoryPage";
import { PaymentsPage } from "@/pages/PaymentsPage";
import { RatesPage } from "@/pages/RatesPage";
import { ReportsPage } from "@/pages/ReportsPage";
import { SettingsPage } from "@/pages/SettingsPage";
import { SlotsPage } from "@/pages/SlotsPage";
import { VehicleEntryPage } from "@/pages/VehicleEntryPage";
import { VehicleExitPage } from "@/pages/VehicleExitPage";

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route path="/" element={<DashboardPage />} />
        <Route path="/slots" element={<SlotsPage />} />
        <Route path="/entry" element={<VehicleEntryPage />} />
        <Route path="/exit" element={<VehicleExitPage />} />
        <Route path="/payments" element={<PaymentsPage />} />
        <Route path="/history" element={<ParkingHistoryPage />} />
        <Route path="/rates" element={<RatesPage />} />
        <Route path="/reports" element={<ReportsPage />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <BrowserRouter>
        <AppRoutes />
        <Toaster position="top-right" richColors closeButton />
      </BrowserRouter>
    </MotionConfig>
  );
}
