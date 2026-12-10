import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { CheckCircle2, CreditCard, LogOut, Search } from "lucide-react";
import { toast } from "sonner";
import { parkingApi } from "@/api/client";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import {
  EmptyState,
  ErrorState,
  LoadingSkeleton,
} from "@/components/ui/StateViews";
import {
  extractApiError,
  formatDateTime,
  formatDuration,
  formatINR,
  normalizeRegistrationNumber,
} from "@/lib/utils";
import type { ParkingSession } from "@/types/api";

export function VehicleExitPage() {
  const navigate = useNavigate();
  const [activeSessions, setActiveSessions] = useState<ParkingSession[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [processingId, setProcessingId] = useState<number | null>(null);
  const [completedExit, setCompletedExit] = useState<ParkingSession | null>(
    null
  );

  const loadActiveSessions = useCallback(async (regFilter?: string) => {
    setLoading(true);
    setError(null);
    try {
      const data = await parkingApi.listSessions({
        status: "ACTIVE",
        registration_number: regFilter || undefined,
        limit: 50,
      });
      setActiveSessions(data);
    } catch (err) {
      setError(extractApiError(err, "Failed to load active parking sessions."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadActiveSessions();
  }, [loadActiveSessions]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    loadActiveSessions(normalizeRegistrationNumber(searchQuery));
  };

  const handleExit = async (session: ParkingSession) => {
    setProcessingId(session.id);
    try {
      const exited = await parkingApi.registerExit({ session_id: session.id });
      setCompletedExit(exited);
      toast.success(
        `Exit processed for ${exited.vehicle.registration_number}. Fee: ${formatINR(
          exited.calculated_fee
        )}`
      );
      await loadActiveSessions(normalizeRegistrationNumber(searchQuery));
    } catch (err) {
      toast.error(extractApiError(err, "Failed to process vehicle exit."));
    } finally {
      setProcessingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold tracking-tight text-slate-900">
          Vehicle Exit
        </h2>
        <p className="text-sm text-slate-500">
          Select an active parking session to process exit. Duration, parking
          charges, and slot release are computed atomically by the backend.
        </p>
      </div>

      {completedExit && (
        <Card className="border-emerald-200 bg-emerald-50/70">
          <CardContent className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-emerald-600" />
              <div>
                <p className="text-sm font-bold text-emerald-950">
                  Exit Completed — {completedExit.vehicle.registration_number} (Slot{" "}
                  {completedExit.slot.slot_number} Released)
                </p>
                <p className="mt-0.5 text-xs text-emerald-800">
                  Duration: {formatDuration(completedExit.duration_minutes)} •
                  Calculated Fee:{" "}
                  <span className="font-bold">
                    {formatINR(completedExit.calculated_fee)}
                  </span>
                </p>
              </div>
            </div>
            <Button
              size="sm"
              onClick={() =>
                navigate(`/payments?sessionId=${completedExit.id}`)
              }
            >
              <CreditCard className="h-4 w-4" />
              Proceed to Payment
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Search bar */}
      <Card>
        <CardContent className="p-4">
          <form onSubmit={handleSearch} className="flex flex-col gap-3 sm:flex-row">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search active sessions by vehicle registration..."
                aria-label="Search active parking sessions"
                className="h-10 w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 text-sm uppercase"
              />
            </div>
            <Button type="submit" variant="secondary">
              Search
            </Button>
          </form>
        </CardContent>
      </Card>

      {loading ? (
        <Card>
          <CardContent>
            <LoadingSkeleton rows={4} />
          </CardContent>
        </Card>
      ) : error ? (
        <ErrorState
          message={error}
          onRetry={() => loadActiveSessions(normalizeRegistrationNumber(searchQuery))}
        />
      ) : activeSessions.length === 0 ? (
        <EmptyState
          icon={<LogOut className="h-5 w-5" />}
          title="No active parking sessions"
          description="All vehicles have exited, or no active session matches your search."
        />
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>Active Sessions ({activeSessions.length})</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-100 bg-slate-50/70 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-5 py-3">Session</th>
                    <th className="px-5 py-3">Registration</th>
                    <th className="px-5 py-3">Slot</th>
                    <th className="px-5 py-3">Entry Time</th>
                    <th className="px-5 py-3">Status</th>
                    <th className="px-5 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {activeSessions.map((session) => (
                    <tr key={session.id} className="hover:bg-slate-50/80">
                      <td className="px-5 py-3.5 font-medium text-slate-600">
                        #{session.id}
                      </td>
                      <td className="px-5 py-3.5 font-mono font-bold text-slate-900">
                        {session.vehicle.registration_number}
                      </td>
                      <td className="px-5 py-3.5 text-slate-700">
                        {session.slot.slot_number} (Floor {session.slot.floor})
                      </td>
                      <td className="px-5 py-3.5 text-xs text-slate-500">
                        {formatDateTime(session.entry_time)}
                      </td>
                      <td className="px-5 py-3.5">
                        <Badge tone="purple">{session.status}</Badge>
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <Button
                          size="sm"
                          disabled={processingId === session.id}
                          onClick={() => handleExit(session)}
                        >
                          <LogOut className="h-3.5 w-3.5" />
                          {processingId === session.id
                            ? "Processing..."
                            : "Process Exit"}
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
