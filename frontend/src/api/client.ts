import axios from "axios";
import type {
  DashboardStats,
  HealthResponse,
  ParkingEntryRequest,
  ParkingExitRequest,
  ParkingRate,
  ParkingRateUpsert,
  ParkingSession,
  ParkingSlot,
  ParkingSlotCreate,
  ParkingSlotUpdate,
  Payment,
  PaymentCreateRequest,
  PaymentFailRequest,
  PaymentStatus,
  SessionStatus,
  SlotStatus,
  Vehicle,
  VehicleCreate,
  VehicleType,
} from "@/types/api";

export const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || "http://localhost:8000"
).replace(/\/+$/, "");
export const API_V1_PREFIX = import.meta.env.VITE_API_V1_PREFIX || "/api/v1";

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30000,
  headers: {
    "Content-Type": "application/json",
  },
});

const v1 = (path: string) => `${API_V1_PREFIX}${path}`;

export const parkingApi = {
  // Health
  getHealth: async (): Promise<HealthResponse> => {
    const { data } = await apiClient.get<HealthResponse>("/health", {
      timeout: 25000,
    });
    return data;
  },

  // Dashboard
  getDashboardStats: async (): Promise<DashboardStats> => {
    const { data } = await apiClient.get<DashboardStats>(v1("/dashboard/stats"));
    return data;
  },

  // Slots
  listSlots: async (params?: {
    status?: SlotStatus;
    vehicle_type?: VehicleType;
    floor?: string;
    is_active?: boolean;
  }): Promise<ParkingSlot[]> => {
    const { data } = await apiClient.get<ParkingSlot[]>(v1("/slots"), { params });
    return data;
  },

  listAvailableSlots: async (params?: {
    vehicle_type?: VehicleType;
    floor?: string;
  }): Promise<ParkingSlot[]> => {
    const { data } = await apiClient.get<ParkingSlot[]>(v1("/slots/available"), {
      params,
    });
    return data;
  },

  listOccupiedSlots: async (params?: {
    vehicle_type?: VehicleType;
    floor?: string;
  }): Promise<ParkingSlot[]> => {
    const { data } = await apiClient.get<ParkingSlot[]>(v1("/slots/occupied"), {
      params,
    });
    return data;
  },

  createSlot: async (payload: ParkingSlotCreate): Promise<ParkingSlot> => {
    const { data } = await apiClient.post<ParkingSlot>(v1("/slots"), payload);
    return data;
  },

  updateSlot: async (
    slotId: number,
    payload: ParkingSlotUpdate
  ): Promise<ParkingSlot> => {
    const { data } = await apiClient.patch<ParkingSlot>(
      v1(`/slots/${slotId}`),
      payload
    );
    return data;
  },

  // Vehicles
  listVehicles: async (params?: {
    registration_number?: string;
    vehicle_type?: VehicleType;
  }): Promise<Vehicle[]> => {
    const { data } = await apiClient.get<Vehicle[]>(v1("/vehicles"), { params });
    return data;
  },

  getVehicle: async (registrationNumber: string): Promise<Vehicle> => {
    const { data } = await apiClient.get<Vehicle>(
      v1(`/vehicles/${encodeURIComponent(registrationNumber)}`)
    );
    return data;
  },

  registerVehicle: async (payload: VehicleCreate): Promise<Vehicle> => {
    const { data } = await apiClient.post<Vehicle>(v1("/vehicles"), payload);
    return data;
  },

  // Parking Operations
  registerEntry: async (payload: ParkingEntryRequest): Promise<ParkingSession> => {
    const { data } = await apiClient.post<ParkingSession>(
      v1("/parking/entry"),
      payload
    );
    return data;
  },

  registerExit: async (payload: ParkingExitRequest): Promise<ParkingSession> => {
    const { data } = await apiClient.post<ParkingSession>(
      v1("/parking/exit"),
      payload
    );
    return data;
  },

  listSessions: async (params?: {
    registration_number?: string;
    status?: SessionStatus;
    limit?: number;
    offset?: number;
  }): Promise<ParkingSession[]> => {
    const { data } = await apiClient.get<ParkingSession[]>(
      v1("/parking/sessions"),
      { params }
    );
    return data;
  },

  getSession: async (sessionId: number): Promise<ParkingSession> => {
    const { data } = await apiClient.get<ParkingSession>(
      v1(`/parking/sessions/${sessionId}`)
    );
    return data;
  },

  // Rates
  listRates: async (activeOnly = false): Promise<ParkingRate[]> => {
    const { data } = await apiClient.get<ParkingRate[]>(v1("/parking/rates"), {
      params: { active_only: activeOnly },
    });
    return data;
  },

  upsertRate: async (payload: ParkingRateUpsert): Promise<ParkingRate> => {
    const { data } = await apiClient.put<ParkingRate>(
      v1("/parking/rates"),
      payload
    );
    return data;
  },

  // Payments
  listPayments: async (params?: {
    session_id?: number;
    status?: PaymentStatus;
    registration_number?: string;
  }): Promise<Payment[]> => {
    const { data } = await apiClient.get<Payment[]>(v1("/payments"), { params });
    return data;
  },

  processPayment: async (payload: PaymentCreateRequest): Promise<Payment> => {
    const { data } = await apiClient.post<Payment>(v1("/payments"), payload);
    return data;
  },

  recordPaymentFailure: async (payload: PaymentFailRequest): Promise<Payment> => {
    const { data } = await apiClient.post<Payment>(v1("/payments/fail"), payload);
    return data;
  },
};
