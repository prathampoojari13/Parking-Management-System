import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { CheckCircle2, LogIn, ParkingSquare } from "lucide-react";
import { toast } from "sonner";
import { parkingApi } from "@/api/client";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import {
  extractApiError,
  formatDateTime,
  normalizeRegistrationNumber,
} from "@/lib/utils";
import { VEHICLE_TYPE_LABELS, type ParkingSession } from "@/types/api";

const entrySchema = z.object({
  registration_number: z
    .string()
    .trim()
    .transform(normalizeRegistrationNumber)
    .refine(
      (val) => /^[A-Z0-9]{3,32}$/.test(val),
      "Enter 3 to 32 alphanumeric characters (spaces/hyphens allowed)."
    ),
  vehicle_type: z.enum(["TWO_WHEELER", "FOUR_WHEELER", "EV", "HEAVY"]),
  owner_name: z.string().trim().max(120).optional(),
  owner_phone: z.string().trim().max(20).optional(),
  notes: z.string().trim().max(500).optional(),
});

type EntryFormValues = z.infer<typeof entrySchema>;

export function VehicleEntryPage() {
  const [allocatedSession, setAllocatedSession] =
    useState<ParkingSession | null>(null);

  const {
    register,
    handleSubmit,
    watch,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<EntryFormValues>({
    resolver: zodResolver(entrySchema),
    defaultValues: {
      registration_number: "",
      vehicle_type: "FOUR_WHEELER",
      owner_name: "",
      owner_phone: "",
      notes: "",
    },
  });

  const regPreview = normalizeRegistrationNumber(
    watch("registration_number") || ""
  );

  const onSubmit = async (values: EntryFormValues) => {
    try {
      const session = await parkingApi.registerEntry({
        registration_number: values.registration_number,
        vehicle_type: values.vehicle_type,
        owner_name: values.owner_name || null,
        owner_phone: values.owner_phone || null,
        notes: values.notes || null,
      });
      setAllocatedSession(session);
      toast.success(
        `Entry confirmed! Allocated slot ${session.slot.slot_number}.`
      );
      reset({
        registration_number: "",
        vehicle_type: values.vehicle_type,
        owner_name: "",
        owner_phone: "",
        notes: "",
      });
    } catch (err) {
      toast.error(extractApiError(err, "Failed to register vehicle entry."));
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold tracking-tight text-slate-900">
          Vehicle Entry
        </h2>
        <p className="text-sm text-slate-500">
          Register an incoming vehicle. The backend automatically allocates the
          best available slot transactionally.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader>
            <div className="flex items-center gap-2">
              <LogIn className="h-4 w-4 text-[#2563EB]" />
              <CardTitle>New Entry Form</CardTitle>
            </div>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              <div>
                <label
                  htmlFor="registration_number"
                  className="mb-1 block text-xs font-semibold text-slate-700"
                >
                  Vehicle Registration Number *
                </label>
                <input
                  id="registration_number"
                  {...register("registration_number")}
                  placeholder="e.g. MH-12 AB 1234"
                  className="h-11 w-full rounded-xl border border-slate-200 px-3.5 text-sm font-medium uppercase tracking-wide"
                />
                {regPreview && (
                  <p className="mt-1 text-[11px] text-slate-500">
                    Normalized ID:{" "}
                    <span className="font-mono font-semibold text-slate-800">
                      {regPreview}
                    </span>
                  </p>
                )}
                {errors.registration_number && (
                  <p className="mt-1 text-xs text-rose-600">
                    {errors.registration_number.message}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="entry_vehicle_type"
                  className="mb-1 block text-xs font-semibold text-slate-700"
                >
                  Vehicle Type *
                </label>
                <select
                  id="entry_vehicle_type"
                  {...register("vehicle_type")}
                  className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm"
                >
                  <option value="FOUR_WHEELER">Four Wheeler</option>
                  <option value="TWO_WHEELER">Two Wheeler</option>
                  <option value="EV">Electric Vehicle</option>
                  <option value="HEAVY">Heavy Vehicle</option>
                </select>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="owner_name"
                    className="mb-1 block text-xs font-semibold text-slate-700"
                  >
                    Owner Name (Optional)
                  </label>
                  <input
                    id="owner_name"
                    {...register("owner_name")}
                    placeholder="Driver or owner name"
                    className="h-10 w-full rounded-xl border border-slate-200 px-3 text-sm"
                  />
                </div>
                <div>
                  <label
                    htmlFor="owner_phone"
                    className="mb-1 block text-xs font-semibold text-slate-700"
                  >
                    Phone Number (Optional)
                  </label>
                  <input
                    id="owner_phone"
                    {...register("owner_phone")}
                    placeholder="+91 98765 43210"
                    className="h-10 w-full rounded-xl border border-slate-200 px-3 text-sm"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="entry_notes"
                  className="mb-1 block text-xs font-semibold text-slate-700"
                >
                  Notes (Optional)
                </label>
                <textarea
                  id="entry_notes"
                  rows={2}
                  {...register("notes")}
                  placeholder="Optional gate or inspection notes..."
                  className="w-full rounded-xl border border-slate-200 p-3 text-sm"
                />
              </div>

              <Button type="submit" size="lg" disabled={isSubmitting} className="w-full">
                {isSubmitting
                  ? "Allocating Slot..."
                  : "Register Entry & Allocate Slot"}
              </Button>
            </form>
          </CardContent>
        </Card>

        {/* Confirmation Panel */}
        <Card className="lg:col-span-5">
          <CardHeader>
            <div className="flex items-center gap-2">
              <ParkingSquare className="h-4 w-4 text-[#2563EB]" />
              <CardTitle>Allocation Confirmation</CardTitle>
            </div>
          </CardHeader>
          <CardContent>
            {allocatedSession ? (
              <div className="space-y-4">
                <div className="flex items-center gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4">
                  <CheckCircle2 className="h-7 w-7 shrink-0 text-emerald-600" />
                  <div>
                    <p className="text-sm font-bold text-emerald-900">
                      Slot {allocatedSession.slot.slot_number} Allocated
                    </p>
                    <p className="text-xs text-emerald-700">
                      Floor {allocatedSession.slot.floor} • Session #
                      {allocatedSession.id}
                    </p>
                  </div>
                </div>

                <dl className="grid grid-cols-2 gap-3 rounded-xl bg-slate-50 p-4 text-xs">
                  <div>
                    <dt className="text-slate-500">Registration</dt>
                    <dd className="mt-0.5 font-mono text-sm font-bold text-slate-900">
                      {allocatedSession.vehicle.registration_number}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Vehicle Type</dt>
                    <dd className="mt-0.5 font-semibold text-slate-800">
                      {VEHICLE_TYPE_LABELS[allocatedSession.vehicle.vehicle_type]}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Entry Time</dt>
                    <dd className="mt-0.5 font-medium text-slate-800">
                      {formatDateTime(allocatedSession.entry_time)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Status</dt>
                    <dd className="mt-0.5">
                      <Badge tone="purple">{allocatedSession.status}</Badge>
                    </dd>
                  </div>
                </dl>
              </div>
            ) : (
              <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 p-6 text-center text-xs text-slate-500">
                Submit the vehicle entry form to receive an automatically
                allocated parking slot and session ticket.
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
