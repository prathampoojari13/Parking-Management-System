import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AppRoutes } from "@/App";
import { parkingApi } from "@/api/client";

vi.mock("@/api/client", async () => {
  const actual =
    await vi.importActual<typeof import("@/api/client")>("@/api/client");
  return {
    ...actual,
    parkingApi: {
      getHealth: vi.fn(),
      getDashboardStats: vi.fn(),
      listSlots: vi.fn(),
      listAvailableSlots: vi.fn(),
      listOccupiedSlots: vi.fn(),
      createSlot: vi.fn(),
      updateSlot: vi.fn(),
      listVehicles: vi.fn(),
      getVehicle: vi.fn(),
      registerVehicle: vi.fn(),
      registerEntry: vi.fn(),
      registerExit: vi.fn(),
      listSessions: vi.fn(),
      getSession: vi.fn(),
      listRates: vi.fn(),
      upsertRate: vi.fn(),
      listPayments: vi.fn(),
      processPayment: vi.fn(),
      recordPaymentFailure: vi.fn(),
    },
  };
});

const mockedApi = vi.mocked(parkingApi);

describe("Parking Management System Frontend", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockedApi.getHealth.mockResolvedValue({
      status: "ok",
      service: "Parking Management System",
    });
    mockedApi.getDashboardStats.mockResolvedValue({
      total_slots: 10,
      available_slots: 7,
      occupied_slots: 3,
      maintenance_slots: 0,
      occupancy_rate_percent: 30,
      active_sessions: 3,
      completed_sessions_today: 2,
      total_completed_sessions: 5,
      total_revenue: "150.00",
      revenue_today: "60.00",
      pending_payments_count: 1,
      pending_payments_amount: "30.00",
      slots_by_vehicle_type: [],
    });
    mockedApi.listSlots.mockResolvedValue([
      {
        id: 1,
        slot_number: "A-01",
        floor: "1",
        vehicle_type: "FOUR_WHEELER",
        status: "AVAILABLE",
        is_active: true,
        created_at: "2026-12-10T10:00:00Z",
        updated_at: "2026-12-10T10:00:00Z",
      },
    ]);
    mockedApi.listSessions.mockResolvedValue([]);
    mockedApi.listPayments.mockResolvedValue([]);
    mockedApi.listRates.mockResolvedValue([
      {
        id: 1,
        vehicle_type: "FOUR_WHEELER",
        base_rate: "30.00",
        base_hours: 2,
        hourly_rate: "20.00",
        daily_max_rate: "200.00",
        is_active: true,
        created_at: "2026-12-10T10:00:00Z",
        updated_at: "2026-12-10T10:00:00Z",
      },
    ]);
  });

  it("renders dashboard hero banner, real stats, and System Online indicator", async () => {
    render(
      <MemoryRouter initialEntries={["/"]}>
        <AppRoutes />
      </MemoryRouter>
    );

    expect(
      screen.getByText(/Smart Parking\. Hassle-Free Experience\./i)
    ).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByText("System Online")).toBeInTheDocument();
      expect(screen.getByText("10")).toBeInTheDocument();
      expect(screen.getByText("7")).toBeInTheDocument();
      expect(screen.getByText("A-01")).toBeInTheDocument();
    });
  });

  it("shows Backend Offline when health check fails", async () => {
    mockedApi.getHealth.mockRejectedValueOnce(new Error("Network Error"));

    render(
      <MemoryRouter initialEntries={["/"]}>
        <AppRoutes />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText("Backend Offline")).toBeInTheDocument();
    });
  });

  it("normalizes registration number and allocates slot on Vehicle Entry", async () => {
    const user = userEvent.setup();
    mockedApi.registerEntry.mockResolvedValueOnce({
      id: 42,
      vehicle_id: 1,
      slot_id: 1,
      entry_time: "2026-12-10T10:00:00Z",
      exit_time: null,
      status: "ACTIVE",
      duration_minutes: null,
      calculated_fee: null,
      notes: null,
      vehicle: {
        id: 1,
        registration_number: "MH12AB1234",
        vehicle_type: "FOUR_WHEELER",
        owner_name: null,
      },
      slot: {
        id: 1,
        slot_number: "A-01",
        floor: "1",
        vehicle_type: "FOUR_WHEELER",
      },
      payments: [],
      created_at: "2026-12-10T10:00:00Z",
      updated_at: "2026-12-10T10:00:00Z",
    });

    render(
      <MemoryRouter initialEntries={["/entry"]}>
        <AppRoutes />
      </MemoryRouter>
    );

    await user.type(
      screen.getByLabelText(/Vehicle Registration Number/i),
      "mh-12 ab 1234"
    );
    await user.click(
      screen.getByRole("button", { name: /Register Entry & Allocate Slot/i })
    );

    await waitFor(() => {
      expect(mockedApi.registerEntry).toHaveBeenCalledWith(
        expect.objectContaining({ registration_number: "MH12AB1234" })
      );
      expect(screen.getByText(/Slot A-01 Allocated/i)).toBeInTheDocument();
    });
  });

  it("refreshes dashboard statistics when Refresh button is clicked", async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={["/"]}>
        <AppRoutes />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText("10")).toBeInTheDocument();
    });

    mockedApi.getDashboardStats.mockResolvedValueOnce({
      total_slots: 12,
      available_slots: 9,
      occupied_slots: 3,
      maintenance_slots: 0,
      occupancy_rate_percent: 25,
      active_sessions: 3,
      completed_sessions_today: 2,
      total_completed_sessions: 5,
      total_revenue: "200.00",
      revenue_today: "80.00",
      pending_payments_count: 0,
      pending_payments_amount: "0.00",
      slots_by_vehicle_type: [],
    });

    await user.click(screen.getByRole("button", { name: /Refresh/i }));

    await waitFor(() => {
      expect(screen.getByText("12")).toBeInTheDocument();
      expect(screen.getByText("9")).toBeInTheDocument();
    });
  });
});
