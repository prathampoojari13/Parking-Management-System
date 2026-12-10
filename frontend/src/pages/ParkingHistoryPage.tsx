import { useCallback, useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Clock, Search } from "lucide-react";
import { parkingApi } from "@/api/client";
import { Badge, statusTone } from "@/components/ui/Badge";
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
import type { ParkingSession, SessionStatus } from "@/types/api";

const PAGE_SIZE = 15;

export function ParkingHistoryPage() {
  const [sessions, setSessions] = useState<ParkingSession[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchInput, setSearchInput] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<SessionStatus | "ALL">(
    "ALL"
  );
  const [page, setPage] = useState(0);

  const loadSessions = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await parkingApi.listSessions({
        registration_number: appliedSearch || undefined,
        status: statusFilter === "ALL" ? undefined : statusFilter,
        limit: PAGE_SIZE,
        offset: page * PAGE_SIZE,
      });
      setSessions(data);
    } catch (err) {
      setError(extractApiError(err, "Failed to load parking history."));
    } finally {
      setLoading(false);
    }
  }, [appliedSearch, statusFilter, page]);

  useEffect(() => {
    loadSessions();
  }, [loadSessions]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(0);
    setAppliedSearch(normalizeRegistrationNumber(searchInput));
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold tracking-tight text-slate-900">
          Parking History
        </h2>
        <p className="text-sm text-slate-500">
          Search and inspect active, completed, and cancelled parking sessions.
        </p>
      </div>

      <Card>
        <CardContent className="p-4">
          <form
            onSubmit={handleSearch}
            className="flex flex-col gap-3 md:flex-row md:items-center"
          >
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search by vehicle registration number..."
                aria-label="Search parking history by registration number"
                className="h-10 w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 text-sm uppercase"
              />
            </div>

            <select
              aria-label="Filter sessions by status"
              value={statusFilter}
              onChange={(e) => {
                setPage(0);
                setStatusFilter(e.target.value as SessionStatus | "ALL");
              }}
              className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-700"
            >
              <option value="ALL">All Statuses</option>
              <option value="ACTIVE">Active</option>
              <option value="COMPLETED">Completed</option>
              <option value="CANCELLED">Cancelled</option>
            </select>

            <Button type="submit" variant="secondary">
              Search
            </Button>
          </form>
        </CardContent>
      </Card>

      {loading ? (
        <Card>
          <CardContent>
            <LoadingSkeleton rows={5} />
          </CardContent>
        </Card>
      ) : error ? (
        <ErrorState message={error} onRetry={loadSessions} />
      ) : sessions.length === 0 ? (
        <EmptyState
          icon={<Clock className="h-5 w-5" />}
          title="No parking sessions found"
          description="No records matched your current search or filter criteria."
        />
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>Session Records</CardTitle>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={page === 0}
                onClick={() => setPage((p) => Math.max(0, p - 1))}
              >
                <ChevronLeft className="h-4 w-4" />
                Prev
              </Button>
              <span className="text-xs font-medium text-slate-500">
                Page {page + 1}
              </span>
              <Button
                variant="outline"
                size="sm"
                disabled={sessions.length < PAGE_SIZE}
                onClick={() => setPage((p) => p + 1)}
              >
                Next
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-100 bg-slate-50/70 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-5 py-3">ID</th>
                    <th className="px-5 py-3">Vehicle</th>
                    <th className="px-5 py-3">Slot</th>
                    <th className="px-5 py-3">Entry Time</th>
                    <th className="px-5 py-3">Exit Time</th>
                    <th className="px-5 py-3">Duration</th>
                    <th className="px-5 py-3">Fee</th>
                    <th className="px-5 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {sessions.map((s) => (
                    <tr key={s.id} className="hover:bg-slate-50/80">
                      <td className="px-5 py-3.5 text-slate-500">#{s.id}</td>
                      <td className="px-5 py-3.5 font-mono font-bold text-slate-900">
                        {s.vehicle.registration_number}
                      </td>
                      <td className="px-5 py-3.5 text-slate-700">
                        {s.slot.slot_number}
                      </td>
                      <td className="px-5 py-3.5 text-xs text-slate-500">
                        {formatDateTime(s.entry_time)}
                      </td>
                      <td className="px-5 py-3.5 text-xs text-slate-500">
                        {formatDateTime(s.exit_time)}
                      </td>
                      <td className="px-5 py-3.5 text-slate-700">
                        {formatDuration(s.duration_minutes)}
                      </td>
                      <td className="px-5 py-3.5 font-semibold text-slate-900">
                        {s.calculated_fee ? formatINR(s.calculated_fee) : "—"}
                      </td>
                      <td className="px-5 py-3.5">
                        <Badge tone={statusTone(s.status)}>{s.status}</Badge>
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
