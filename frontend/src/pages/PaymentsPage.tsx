import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { CreditCard, XCircle } from "lucide-react";
import { toast } from "sonner";
import { parkingApi } from "@/api/client";
import { Badge, statusTone } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import {
  EmptyState,
  ErrorState,
  LoadingSkeleton,
} from "@/components/ui/StateViews";
import { extractApiError, formatDateTime, formatINR } from "@/lib/utils";
import type {
  ParkingSession,
  Payment,
  PaymentMethod,
  PaymentStatus,
} from "@/types/api";

export function PaymentsPage() {
  const [searchParams] = useSearchParams();
  const initialSessionId = searchParams.get("sessionId") ?? "";

  const [payments, setPayments] = useState<Payment[]>([]);
  const [completedSessions, setCompletedSessions] = useState<ParkingSession[]>(
    []
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<PaymentStatus | "ALL">(
    "ALL"
  );

  const [sessionId, setSessionId] = useState(initialSessionId);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("UPI");
  const [txnRef, setTxnRef] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [payRes, sessRes] = await Promise.all([
        parkingApi.listPayments({
          status: statusFilter === "ALL" ? undefined : statusFilter,
        }),
        parkingApi.listSessions({ status: "COMPLETED", limit: 50 }),
      ]);
      setPayments(payRes);
      setCompletedSessions(sessRes);
    } catch (err) {
      setError(extractApiError(err, "Failed to load payment records."));
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const unpaidSessions = completedSessions.filter(
    (s) => !s.payments.some((p) => p.status === "PAID")
  );

  const handlePay = async (e: React.FormEvent) => {
    e.preventDefault();
    const idNum = Number(sessionId);
    if (!idNum || idNum < 1) {
      toast.error("Select or enter a valid completed Session ID.");
      return;
    }
    setSubmitting(true);
    try {
      const paid = await parkingApi.processPayment({
        session_id: idNum,
        payment_method: paymentMethod,
        transaction_reference: txnRef.trim() || null,
      });
      toast.success(
        `Payment ${formatINR(paid.amount)} confirmed (${paid.transaction_reference ?? "PAID"}).`
      );
      setSessionId("");
      setTxnRef("");
      await loadData();
    } catch (err) {
      toast.error(extractApiError(err, "Payment failed."));
    } finally {
      setSubmitting(false);
    }
  };

  const handleRecordFailure = async () => {
    const idNum = Number(sessionId);
    if (!idNum || idNum < 1) {
      toast.error("Select or enter a valid completed Session ID first.");
      return;
    }
    setSubmitting(true);
    try {
      await parkingApi.recordPaymentFailure({
        session_id: idNum,
        payment_method: paymentMethod,
        failure_reason: "Recorded manually as failed by operator",
        transaction_reference: txnRef.trim() || null,
      });
      toast.warning("Payment failure recorded.");
      await loadData();
    } catch (err) {
      toast.error(extractApiError(err, "Could not record payment failure."));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold tracking-tight text-slate-900">
          Payments
        </h2>
        <p className="text-sm text-slate-500">
          Record payments for completed sessions. Amounts are always enforced by
          the backend from calculated session fees.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Payment Form */}
        <Card className="lg:col-span-4">
          <CardHeader>
            <div className="flex items-center gap-2">
              <CreditCard className="h-4 w-4 text-[#2563EB]" />
              <CardTitle>Record Payment</CardTitle>
            </div>
          </CardHeader>
          <CardContent>
            <form onSubmit={handlePay} className="space-y-4">
              {unpaidSessions.length > 0 && (
                <div>
                  <label
                    htmlFor="pending_session_select"
                    className="mb-1 block text-xs font-semibold text-slate-700"
                  >
                    Pending Completed Sessions
                  </label>
                  <select
                    id="pending_session_select"
                    value={sessionId}
                    onChange={(e) => setSessionId(e.target.value)}
                    className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm"
                  >
                    <option value="">-- Select session --</option>
                    {unpaidSessions.map((s) => (
                      <option key={s.id} value={s.id}>
                        #{s.id} • {s.vehicle.registration_number} (
                        {formatINR(s.calculated_fee)})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label
                  htmlFor="payment_session_id"
                  className="mb-1 block text-xs font-semibold text-slate-700"
                >
                  Session ID *
                </label>
                <input
                  id="payment_session_id"
                  type="number"
                  min={1}
                  value={sessionId}
                  onChange={(e) => setSessionId(e.target.value)}
                  placeholder="Enter completed session ID"
                  className="h-10 w-full rounded-xl border border-slate-200 px-3 text-sm"
                />
              </div>

              <div>
                <label
                  htmlFor="payment_method"
                  className="mb-1 block text-xs font-semibold text-slate-700"
                >
                  Payment Method
                </label>
                <select
                  id="payment_method"
                  value={paymentMethod}
                  onChange={(e) =>
                    setPaymentMethod(e.target.value as PaymentMethod)
                  }
                  className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm"
                >
                  <option value="UPI">UPI</option>
                  <option value="CASH">Cash</option>
                  <option value="CARD">Card</option>
                  <option value="ONLINE">Online</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="txn_ref"
                  className="mb-1 block text-xs font-semibold text-slate-700"
                >
                  Transaction Reference (Optional)
                </label>
                <input
                  id="txn_ref"
                  value={txnRef}
                  onChange={(e) => setTxnRef(e.target.value)}
                  placeholder="Auto-generated if left blank"
                  className="h-10 w-full rounded-xl border border-slate-200 px-3 text-sm"
                />
              </div>

              <div className="flex flex-col gap-2 pt-1">
                <Button type="submit" disabled={submitting}>
                  {submitting ? "Processing..." : "Confirm Payment"}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  disabled={submitting}
                  onClick={handleRecordFailure}
                >
                  <XCircle className="h-4 w-4 text-rose-600" />
                  Record Failed Attempt
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>

        {/* Payment History */}
        <Card className="lg:col-span-8">
          <CardHeader>
            <CardTitle>Payment History</CardTitle>
            <select
              aria-label="Filter payments by status"
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value as PaymentStatus | "ALL")
              }
              className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700"
            >
              <option value="ALL">All Statuses</option>
              <option value="PAID">Paid</option>
              <option value="PENDING">Pending</option>
              <option value="FAILED">Failed</option>
              <option value="REFUNDED">Refunded</option>
            </select>
          </CardHeader>
          <CardContent className="p-0">
            {loading ? (
              <div className="p-5">
                <LoadingSkeleton rows={4} />
              </div>
            ) : error ? (
              <div className="p-5">
                <ErrorState message={error} onRetry={loadData} />
              </div>
            ) : payments.length === 0 ? (
              <div className="p-5">
                <EmptyState
                  title="No payment records found"
                  description="Payments are created when vehicles exit and settled here."
                />
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-100 bg-slate-50/70 text-xs font-semibold uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="px-5 py-3">ID</th>
                      <th className="px-5 py-3">Session</th>
                      <th className="px-5 py-3">Amount</th>
                      <th className="px-5 py-3">Method</th>
                      <th className="px-5 py-3">Status</th>
                      <th className="px-5 py-3">Reference</th>
                      <th className="px-5 py-3">Timestamp</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {payments.map((p) => (
                      <tr key={p.id} className="hover:bg-slate-50/80">
                        <td className="px-5 py-3.5 text-slate-600">#{p.id}</td>
                        <td className="px-5 py-3.5 font-medium text-slate-800">
                          Session #{p.session_id}
                        </td>
                        <td className="px-5 py-3.5 font-bold text-slate-900">
                          {formatINR(p.amount)}
                        </td>
                        <td className="px-5 py-3.5 text-slate-700">
                          {p.payment_method}
                        </td>
                        <td className="px-5 py-3.5">
                          <Badge tone={statusTone(p.status)}>{p.status}</Badge>
                        </td>
                        <td className="px-5 py-3.5 font-mono text-xs text-slate-500">
                          {p.transaction_reference ?? "—"}
                        </td>
                        <td className="px-5 py-3.5 text-xs text-slate-500">
                          {formatDateTime(p.paid_at ?? p.created_at)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
