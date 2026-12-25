import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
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
import {
  Activity,
  BarChart3,
  CarFront,
  CheckCircle2,
  Clock,
  IndianRupee,
  LogIn,
  LogOut,
  ParkingSquare,
  RefreshCw,
  Tag,
  Zap,
} from "lucide-react";
import { parkingApi } from "@/api/client";
import { AnimatedNumber } from "@/components/ui/AnimatedNumber";
import { Badge, statusTone } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Modal } from "@/components/ui/Modal";
import {
  EmptyState,
  ErrorState,
  LoadingSkeleton,
} from "@/components/ui/StateViews";
import {
  cn,
  extractApiError,
  formatDateTime,
  formatINR,
  formatTimeOnly,
} from "@/lib/utils";
import {
  VEHICLE_TYPE_LABELS,
  type DashboardStats,
  type ParkingRate,
  type ParkingSession,
  type ParkingSlot,
} from "@/types/api";

export function DashboardPage() {
  const navigate = useNavigate();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [slots, setSlots] = useState<ParkingSlot[]>([]);
  const [sessions, setSessions] = useState<ParkingSession[]>([]);
  const [rates, setRates] = useState<ParkingRate[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedSlot, setSelectedSlot] = useState<ParkingSlot | null>(null);
  const [heroImgError, setHeroImgError] = useState(false);

  const fetchDashboard = useCallback(async (silent = false) => {
    if (silent) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    setError(null);
    try {
      const [statsRes, slotsRes, sessionsRes, ratesRes] = await Promise.all([
        parkingApi.getDashboardStats(),
        parkingApi.listSlots(),
        parkingApi.listSessions({ limit: 6 }),
        parkingApi.listRates(true),
      ]);
      setStats(statsRes);
      setSlots(slotsRes);
      setSessions(sessionsRes);
      setRates(ratesRes);
    } catch (err) {
      setError(extractApiError(err, "Failed to load dashboard data."));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchDashboard();
    const onFocus = () => fetchDashboard(true);
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [fetchDashboard]);

  const occupancyChartData = useMemo(() => {
    return (
      stats?.slots_by_vehicle_type.map((item) => ({
        name: VEHICLE_TYPE_LABELS[item.vehicle_type],
        Available: item.available,
        Occupied: item.occupied,
      })) ?? []
    );
  }, [stats]);

  const primaryRate = useMemo(() => {
    return (
      rates.find((r) => r.vehicle_type === "FOUR_WHEELER") ?? rates[0] ?? null
    );
  }, [rates]);

  const availPct =
    stats && stats.total_slots > 0
      ? Math.round((stats.available_slots / stats.total_slots) * 100)
      : 0;
  const occPct =
    stats && stats.total_slots > 0
      ? Math.round((stats.occupied_slots / stats.total_slots) * 100)
      : 0;

  return (
    <div className="space-y-6">
      {/* Hero Welcome Banner */}
      <motion.section
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25 }}
        className="relative min-h-[204px] overflow-hidden rounded-2xl border border-blue-900/20 bg-gradient-to-r from-[#07183B] via-[#0B265B] to-[#0F357A] shadow-card sm:min-h-[224px]"
      >
        {!heroImgError && (
          <motion.img
            src="/images/smart-parking-hero.jpg"
            alt="Modern smart parking facility with illuminated bays and overhead status indicators"
            loading="eager"
            onError={() => setHeroImgError(true)}
            initial={{ scale: 1.03 }}
            animate={{ scale: 1 }}
            transition={{ duration: 0.7, ease: "easeOut" }}
            className="absolute inset-0 h-full w-full object-cover object-right contrast-[1.03]"
          />
        )}

        {/* Directional dark-navy blend for crisp text contrast on the left while showcasing the photo on the right */}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-[#07183B] via-[#07183B]/88 to-[#07183B]/20 sm:via-[#081F4D]/82 sm:to-transparent"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-[2px] bg-gradient-to-r from-emerald-400/60 via-sky-400/35 to-transparent"
        />

        {/* Real-data bay availability badge in top-right when loaded */}
        {stats && !loading && (
          <div className="relative z-10 hidden justify-end px-6 pt-5 sm:flex sm:px-8">
            <span className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-slate-950/55 px-3 py-1 text-xs font-semibold text-white backdrop-blur-md">
              <span className="h-2 w-2 rounded-full bg-emerald-400" />
              {stats.available_slots} / {stats.total_slots} Bays Open
            </span>
          </div>
        )}

        <div
          className={cn(
            "relative z-10 flex flex-col justify-between gap-5 px-6 pb-6 sm:px-8 sm:pb-7 lg:flex-row lg:items-end",
            stats && !loading ? "pt-3 sm:pt-4" : "pt-6 sm:pt-8"
          )}
        >
          <div className="max-w-xl">
            <span className="mb-2.5 inline-flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-500/15 px-3 py-1 text-[11px] font-semibold text-emerald-200 backdrop-blur-sm">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
              Live Facility Overview
            </span>
            <h2 className="text-2xl font-bold leading-tight tracking-tight text-white sm:text-3xl">
              Welcome to{" "}
              <span className="block bg-gradient-to-r from-white via-sky-100 to-emerald-300 bg-clip-text text-transparent">
                Parking Management System
              </span>
            </h2>
            <p className="mt-2 text-sm font-medium text-blue-100/90 sm:text-base">
              Smart Parking. Hassle-Free Experience.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Button
              variant="outline"
              size="sm"
              onClick={() => fetchDashboard(true)}
              disabled={refreshing}
              className="border-white/25 bg-slate-950/45 text-white backdrop-blur-md hover:bg-slate-950/65"
            >
              <RefreshCw
                className={cn("h-3.5 w-3.5", refreshing && "animate-spin")}
              />
              {refreshing ? "Refreshing..." : "Refresh"}
            </Button>
            <Button
              size="sm"
              onClick={() => navigate("/entry")}
              className="bg-emerald-500 text-white shadow-sm hover:bg-emerald-600"
            >
              <LogIn className="h-3.5 w-3.5" />
              Vehicle Entry
            </Button>
          </div>
        </div>
      </motion.section>

      {error && !loading ? (
        <ErrorState message={error} onRetry={() => fetchDashboard()} />
      ) : (
        <>
          {/* 4 Summary Cards */}
          <section
            aria-label="Parking Summary Statistics"
            className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
          >
            {[
              {
                title: "Total Slots",
                value: stats?.total_slots ?? 0,
                icon: CarFront,
                iconBg: "bg-blue-50 text-[#2563EB]",
                accent: "from-blue-100/80 via-blue-50/40 to-transparent",
              },
              {
                title: "Available",
                value: stats?.available_slots ?? 0,
                icon: CheckCircle2,
                iconBg: "bg-emerald-50 text-emerald-600",
                progress: availPct,
                barColor: "bg-emerald-500",
                pctColor: "text-emerald-700",
              },
              {
                title: "Occupied",
                value: stats?.occupied_slots ?? 0,
                icon: CarFront,
                iconBg: "bg-amber-50 text-amber-600",
                progress: occPct,
                barColor: "bg-amber-500",
                pctColor: "text-amber-700",
              },
              {
                title: "Active Sessions",
                value: stats?.active_sessions ?? 0,
                icon: Clock,
                iconBg: "bg-violet-50 text-violet-600",
                accent: "from-violet-100/80 via-violet-50/40 to-transparent",
              },
            ].map((card, idx) => {
              const Icon = card.icon;
              return (
                <motion.div
                  key={card.title}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.22, delay: idx * 0.05 }}
                >
                  <Card className="relative overflow-hidden transition-all duration-200 hover:-translate-y-0.5 hover:shadow-card-hover">
                    <CardContent className="p-5">
                      {loading ? (
                        <div className="h-20 animate-pulse rounded-xl bg-slate-100" />
                      ) : (
                        <>
                          <div className="flex items-center gap-4">
                            <div
                              className={cn(
                                "flex h-12 w-12 shrink-0 items-center justify-center rounded-full",
                                card.iconBg
                              )}
                            >
                              <Icon className="h-6 w-6" />
                            </div>
                            <div>
                              <p className="text-3xl font-bold tracking-tight text-slate-900">
                                <AnimatedNumber value={card.value} />
                              </p>
                              <p className="text-xs font-medium text-slate-500">
                                {card.title}
                              </p>
                            </div>
                          </div>

                          {card.progress !== undefined ? (
                            <div className="mt-4">
                              <div className="mb-1 flex justify-end">
                                <span
                                  className={cn(
                                    "text-xs font-semibold",
                                    card.pctColor
                                  )}
                                >
                                  {card.progress}%
                                </span>
                              </div>
                              <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                                <motion.div
                                  initial={{ width: 0 }}
                                  animate={{ width: `${card.progress}%` }}
                                  transition={{ duration: 0.45, ease: "easeOut" }}
                                  className={cn("h-full rounded-full", card.barColor)}
                                />
                              </div>
                            </div>
                          ) : (
                            <div
                              aria-hidden="true"
                              className={cn(
                                "mt-5 h-3 w-full rounded-full bg-gradient-to-r",
                                card.accent
                              )}
                            />
                          )}
                        </>
                      )}
                    </CardContent>
                  </Card>
                </motion.div>
              );
            })}
          </section>

          {/* Middle Row: Occupancy Visualization & Recent Vehicle Activity */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            {/* Compact Parking Occupancy Visualization */}
            <Card className="lg:col-span-7">
              <CardHeader>
                <div className="flex items-center gap-2">
                  <BarChart3 className="h-4 w-4 text-[#2563EB]" />
                  <CardTitle>Parking Occupancy Overview</CardTitle>
                </div>
                <Badge tone={occPct >= 80 ? "orange" : "blue"}>
                  {stats?.occupancy_rate_percent ?? 0}% Occupied
                </Badge>
              </CardHeader>
              <CardContent>
                {loading ? (
                  <LoadingSkeleton rows={4} />
                ) : !stats || stats.total_slots === 0 ? (
                  <EmptyState
                    icon={<ParkingSquare className="h-5 w-5" />}
                    title="No parking slots configured"
                    description="Create parking slots to view live occupancy by vehicle category."
                    action={
                      <Button size="sm" onClick={() => navigate("/slots")}>
                        Manage Parking Slots
                      </Button>
                    }
                  />
                ) : (
                  <div className="h-60 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={occupancyChartData}
                        margin={{ top: 10, right: 12, left: 0, bottom: 0 }}
                      >
                        <CartesianGrid
                          strokeDasharray="3 3"
                          vertical={false}
                          stroke="#E2E8F0"
                        />
                        <XAxis
                          dataKey="name"
                          tick={{ fontSize: 12, fill: "#64748B" }}
                          axisLine={false}
                          tickLine={false}
                        />
                        <YAxis
                          allowDecimals={false}
                          tick={{ fontSize: 12, fill: "#64748B" }}
                          axisLine={false}
                          tickLine={false}
                        />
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
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Recent Vehicle Activity */}
            <Card className="lg:col-span-5">
              <CardHeader>
                <div className="flex items-center gap-2">
                  <Activity className="h-4 w-4 text-[#2563EB]" />
                  <CardTitle>Recent Vehicle Activity</CardTitle>
                </div>
                <Link
                  to="/exit"
                  className="text-xs font-semibold text-[#2563EB] hover:underline"
                >
                  Active Exits
                </Link>
              </CardHeader>
              <CardContent>
                {loading ? (
                  <LoadingSkeleton rows={4} />
                ) : sessions.length === 0 ? (
                  <EmptyState
                    icon={<Activity className="h-5 w-5" />}
                    title="No recent vehicle activity"
                    description="Register a vehicle entry to see live parking sessions here."
                    action={
                      <Button size="sm" onClick={() => navigate("/entry")}>
                        Vehicle Entry
                      </Button>
                    }
                  />
                ) : (
                  <ul className="divide-y divide-slate-100">
                    {sessions.slice(0, 5).map((s, idx) => {
                      const isActive = s.status === "ACTIVE";
                      return (
                        <motion.li
                          key={s.id}
                          initial={{ opacity: 0, x: -6 }}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{ duration: 0.2, delay: idx * 0.04 }}
                          className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                        >
                          <div className="flex min-w-0 items-center gap-3">
                            <div
                              className={cn(
                                "flex h-9 w-9 shrink-0 items-center justify-center rounded-full",
                                isActive
                                  ? "bg-emerald-50 text-emerald-600"
                                  : "bg-blue-50 text-[#2563EB]"
                              )}
                            >
                              {isActive ? (
                                <CarFront className="h-4 w-4" />
                              ) : (
                                <LogOut className="h-4 w-4" />
                              )}
                            </div>
                            <div className="min-w-0">
                              <p className="truncate text-sm font-semibold text-slate-800">
                                {isActive ? "Vehicle Parked" : "Vehicle Exited"}
                              </p>
                              <p className="truncate text-xs text-slate-500">
                                {s.vehicle.registration_number} • Slot{" "}
                                {s.slot.slot_number}
                              </p>
                            </div>
                          </div>

                          <div className="flex shrink-0 items-center gap-3">
                            <span className="hidden text-xs text-slate-400 sm:inline">
                              {formatTimeOnly(
                                isActive ? s.entry_time : s.exit_time
                              )}
                            </span>
                            {isActive ? (
                              <Badge tone="green">Active</Badge>
                            ) : (
                              <Badge tone="blue">
                                {formatINR(s.calculated_fee)}
                              </Badge>
                            )}
                          </div>
                        </motion.li>
                      );
                    })}
                  </ul>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Bottom Row: Parking Slots Preview, Quick Actions, Parking Charges */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            {/* Parking Slots Preview */}
            <Card className="lg:col-span-5">
              <CardHeader>
                <div className="flex items-center gap-2">
                  <ParkingSquare className="h-4 w-4 text-[#2563EB]" />
                  <CardTitle>Parking Slots</CardTitle>
                </div>
                <Link
                  to="/slots"
                  className="text-xs font-semibold text-[#2563EB] hover:underline"
                >
                  Manage
                </Link>
              </CardHeader>
              <CardContent>
                {loading ? (
                  <LoadingSkeleton rows={3} />
                ) : slots.length === 0 ? (
                  <EmptyState
                    icon={<ParkingSquare className="h-5 w-5" />}
                    title="No parking slots configured"
                    description="Create your first parking slot to start allocating vehicles."
                    action={
                      <Button size="sm" onClick={() => navigate("/slots")}>
                        Create Slots
                      </Button>
                    }
                  />
                ) : (
                  <>
                    <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-5">
                      {slots.slice(0, 10).map((slot) => (
                        <motion.button
                          key={slot.id}
                          layout
                          type="button"
                          onClick={() => setSelectedSlot(slot)}
                          title={`${slot.slot_number} (${slot.status})`}
                          className={cn(
                            "rounded-xl border px-2.5 py-2.5 text-center text-xs font-bold transition-all duration-150 hover:-translate-y-0.5 hover:shadow-sm",
                            slot.status === "AVAILABLE" &&
                              "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100",
                            slot.status === "OCCUPIED" &&
                              "border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100",
                            slot.status === "MAINTENANCE" &&
                              "border-slate-200 bg-slate-100 text-slate-600 hover:bg-slate-200"
                          )}
                        >
                          {slot.slot_number}
                        </motion.button>
                      ))}
                    </div>

                    <div className="mt-4 flex flex-wrap items-center gap-4 text-xs text-slate-600">
                      <span className="inline-flex items-center gap-1.5">
                        <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
                        Available
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <span className="h-2.5 w-2.5 rounded-full bg-rose-500" />
                        Occupied
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <span className="h-2.5 w-2.5 rounded-full bg-slate-400" />
                        Maintenance
                      </span>
                    </div>
                  </>
                )}
              </CardContent>
            </Card>

            {/* Quick Actions (Vehicle Entry & Vehicle Exit only) */}
            <Card className="lg:col-span-4">
              <CardHeader>
                <div className="flex items-center gap-2">
                  <Zap className="h-4 w-4 text-[#2563EB]" />
                  <CardTitle>Quick Actions</CardTitle>
                </div>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => navigate("/entry")}
                    className="group flex flex-col items-center justify-center gap-2.5 rounded-2xl border border-blue-100 bg-[#F4F8FF] p-5 text-center transition-all duration-150 hover:-translate-y-0.5 hover:border-blue-200 hover:bg-[#EAF1FF] hover:shadow-sm active:scale-[0.99]"
                  >
                    <LogIn className="h-7 w-7 text-[#2563EB] transition-transform duration-150 group-hover:scale-110" />
                    <span className="text-xs font-semibold text-slate-800">
                      Vehicle Entry
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => navigate("/exit")}
                    className="group flex flex-col items-center justify-center gap-2.5 rounded-2xl border border-blue-100 bg-[#F4F8FF] p-5 text-center transition-all duration-150 hover:-translate-y-0.5 hover:border-blue-200 hover:bg-[#EAF1FF] hover:shadow-sm active:scale-[0.99]"
                  >
                    <LogOut className="h-7 w-7 text-[#2563EB] transition-transform duration-150 group-hover:scale-110" />
                    <span className="text-xs font-semibold text-slate-800">
                      Vehicle Exit
                    </span>
                  </button>
                </div>
              </CardContent>
            </Card>

            {/* Parking Charges Summary */}
            <Card className="relative overflow-hidden lg:col-span-3">
              <CardHeader>
                <div className="flex items-center gap-2">
                  <Tag className="h-4 w-4 text-[#2563EB]" />
                  <CardTitle>Parking Charges</CardTitle>
                </div>
                <Link
                  to="/charges"
                  className="text-xs font-semibold text-[#2563EB] hover:underline"
                >
                  Manage
                </Link>
              </CardHeader>
              <CardContent>
                {loading ? (
                  <LoadingSkeleton rows={2} />
                ) : primaryRate ? (
                  <div className="relative z-10">
                    <p className="text-xs font-semibold uppercase tracking-wider text-[#2563EB]">
                      {VEHICLE_TYPE_LABELS[primaryRate.vehicle_type]}
                    </p>
                    <p className="mt-1 text-2xl font-extrabold tracking-tight text-slate-900">
                      {formatINR(primaryRate.base_rate)}{" "}
                      <span className="text-sm font-medium text-slate-500">
                        / base
                      </span>
                    </p>
                    <p className="text-xs text-slate-500">
                      (First {primaryRate.base_hours}{" "}
                      {primaryRate.base_hours === 1 ? "Hour" : "Hours"})
                    </p>
                    <div className="mt-3 flex items-center gap-1.5 text-xs font-medium text-slate-600">
                      <Clock className="h-3.5 w-3.5 text-slate-400" />
                      <span>
                        {formatINR(primaryRate.hourly_rate)} / hour (After{" "}
                        {primaryRate.base_hours}h)
                      </span>
                    </div>
                  </div>
                ) : (
                  <EmptyState
                    icon={<IndianRupee className="h-5 w-5" />}
                    title="No charges configured"
                    description="Configure vehicle rates before processing exits."
                    action={
                      <Button size="sm" onClick={() => navigate("/charges")}>
                        Configure Charges
                      </Button>
                    }
                  />
                )}
              </CardContent>
            </Card>
          </div>
        </>
      )}

      {/* Slot Detail Modal */}
      <Modal
        open={selectedSlot !== null}
        onClose={() => setSelectedSlot(null)}
        title={`Slot ${selectedSlot?.slot_number ?? ""}`}
        description="Real-time parking slot status from backend"
      >
        {selectedSlot && (
          <div className="space-y-4 text-sm">
            <div className="grid grid-cols-2 gap-3 rounded-xl bg-slate-50 p-4">
              <div>
                <p className="text-xs text-slate-500">Floor</p>
                <p className="font-semibold text-slate-900">
                  {selectedSlot.floor}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Vehicle Type</p>
                <p className="font-semibold text-slate-900">
                  {VEHICLE_TYPE_LABELS[selectedSlot.vehicle_type]}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Status</p>
                <div className="mt-1">
                  <Badge tone={statusTone(selectedSlot.status)}>
                    {selectedSlot.status}
                  </Badge>
                </div>
              </div>
              <div>
                <p className="text-xs text-slate-500">Updated</p>
                <p className="text-xs font-medium text-slate-700">
                  {formatDateTime(selectedSlot.updated_at)}
                </p>
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setSelectedSlot(null)}
              >
                Close
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={() => {
                  setSelectedSlot(null);
                  navigate("/slots");
                }}
              >
                Open Slots Manager
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
