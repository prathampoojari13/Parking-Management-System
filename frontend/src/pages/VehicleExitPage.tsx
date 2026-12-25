import { useCallback, useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { CheckCircle2, Loader2, LogOut, Search } from "lucide-react";
import { toast } from "sonner";
import { parkingApi } from "@/api/client";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Modal } from "@/components/ui/Modal";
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
import type { ParkingExitPreview, ParkingSession } from "@/types/api";

export function VehicleExitPage() {
  const [activeSessions, setActiveSessions] = useState<ParkingSession[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");

  const [previewLoadingId, setPreviewLoadingId] = useState<number | null>(null);
  const [exitPreview, setExitPreview] = useState<ParkingExitPreview | null>(null);
  const [confirming, setConfirming] = useState(false);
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

  const handleRequestPreview = async (session: ParkingSession) => {
    setPreviewLoadingId(session.id);
    try {
      const preview = await parkingApi.previewExit(session.id);
      setExitPreview(preview);
    } catch (err) {
      toast.error(
        extractApiError(err, "Failed to calculate exit charge preview.")
      );
    } finally {
      setPreviewLoadingId(null);
    }
  };

  const handleConfirmExit = async () => {
    if (!exitPreview) return;
    setConfirming(true);
    try {
      const exited = await parkingApi.registerExit({
        session_id: exitPreview.session_id,
      });
      setCompletedExit(exited);
      setExitPreview(null);
      toast.success(
        `Exit confirmed for ${exited.vehicle.registration_number}. Slot ${exited.slot.slot_number} is now Available.`
      );
      await loadActiveSessions(normalizeRegistrationNumber(searchQuery));
    } catch (err) {
      toast.error(extractApiError(err, "Failed to process vehicle exit."));
    } finally {
      setConfirming(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold tracking-tight text-slate-900">
          Vehicle Exit
        </h2>
        <p className="text-sm text-slate-500">
          Select a parked vehicle to review backend-calculated duration and
          charges before confirming exit.
        </p>
      </div>

      <AnimatePresence>
        {completedExit && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22 }}
          >
            <Card className="border-emerald-200 bg-emerald-50/80">
              <CardContent className="flex items-start gap-3 p-5">
                <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-emerald-600" />
                <div>
                  <p className="text-sm font-bold text-emerald-950">
                    Exit Completed — {completedExit.vehicle.registration_number}{" "}
                    (Slot {completedExit.slot.slot_number} Released)
                  </p>
                  <p className="mt-0.5 text-xs text-emerald-800">
                    Exit Time: {formatDateTime(completedExit.exit_time)} •
                    Duration: {formatDuration(completedExit.duration_minutes)} •
                    Final Charge:{" "}
                    <span className="font-bold">
                      {formatINR(completedExit.calculated_fee)}
                    </span>
                  </p>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        )}
      </AnimatePresence>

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
            <CardTitle>Currently Parked Vehicles ({activeSessions.length})</CardTitle>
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
                          disabled={previewLoadingId === session.id}
                          onClick={() => handleRequestPreview(session)}
                        >
                          {previewLoadingId === session.id ? (
                            <>
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              Calculating...
                            </>
                          ) : (
                            <>
                              <LogOut className="h-3.5 w-3.5" />
                              Review Exit & Charge
                            </>
                          )}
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

      {/* Exit Charge Confirmation Modal */}
      <Modal
        open={exitPreview !== null}
        onClose={() => !confirming && setExitPreview(null)}
        title="Confirm Vehicle Exit"
        description="Duration and payable charge calculated by the backend."
      >
        {exitPreview && (
          <div className="space-y-4">
            <dl className="grid grid-cols-2 gap-3 rounded-xl bg-slate-50 p-4 text-xs">
              <div>
                <dt className="text-slate-500">Vehicle</dt>
                <dd className="mt-0.5 font-mono text-sm font-bold text-slate-900">
                  {exitPreview.registration_number}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">Parking Slot</dt>
                <dd className="mt-0.5 font-semibold text-slate-800">
                  {exitPreview.slot_number} (Floor {exitPreview.floor})
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">Entry Time</dt>
                <dd className="mt-0.5 text-slate-700">
                  {formatDateTime(exitPreview.entry_time)}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">Duration</dt>
                <dd className="mt-0.5 font-semibold text-slate-800">
                  {formatDuration(exitPreview.duration_minutes)}
                </dd>
              </div>
            </dl>

            <div className="flex items-center justify-between rounded-2xl border border-blue-200 bg-blue-50 px-4 py-3">
              <span className="text-xs font-semibold uppercase tracking-wider text-blue-800">
                Amount Payable
              </span>
              <motion.span
                key={exitPreview.estimated_fee}
                initial={{ scale: 0.92, opacity: 0.6 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ duration: 0.2 }}
                className="text-2xl font-extrabold text-[#1D4ED8]"
              >
                {formatINR(exitPreview.estimated_fee)}
              </motion.span>
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <Button
                type="button"
                variant="outline"
                disabled={confirming}
                onClick={() => setExitPreview(null)}
              >
                Cancel
              </Button>
              <Button onClick={handleConfirmExit} disabled={confirming}>
                {confirming ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Completing Exit...
                  </>
                ) : (
                  "Confirm Exit & Release Slot"
                )}
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
