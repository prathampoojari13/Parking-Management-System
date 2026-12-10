import { useCallback, useEffect, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { BarChart3, Info } from "lucide-react";
import { parkingApi } from "@/api/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import {
  EmptyState,
  ErrorState,
  LoadingSkeleton,
} from "@/components/ui/StateViews";
import { extractApiError, formatINR } from "@/lib/utils";
import { VEHICLE_TYPE_LABELS, type DashboardStats } from "@/types/api";

export function ReportsPage() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadReports = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await parkingApi.getDashboardStats();
      setStats(data);
    } catch (err) {
      setError(extractApiError(err, "Failed to load report metrics."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadReports();
  }, [loadReports]);

  const chartData =
    stats?.slots_by_vehicle_type.map((item) => ({
      name: VEHICLE_TYPE_LABELS[item.vehicle_type],
      Available: item.available,
      Occupied: item.occupied,
      Maintenance: item.maintenance,
    })) ?? [];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold tracking-tight text-slate-900">
          Reports & Analytics
        </h2>
        <p className="text-sm text-slate-500">
          Live operational and financial metrics computed from PostgreSQL
          database queries.
        </p>
      </div>

      {loading ? (
        <LoadingSkeleton rows={5} />
      ) : error ? (
        <ErrorState message={error} onRetry={loadReports} />
      ) : stats ? (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card>
              <CardContent className="p-5">
                <p className="text-xs font-medium text-slate-500">
                  Total Revenue
                </p>
                <p className="mt-1 text-2xl font-bold text-slate-900">
                  {formatINR(stats.total_revenue)}
                </p>
                <p className="mt-1 text-xs text-emerald-700">
                  Today: {formatINR(stats.revenue_today)}
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-5">
                <p className="text-xs font-medium text-slate-500">
                  Pending Payments
                </p>
                <p className="mt-1 text-2xl font-bold text-amber-600">
                  {formatINR(stats.pending_payments_amount)}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  {stats.pending_payments_count} unpaid session(s)
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-5">
                <p className="text-xs font-medium text-slate-500">
                  Occupancy Rate
                </p>
                <p className="mt-1 text-2xl font-bold text-[#2563EB]">
                  {stats.occupancy_rate_percent}%
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  {stats.occupied_slots} of {stats.total_slots} slots occupied
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-5">
                <p className="text-xs font-medium text-slate-500">
                  Completed Sessions
                </p>
                <p className="mt-1 text-2xl font-bold text-slate-900">
                  {stats.total_completed_sessions}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Today: {stats.completed_sessions_today}
                </p>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <BarChart3 className="h-4 w-4 text-[#2563EB]" />
                <CardTitle>Slot Capacity by Vehicle Type</CardTitle>
              </div>
            </CardHeader>
            <CardContent>
              {stats.total_slots === 0 ? (
                <EmptyState
                  title="No slot capacity data"
                  description="Add parking slots to view capacity distribution by vehicle type."
                />
              ) : (
                <div className="h-72 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={chartData}>
                      <CartesianGrid
                        strokeDasharray="3 3"
                        vertical={false}
                        stroke="#E2E8F0"
                      />
                      <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                      <Tooltip />
                      <Legend />
                      <Bar
                        dataKey="Available"
                        fill="#10B981"
                        radius={[6, 6, 0, 0]}
                      />
                      <Bar
                        dataKey="Occupied"
                        fill="#EF4444"
                        radius={[6, 6, 0, 0]}
                      />
                      <Bar
                        dataKey="Maintenance"
                        fill="#94A3B8"
                        radius={[6, 6, 0, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </CardContent>
          </Card>

          <div className="flex items-start gap-2.5 rounded-2xl border border-blue-100 bg-blue-50/70 p-4 text-xs text-blue-900">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#2563EB]" />
            <p>
              Custom server-side date-range report exports (e.g., CSV/PDF
              breakdowns) are not exposed by the current{" "}
              <code>/api/v1/dashboard/stats</code> endpoint. All figures above
              reflect live totals and UTC-day metrics returned by the backend.
            </p>
          </div>
        </>
      ) : null}
    </div>
  );
}
