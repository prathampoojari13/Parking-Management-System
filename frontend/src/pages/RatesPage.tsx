import { useCallback, useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { IndianRupee } from "lucide-react";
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
import { extractApiError, formatDateTime, formatINR } from "@/lib/utils";
import {
  VEHICLE_TYPE_LABELS,
  type ParkingRate,
  type VehicleType,
} from "@/types/api";

const rateSchema = z.object({
  vehicle_type: z.enum(["TWO_WHEELER", "FOUR_WHEELER", "EV", "HEAVY"]),
  base_rate: z.coerce.number().min(0, "Base rate must be >= 0"),
  base_hours: z.coerce.number().int().min(1, "Min 1 hour").max(24, "Max 24 hours"),
  hourly_rate: z.coerce.number().min(0, "Hourly rate must be >= 0"),
  daily_max_rate: z
    .string()
    .optional()
    .refine(
      (v) => !v || v.trim() === "" || (!Number.isNaN(Number(v)) && Number(v) >= 0),
      "Daily max must be >= 0"
    ),
  is_active: z.boolean().default(true),
});

type RateFormValues = z.infer<typeof rateSchema>;

export function RatesPage() {
  const [rates, setRates] = useState<ParkingRate[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<RateFormValues>({
    resolver: zodResolver(rateSchema),
    defaultValues: {
      vehicle_type: "FOUR_WHEELER",
      base_rate: 30,
      base_hours: 1,
      hourly_rate: 20,
      daily_max_rate: "200",
      is_active: true,
    },
  });

  const loadRates = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await parkingApi.listRates(false);
      setRates(data);
    } catch (err) {
      setError(extractApiError(err, "Failed to load parking rates."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRates();
  }, [loadRates]);

  const populateForm = (rate: ParkingRate) => {
    setValue("vehicle_type", rate.vehicle_type);
    setValue("base_rate", Number(rate.base_rate));
    setValue("base_hours", rate.base_hours);
    setValue("hourly_rate", Number(rate.hourly_rate));
    setValue("daily_max_rate", rate.daily_max_rate ?? "");
    setValue("is_active", rate.is_active);
  };

  const onSubmit = async (values: RateFormValues) => {
    const parsedDailyMax =
      values.daily_max_rate && values.daily_max_rate.trim() !== ""
        ? Number(values.daily_max_rate).toFixed(2)
        : null;
    try {
      const updated = await parkingApi.upsertRate({
        vehicle_type: values.vehicle_type as VehicleType,
        base_rate: values.base_rate.toFixed(2),
        base_hours: values.base_hours,
        hourly_rate: values.hourly_rate.toFixed(2),
        daily_max_rate: parsedDailyMax,
        is_active: values.is_active,
      });
      toast.success(
        `Saved rate for ${VEHICLE_TYPE_LABELS[updated.vehicle_type]}.`
      );
      await loadRates();
    } catch (err) {
      toast.error(extractApiError(err, "Failed to update parking rate."));
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold tracking-tight text-slate-900">
          Parking Charges
        </h2>
        <p className="text-sm text-slate-500">
          Configure backend billing tiers per vehicle type. All exit charges are
          calculated using these stored rates.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-5">
          <CardHeader>
            <div className="flex items-center gap-2">
              <IndianRupee className="h-4 w-4 text-[#2563EB]" />
              <CardTitle>Create or Update Rate</CardTitle>
            </div>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              <div>
                <label
                  htmlFor="rate_vehicle_type"
                  className="mb-1 block text-xs font-semibold text-slate-700"
                >
                  Vehicle Type
                </label>
                <select
                  id="rate_vehicle_type"
                  {...register("vehicle_type")}
                  className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm"
                >
                  <option value="FOUR_WHEELER">Four Wheeler</option>
                  <option value="TWO_WHEELER">Two Wheeler</option>
                  <option value="EV">Electric Vehicle</option>
                  <option value="HEAVY">Heavy Vehicle</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="base_rate"
                    className="mb-1 block text-xs font-semibold text-slate-700"
                  >
                    Base Rate (₹)
                  </label>
                  <input
                    id="base_rate"
                    type="number"
                    step="0.01"
                    {...register("base_rate")}
                    className="h-10 w-full rounded-xl border border-slate-200 px-3 text-sm"
                  />
                  {errors.base_rate && (
                    <p className="mt-1 text-xs text-rose-600">
                      {errors.base_rate.message}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="base_hours"
                    className="mb-1 block text-xs font-semibold text-slate-700"
                  >
                    Base Hours
                  </label>
                  <input
                    id="base_hours"
                    type="number"
                    min={1}
                    max={24}
                    {...register("base_hours")}
                    className="h-10 w-full rounded-xl border border-slate-200 px-3 text-sm"
                  />
                  {errors.base_hours && (
                    <p className="mt-1 text-xs text-rose-600">
                      {errors.base_hours.message}
                    </p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="hourly_rate"
                    className="mb-1 block text-xs font-semibold text-slate-700"
                  >
                    Hourly Rate After Base (₹)
                  </label>
                  <input
                    id="hourly_rate"
                    type="number"
                    step="0.01"
                    {...register("hourly_rate")}
                    className="h-10 w-full rounded-xl border border-slate-200 px-3 text-sm"
                  />
                  {errors.hourly_rate && (
                    <p className="mt-1 text-xs text-rose-600">
                      {errors.hourly_rate.message}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="daily_max_rate"
                    className="mb-1 block text-xs font-semibold text-slate-700"
                  >
                    Daily Max Cap (₹)
                  </label>
                  <input
                    id="daily_max_rate"
                    type="number"
                    step="0.01"
                    {...register("daily_max_rate")}
                    placeholder="Optional"
                    className="h-10 w-full rounded-xl border border-slate-200 px-3 text-sm"
                  />
                  {errors.daily_max_rate && (
                    <p className="mt-1 text-xs text-rose-600">
                      {errors.daily_max_rate.message}
                    </p>
                  )}
                </div>
              </div>

              <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
                <input
                  type="checkbox"
                  {...register("is_active")}
                  className="rounded"
                />
                Rate active
              </label>

              <Button type="submit" disabled={isSubmitting} className="w-full">
                {isSubmitting ? "Saving..." : "Save Parking Rate"}
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card className="lg:col-span-7">
          <CardHeader>
            <CardTitle>Configured Rates</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            {loading ? (
              <div className="p-5">
                <LoadingSkeleton rows={4} />
              </div>
            ) : error ? (
              <div className="p-5">
                <ErrorState message={error} onRetry={loadRates} />
              </div>
            ) : rates.length === 0 ? (
              <div className="p-5">
                <EmptyState
                  title="No parking rates configured"
                  description="Use the form on the left to add rates for your vehicle types."
                />
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-100 bg-slate-50/70 text-xs font-semibold uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="px-5 py-3">Vehicle Type</th>
                      <th className="px-5 py-3">Base</th>
                      <th className="px-5 py-3">Hourly</th>
                      <th className="px-5 py-3">Daily Max</th>
                      <th className="px-5 py-3">Status</th>
                      <th className="px-5 py-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {rates.map((r) => (
                      <tr key={r.id} className="hover:bg-slate-50/80">
                        <td className="px-5 py-3.5 font-semibold text-slate-900">
                          {VEHICLE_TYPE_LABELS[r.vehicle_type]}
                          <p className="text-[11px] font-normal text-slate-400">
                            Updated {formatDateTime(r.updated_at)}
                          </p>
                        </td>
                        <td className="px-5 py-3.5">
                          {formatINR(r.base_rate)} ({r.base_hours}h)
                        </td>
                        <td className="px-5 py-3.5">
                          {formatINR(r.hourly_rate)}/hr
                        </td>
                        <td className="px-5 py-3.5">
                          {r.daily_max_rate ? formatINR(r.daily_max_rate) : "—"}
                        </td>
                        <td className="px-5 py-3.5">
                          <Badge tone={r.is_active ? "green" : "gray"}>
                            {r.is_active ? "Active" : "Inactive"}
                          </Badge>
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => populateForm(r)}
                          >
                            Edit
                          </Button>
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
