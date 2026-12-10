import { useCallback, useEffect, useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Edit3, ParkingSquare, Plus, Search } from "lucide-react";
import { toast } from "sonner";
import { parkingApi } from "@/api/client";
import { Badge, statusTone } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Modal } from "@/components/ui/Modal";
import {
  EmptyState,
  ErrorState,
  LoadingSkeleton,
} from "@/components/ui/StateViews";
import { cn, extractApiError, formatDateTime } from "@/lib/utils";
import {
  VEHICLE_TYPE_LABELS,
  type ParkingSlot,
  type SlotStatus,
  type VehicleType,
} from "@/types/api";

const createSlotSchema = z.object({
  slot_number: z
    .string()
    .trim()
    .min(1, "Slot number is required")
    .max(32, "Max 32 characters"),
  floor: z.string().trim().min(1, "Floor is required").max(32),
  vehicle_type: z.enum(["TWO_WHEELER", "FOUR_WHEELER", "EV", "HEAVY"]),
  is_active: z.boolean().default(true),
});

type CreateSlotValues = z.infer<typeof createSlotSchema>;

export function SlotsPage() {
  const [slots, setSlots] = useState<ParkingSlot[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<SlotStatus | "ALL">("ALL");
  const [typeFilter, setTypeFilter] = useState<VehicleType | "ALL">("ALL");

  const [createOpen, setCreateOpen] = useState(false);
  const [editingSlot, setEditingSlot] = useState<ParkingSlot | null>(null);
  const [editFloor, setEditFloor] = useState("");
  const [editStatus, setEditStatus] = useState<SlotStatus>("AVAILABLE");
  const [editActive, setEditActive] = useState(true);
  const [saving, setSaving] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<CreateSlotValues>({
    resolver: zodResolver(createSlotSchema),
    defaultValues: {
      slot_number: "",
      floor: "1",
      vehicle_type: "FOUR_WHEELER",
      is_active: true,
    },
  });

  const loadSlots = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await parkingApi.listSlots({
        status: statusFilter === "ALL" ? undefined : statusFilter,
        vehicle_type: typeFilter === "ALL" ? undefined : typeFilter,
      });
      setSlots(data);
    } catch (err) {
      setError(extractApiError(err, "Failed to load parking slots."));
    } finally {
      setLoading(false);
    }
  }, [statusFilter, typeFilter]);

  useEffect(() => {
    loadSlots();
  }, [loadSlots]);

  const filteredSlots = useMemo(() => {
    const q = search.trim().toUpperCase();
    if (!q) return slots;
    return slots.filter(
      (s) =>
        s.slot_number.toUpperCase().includes(q) ||
        s.floor.toUpperCase().includes(q)
    );
  }, [slots, search]);

  const onCreateSlot = async (values: CreateSlotValues) => {
    try {
      const created = await parkingApi.createSlot({
        ...values,
        slot_number: values.slot_number.toUpperCase(),
      });
      toast.success(`Slot ${created.slot_number} created.`);
      setCreateOpen(false);
      reset();
      await loadSlots();
    } catch (err) {
      toast.error(extractApiError(err, "Failed to create slot."));
    }
  };

  const openEdit = (slot: ParkingSlot) => {
    setEditingSlot(slot);
    setEditFloor(slot.floor);
    setEditStatus(slot.status);
    setEditActive(slot.is_active);
  };

  const onSaveEdit = async () => {
    if (!editingSlot) return;
    setSaving(true);
    try {
      const updated = await parkingApi.updateSlot(editingSlot.id, {
        floor: editFloor,
        status: editStatus,
        is_active: editActive,
      });
      toast.success(`Slot ${updated.slot_number} updated.`);
      setEditingSlot(null);
      await loadSlots();
    } catch (err) {
      toast.error(extractApiError(err, "Failed to update slot."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-slate-900">
            Parking Slots
          </h2>
          <p className="text-sm text-slate-500">
            Create, inspect, and manage slot availability across floors.
          </p>
        </div>
        <Button onClick={() => setCreateOpen(true)}>
          <Plus className="h-4 w-4" />
          Add Parking Slot
        </Button>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="flex flex-col gap-3 p-4 md:flex-row md:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by slot number or floor..."
              aria-label="Search parking slots"
              className="h-10 w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 text-sm text-slate-800 placeholder:text-slate-400"
            />
          </div>
          <select
            aria-label="Filter by slot status"
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as SlotStatus | "ALL")
            }
            className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-700"
          >
            <option value="ALL">All Statuses</option>
            <option value="AVAILABLE">Available</option>
            <option value="OCCUPIED">Occupied</option>
            <option value="MAINTENANCE">Maintenance</option>
          </select>
          <select
            aria-label="Filter by vehicle type"
            value={typeFilter}
            onChange={(e) =>
              setTypeFilter(e.target.value as VehicleType | "ALL")
            }
            className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-700"
          >
            <option value="ALL">All Vehicle Types</option>
            <option value="TWO_WHEELER">Two Wheeler</option>
            <option value="FOUR_WHEELER">Four Wheeler</option>
            <option value="EV">Electric Vehicle</option>
            <option value="HEAVY">Heavy Vehicle</option>
          </select>
        </CardContent>
      </Card>

      {loading ? (
        <Card>
          <CardContent>
            <LoadingSkeleton rows={5} />
          </CardContent>
        </Card>
      ) : error ? (
        <ErrorState message={error} onRetry={loadSlots} />
      ) : filteredSlots.length === 0 ? (
        <EmptyState
          icon={<ParkingSquare className="h-5 w-5" />}
          title="No parking slots found"
          description="Try clearing your filters or add a new parking slot."
          action={
            <Button size="sm" onClick={() => setCreateOpen(true)}>
              <Plus className="h-4 w-4" />
              Add Parking Slot
            </Button>
          }
        />
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>Slot Inventory ({filteredSlots.length})</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-100 bg-slate-50/70 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-5 py-3">Slot</th>
                    <th className="px-5 py-3">Floor</th>
                    <th className="px-5 py-3">Vehicle Type</th>
                    <th className="px-5 py-3">Status</th>
                    <th className="px-5 py-3">Active</th>
                    <th className="px-5 py-3">Last Updated</th>
                    <th className="px-5 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredSlots.map((slot) => (
                    <tr
                      key={slot.id}
                      className="transition-colors hover:bg-slate-50/80"
                    >
                      <td className="px-5 py-3.5 font-bold text-slate-900">
                        <span
                          className={cn(
                            "inline-block rounded-lg border px-2.5 py-1 text-xs",
                            slot.status === "AVAILABLE" &&
                              "border-emerald-200 bg-emerald-50 text-emerald-700",
                            slot.status === "OCCUPIED" &&
                              "border-rose-200 bg-rose-50 text-rose-700",
                            slot.status === "MAINTENANCE" &&
                              "border-slate-200 bg-slate-100 text-slate-600"
                          )}
                        >
                          {slot.slot_number}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-slate-700">{slot.floor}</td>
                      <td className="px-5 py-3.5 text-slate-700">
                        {VEHICLE_TYPE_LABELS[slot.vehicle_type]}
                      </td>
                      <td className="px-5 py-3.5">
                        <Badge tone={statusTone(slot.status)}>
                          {slot.status}
                        </Badge>
                      </td>
                      <td className="px-5 py-3.5">
                        <Badge tone={slot.is_active ? "blue" : "gray"}>
                          {slot.is_active ? "Active" : "Disabled"}
                        </Badge>
                      </td>
                      <td className="px-5 py-3.5 text-xs text-slate-500">
                        {formatDateTime(slot.updated_at)}
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => openEdit(slot)}
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                          Edit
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

      {/* Create Slot Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Add Parking Slot"
        description="Register a new physical parking bay in the system."
      >
        <form onSubmit={handleSubmit(onCreateSlot)} className="space-y-4">
          <div>
            <label
              htmlFor="slot_number"
              className="mb-1 block text-xs font-semibold text-slate-700"
            >
              Slot Number
            </label>
            <input
              id="slot_number"
              {...register("slot_number")}
              placeholder="e.g. A-101"
              className="h-10 w-full rounded-xl border border-slate-200 px-3 text-sm uppercase"
            />
            {errors.slot_number && (
              <p className="mt-1 text-xs text-rose-600">
                {errors.slot_number.message}
              </p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="floor"
                className="mb-1 block text-xs font-semibold text-slate-700"
              >
                Floor
              </label>
              <input
                id="floor"
                {...register("floor")}
                placeholder="e.g. 1 or B1"
                className="h-10 w-full rounded-xl border border-slate-200 px-3 text-sm"
              />
              {errors.floor && (
                <p className="mt-1 text-xs text-rose-600">
                  {errors.floor.message}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="vehicle_type"
                className="mb-1 block text-xs font-semibold text-slate-700"
              >
                Vehicle Type
              </label>
              <select
                id="vehicle_type"
                {...register("vehicle_type")}
                className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm"
              >
                <option value="FOUR_WHEELER">Four Wheeler</option>
                <option value="TWO_WHEELER">Two Wheeler</option>
                <option value="EV">Electric Vehicle</option>
                <option value="HEAVY">Heavy Vehicle</option>
              </select>
            </div>
          </div>

          <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
            <input type="checkbox" {...register("is_active")} className="rounded" />
            Slot is active for allocation
          </label>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setCreateOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? "Creating..." : "Create Slot"}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Edit Slot Modal */}
      <Modal
        open={editingSlot !== null}
        onClose={() => setEditingSlot(null)}
        title={`Edit Slot ${editingSlot?.slot_number ?? ""}`}
        description="Slots with active sessions cannot be freed or disabled manually."
      >
        {editingSlot && (
          <div className="space-y-4">
            <div>
              <label
                htmlFor="edit_floor"
                className="mb-1 block text-xs font-semibold text-slate-700"
              >
                Floor
              </label>
              <input
                id="edit_floor"
                value={editFloor}
                onChange={(e) => setEditFloor(e.target.value)}
                className="h-10 w-full rounded-xl border border-slate-200 px-3 text-sm"
              />
            </div>

            <div>
              <label
                htmlFor="edit_status"
                className="mb-1 block text-xs font-semibold text-slate-700"
              >
                Status
              </label>
              <select
                id="edit_status"
                value={editStatus}
                onChange={(e) => setEditStatus(e.target.value as SlotStatus)}
                className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm"
              >
                <option value="AVAILABLE">AVAILABLE</option>
                <option value="OCCUPIED">OCCUPIED</option>
                <option value="MAINTENANCE">MAINTENANCE</option>
              </select>
            </div>

            <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
              <input
                type="checkbox"
                checked={editActive}
                onChange={(e) => setEditActive(e.target.checked)}
                className="rounded"
              />
              Slot active
            </label>

            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditingSlot(null)}
              >
                Cancel
              </Button>
              <Button onClick={onSaveEdit} disabled={saving}>
                {saving ? "Saving..." : "Save Changes"}
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
