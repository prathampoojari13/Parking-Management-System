export type VehicleType = "TWO_WHEELER" | "FOUR_WHEELER" | "EV" | "HEAVY";
export type SlotStatus = "AVAILABLE" | "OCCUPIED" | "MAINTENANCE";
export type SessionStatus = "ACTIVE" | "COMPLETED" | "CANCELLED";
export type PaymentStatus = "PENDING" | "PAID" | "FAILED" | "REFUNDED";
export type PaymentMethod = "CASH" | "CARD" | "UPI" | "ONLINE";

export const VEHICLE_TYPE_LABELS: Record<VehicleType, string> = {
  TWO_WHEELER: "Two Wheeler",
  FOUR_WHEELER: "Four Wheeler",
  EV: "Electric Vehicle",
  HEAVY: "Heavy Vehicle",
};

export interface HealthResponse {
  status: string;
  service: string;
}

export interface AdminUser {
  id: number;
  email: string;
  full_name: string;
  is_active: boolean;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface LoginResponse {
  access_token: string;
  token_type: string;
  expires_in: number;
  admin: AdminUser;
}

export interface ParkingSlot {
  id: number;
  slot_number: string;
  floor: string;
  vehicle_type: VehicleType;
  status: SlotStatus;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface ParkingSlotCreate {
  slot_number: string;
  floor: string;
  vehicle_type: VehicleType;
  is_active?: boolean;
}

export interface ParkingSlotUpdate {
  floor?: string;
  vehicle_type?: VehicleType;
  status?: SlotStatus;
  is_active?: boolean;
}

export interface Vehicle {
  id: number;
  registration_number: string;
  vehicle_type: VehicleType;
  owner_name: string | null;
  owner_phone: string | null;
  created_at: string;
  updated_at: string;
}

export interface VehicleCreate {
  registration_number: string;
  vehicle_type: VehicleType;
  owner_name?: string | null;
  owner_phone?: string | null;
}

export interface ParkingRate {
  id: number;
  vehicle_type: VehicleType;
  base_rate: string;
  base_hours: number;
  hourly_rate: string;
  daily_max_rate: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface ParkingRateUpsert {
  vehicle_type: VehicleType;
  base_rate: string | number;
  base_hours: number;
  hourly_rate: string | number;
  daily_max_rate?: string | number | null;
  is_active: boolean;
}

export interface VehicleSummary {
  id: number;
  registration_number: string;
  vehicle_type: VehicleType;
  owner_name: string | null;
}

export interface SlotSummary {
  id: number;
  slot_number: string;
  floor: string;
  vehicle_type: VehicleType;
}

export interface PaymentSummary {
  id: number;
  amount: string;
  payment_method: PaymentMethod;
  status: PaymentStatus;
  transaction_reference: string | null;
  paid_at: string | null;
}

export interface ParkingSession {
  id: number;
  vehicle_id: number;
  slot_id: number;
  entry_time: string;
  exit_time: string | null;
  status: SessionStatus;
  duration_minutes: number | null;
  calculated_fee: string | null;
  notes: string | null;
  vehicle: VehicleSummary;
  slot: SlotSummary;
  payments: PaymentSummary[];
  created_at: string;
  updated_at: string;
}

export interface ParkingEntryRequest {
  registration_number: string;
  vehicle_type?: VehicleType | null;
  slot_id?: number | null;
  owner_name?: string | null;
  owner_phone?: string | null;
  notes?: string | null;
}

export interface ParkingExitPreview {
  session_id: number;
  registration_number: string;
  vehicle_type: VehicleType;
  slot_id: number;
  slot_number: string;
  floor: string;
  entry_time: string;
  preview_time: string;
  duration_minutes: number;
  estimated_fee: string;
}

export interface ParkingExitRequest {
  session_id?: number | null;
  registration_number?: string | null;
  notes?: string | null;
}

export interface Payment {
  id: number;
  session_id: number;
  amount: string;
  payment_method: PaymentMethod;
  status: PaymentStatus;
  transaction_reference: string | null;
  paid_at: string | null;
  failure_reason: string | null;
  created_at: string;
  updated_at: string;
}

export interface PaymentCreateRequest {
  session_id: number;
  payment_method: PaymentMethod;
  transaction_reference?: string | null;
}

export interface PaymentFailRequest {
  session_id: number;
  payment_method: PaymentMethod;
  failure_reason: string;
  transaction_reference?: string | null;
}

export interface VehicleTypeSlotStats {
  vehicle_type: VehicleType;
  total: number;
  available: number;
  occupied: number;
  maintenance: number;
}

export interface DashboardStats {
  total_slots: number;
  available_slots: number;
  occupied_slots: number;
  maintenance_slots: number;
  occupancy_rate_percent: number;
  active_sessions: number;
  completed_sessions_today: number;
  total_completed_sessions: number;
  total_revenue: string;
  revenue_today: string;
  pending_payments_count: number;
  pending_payments_amount: string;
  slots_by_vehicle_type: VehicleTypeSlotStats[];
}
