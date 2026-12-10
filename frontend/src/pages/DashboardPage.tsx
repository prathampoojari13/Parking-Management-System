import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  Activity,
  ArrowRight,
  BarChart3,
  CarFront,
  CheckCircle2,
  Clock,
  CreditCard,
  IndianRupee,
  LogOut,
  ParkingSquare,
  RefreshCw,
  Tag,
  TrendingUp,
  Zap,
} from "lucide-react";
import { parkingApi } from "@/api/client";
import { Badge, statusTone } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Modal } from "@/components/ui/Modal";
import { EmptyState, ErrorState, LoadingSkeleton } from "@/components/ui/StateViews";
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
  type Payment,
} from "@/types/api";

type RangeOption = "7d" | "30d";

interface ActivityItem {
  id: string;
  kind: "ENTRY" | "EXIT" | "PAYMENT";
  title: string;
  subtitle: string;
  timestamp: string;
  badgeText: string;
  badgeTone: "green" | "blue" | "purple";
}

export function DashboardPage() {
  const navigate = useNavigate();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [slots, setSlots] = useState<ParkingSlot[]>([]);
  const [sessions, setSessions] = useState<ParkingSession[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [rates, setRates] = useState<ParkingRate[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [range, setRange] = useState<RangeOption>("7d");
  const [selectedSlot, setSelectedSlot] = useState<ParkingSlot | null>(null);

  const fetchDashboard = useCallback(async (silent = false) => {
    if (silent) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    setError(null);
    try {
      const [statsRes, slotsRes, sessionsRes, paymentsRes, ratesRes] =
        await Promise.all([
          parkingApi.getDashboardStats(),
          parkingApi.listSlots(),
          parkingApi.listSessions({ limit: 10 }),
          parkingApi.listPayments(),
          parkingApi.listRates(true),
        ]);
      setStats(statsRes);
      setSlots(slotsRes);
      setSessions(sessionsRes);
      setPayments(paymentsRes);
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

  // Build revenue trend strictly from real PAID payments grouped by day
  const revenueChartData = useMemo(() => {
    const days = range === "7d" ? 7 : 30;
    const paidPayments = payments.filter((p) => p.status === "PAID" && p.paid_at);
    if (paidPayments.length === 0) return [];

    const buckets = new Map<string, { label: string; revenue: number }>();
    const today = new Date();
    for (let i = days - 1; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      const key = d.toISOString().slice(0, 10);
      const label =
        days === 7
          ? d.toLocaleDateString("en-IN", { weekday: "short" })
          : d.toLocaleDateString("en-IN", { day: "2-digit", month: "short" });
      buckets.set(key, { label, revenue: 0 });
    }

    for (const p of paidPayments) {
      const key = new Date(p.paid_at!).toISOString().slice(0, 10);
      const bucket = buckets.get(key);
      if (bucket) {
        bucket.revenue += Number(p.amount) || 0;
      }
    }

    return Array.from(buckets.values());
  }, [payments, range]);

  // Combine recent sessions and paid payments into a unified activity feed
  const recentActivity = useMemo<ActivityItem[]>(() => {
    const items: ActivityItem[] = [];

    for (const s of sessions) {
      const isActive = s.status === "ACTIVE";
      items.push({
        id: `session-${s.id}`,
        kind: isActive ? "ENTRY" : "EXIT",
        title: isActive ? "Vehicle Entered" : "Vehicle Exited",
        subtitle: `${s.vehicle.registration_number} • Slot ${s.slot.slot_number}`,
        timestamp: isActive ? s.entry_time : s.exit_time ?? s.updated_at,
        badgeText: isActive ? "Active" : formatINR(s.calculated_fee),
        badgeTone: isActive ? "green" : "blue",
      });
    }

    for (const p of payments) {
      if (p.status === "PAID" && p.paid_at) {
        items.push({
          id: `payment-${p.id}`,
          kind: "PAYMENT",
          title: "Payment Received",
          subtitle: `${p.payment_method} • ${p.transaction_reference ?? `Session #${p.session_id}`}`,
          timestamp: p.paid_at,
          badgeText: formatINR(p.amount),
          badgeTone: "green",
        });
      }
    }

    return items
      .sort(
        (a, b) =>
          new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
      )
      .slice(0, 5);
  }, [sessions, payments]);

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
        transition={{ duration: 0.3 }}
        className="relative overflow-hidden rounded-2xl border border-blue-900/15 bg-[#0F3C8C] shadow-card"
      >
        <motion.img
          src="/images/parking-banner.jpg"
          alt="Indoor parking facility with parked vehicles"
          initial={{ scale: 1.04 }}
          animate={{ scale: 1 }}
          transition={{ duration: 0.85, ease: "easeOut" }}
          className="h-44 w-full object-cover object-center brightness-125 contrast-105 saturate-110 sm:h-52"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-[#0B2E73] via-[#1447A6]/75 to-transparent"
        />
        <div className="absolute inset-0 flex items-center justify-between px-6 sm:px-8">
          <div className="max-w-xl">
            <h2 className="text-2xl font-bold leading-tight tracking-tight text-white drop-shadow-sm sm:text-3xl">
              Welcome to
              <br />
              Parking Management System
            </h2>
            <p className="mt-2 text-sm font-medium text-blue-100 sm:text-base">
              Smart Parking. Hassle-Free Experience.
            </p>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => fetchDashboard(true)}
            disabled={refreshing}
            className="hidden border-white/30 bg-white/15 text-white backdrop-blur-sm hover:bg-white/25 sm:inline-flex"
          >
            <RefreshCw
              className={cn("h-3.5 w-3.5", refreshing && "animate-spin")}
            />
            {refreshing ? "Refreshing..." : "Refresh"}
          </Button>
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
                  transition={{ duration: 0.24, delay: idx * 0.05 }}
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
                                {card.value}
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
                                <div
                                  className={cn(
                                    "h-full rounded-full transition-all duration-500",
                                    card.barColor
                                  )}
                                  style={{ width: `${card.progress}%` }}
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

          {/* Middle Row: Revenue Overview & Recent Activity */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            {/* Revenue Overview */}
            <Card className="lg:col-span-7">
              <CardHeader>
                <div className="flex items-center gap-2">
                  <BarChart3 className="h-4 w-4 text-[#2563EB]" />
                  <CardTitle>Revenue Overview</CardTitle>
                </div>
                <select
                  aria-label="Select revenue date range"
                  value={range}
                  onChange={(e) => setRange(e.target.value as RangeOption)}
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700"
                >
                  <option value="7d">Last 7 Days</option>
                  <option value="30d">Last 30 Days</option>
                </select>
              </CardHeader>
              <CardContent>
                {loading ? (
                  <LoadingSkeleton rows={5} />
                ) : revenueChartData.length === 0 ? (
                  <EmptyState
                    icon={<TrendingUp className="h-5 w-5" />}
                    title="No paid revenue recorded yet"
                    description={`Total collected revenue is ${formatINR(
                      stats?.total_revenue
                    )}. Complete a vehicle exit and record a payment to populate the revenue trend.`}
                    action={
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => navigate("/payments")}
                      >
                        Go to Payments
                      </Button>
                    }
                  />
                ) : (
                  <div className="h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart
                        data={revenueChartData}
                        margin={{ top: 10, right: 12, left: 0, bottom: 0 }}
                      >
                        <defs>
                          <linearGradient
                            id="revenueGradient"
                            x1="0"
                            y1="0"
                            x2="0"
                            y2="1"
                          >
                            <stop
                              offset="5%"
                              stopColor="#2563EB"
                              stopOpacity={0.28}
                            />
                            <stop
                              offset="95%"
                              stopColor="#2563EB"
                              stopOpacity={0.02}
                            />
                          </linearGradient>
                        </defs>
                        <CartesianGrid
                          strokeDasharray="3 3"
                          vertical={false}
                          stroke="#E2E8F0"
                        />
                        <XAxis
                          dataKey="label"
                          tick={{ fontSize: 12, fill: "#64748B" }}
                          axisLine={false}
                          tickLine={false}
                        />
                        <YAxis
                          tick={{ fontSize: 12, fill: "#64748B" }}
                          axisLine={false}
                          tickLine={false}
                          tickFormatter={(v) => `₹${v}`}
                        />
                        <Tooltip
                          formatter={(val: number) => [formatINR(val), "Revenue"]}
                          contentStyle={{
                            backgroundColor: "#0D224A",
                            border: "none",
                            borderRadius: "10px",
                            color: "#fff",
                            fontSize: "12px",
                          }}
                          itemStyle={{ color: "#fff", fontWeight: 600 }}
                          labelStyle={{ color: "#93C5FD" }}
                        />
                        <Area
                          type="monotone"
                          dataKey="revenue"
                          stroke="#2563EB"
                          strokeWidth={2.5}
                          fill="url(#revenueGradient)"
                          activeDot={{
                            r: 5,
                            fill: "#1D4ED8",
                            stroke: "#fff",
                            strokeWidth: 2,
                          }}
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Recent Activity */}
            <Card className="lg:col-span-5">
              <CardHeader>
                <div className="flex items-center gap-2">
                  <Zap className="h-4 w-4 text-[#2563EB]" />
                  <CardTitle>Recent Activity</CardTitle>
                </div>
                <Link
                  to="/history"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#2563EB] hover:underline"
                >
                  View All <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </CardHeader>
              <CardContent>
                {loading ? (
                  <LoadingSkeleton rows={4} />
                ) : recentActivity.length === 0 ? (
                  <EmptyState
                    icon={<Activity className="h-5 w-5" />}
                    title="No recent parking activity"
                    description="Register a vehicle entry to see live parking sessions and payment updates here."
                    action={
                      <Button size="sm" onClick={() => navigate("/entry")}>
                        Register Vehicle Entry
                      </Button>
                    }
                  />
                ) : (
                  <ul className="divide-y divide-slate-100">
                    {recentActivity.map((item) => (
                      <li
                        key={item.id}
                        className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <div
                            className={cn(
                              "flex h-9 w-9 shrink-0 items-center justify-center rounded-full",
                              item.kind === "ENTRY" &&
                                "bg-emerald-50 text-emerald-600",
                              item.kind === "EXIT" && "bg-blue-50 text-[#2563EB]",
                              item.kind === "PAYMENT" &&
                                "bg-violet-50 text-violet-600"
                            )}
                          >
                            {item.kind === "ENTRY" ? (
                              <CarFront className="h-4 w-4" />
                            ) : item.kind === "EXIT" ? (
                              <LogOut className="h-4 w-4" />
                            ) : (
                              <CreditCard className="h-4 w-4" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-slate-800">
                              {item.title}
                            </p>
                            <p className="truncate text-xs text-slate-500">
                              {item.subtitle}
                            </p>
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-3">
                          <span className="hidden text-xs text-slate-400 sm:inline">
                            {formatTimeOnly(item.timestamp)}
                          </span>
                          <Badge tone={item.badgeTone}>{item.badgeText}</Badge>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Bottom Row: Parking Slots Preview, Quick Actions, Parking Rates */}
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

            {/* Quick Actions */}
            <Card className="lg:col-span-4">
              <CardHeader>
                <div className="flex items-center gap-2">
                  <Zap className="h-4 w-4 text-[#2563EB]" />
                  <CardTitle>Quick Actions</CardTitle>
                </div>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-2">
                  {[
                    {
                      label: "Register Vehicle",
                      to: "/entry",
                      icon: CarFront,
                    },
                    {
                      label: "Process Exit",
                      to: "/exit",
                      icon: LogOut,
                    },
                    {
                      label: "Record Payment",
                      to: "/payments",
                      icon: CreditCard,
                    },
                    {
                      label: "View Reports",
                      to: "/reports",
                      icon: BarChart3,
                    },
                  ].map((action) => {
                    const Icon = action.icon;
                    return (
                      <button
                        key={action.to}
                        type="button"
                        onClick={() => navigate(action.to)}
                        className="group flex flex-col items-center justify-center gap-2 rounded-2xl border border-blue-100 bg-[#F4F8FF] p-4 text-center transition-all duration-150 hover:-translate-y-0.5 hover:border-blue-200 hover:bg-[#EAF1FF] hover:shadow-sm"
                      >
                        <Icon className="h-6 w-6 text-[#2563EB] transition-transform duration-150 group-hover:scale-110" />
                        <span className="text-xs font-semibold text-slate-800">
                          {action.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </CardContent>
            </Card>

            {/* Parking Rates */}
            <Card className="relative overflow-hidden lg:col-span-3">
              <CardHeader>
                <div className="flex items-center gap-2">
                  <Tag className="h-4 w-4 text-[#2563EB]" />
                  <CardTitle>Parking Rates</CardTitle>
                </div>
                <Link
                  to="/rates"
                  className="text-xs font-semibold text-[#2563EB] hover:underline"
                >
                  Edit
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
                    title="No rates configured"
                    description="Configure vehicle rates before processing exits."
                    action={
                      <Button size="sm" onClick={() => navigate("/rates")}>
                        Configure Rates
                      </Button>
                    }
                  />
                )}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -bottom-3 -right-3 flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-50 text-2xl font-black text-blue-200/80"
                >
                  P
                </div>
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
