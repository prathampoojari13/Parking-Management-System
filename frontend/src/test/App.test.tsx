import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AxiosError } from "axios";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AppRoutes } from "@/App";
import { AUTH_TOKEN_KEY, parkingApi } from "@/api/client";
import { ErrorBoundary } from "@/components/ui/ErrorBoundary";
import { AuthProvider } from "@/context/AuthContext";

vi.mock("@/api/client", async () => {
  const actual =
    await vi.importActual<typeof import("@/api/client")>("@/api/client");
  return {
    ...actual,
    parkingApi: {
      login: vi.fn(),
      getMe: vi.fn(),
      logout: vi.fn(),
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
      previewExit: vi.fn(),
      listRates: vi.fn(),
      upsertRate: vi.fn(),
      listPayments: vi.fn(),
      processPayment: vi.fn(),
      recordPaymentFailure: vi.fn(),
    },
  };
});

const mockedApi = vi.mocked(parkingApi);

function renderApp(initialPath = "/") {
  return render(
    <AuthProvider>
      <MemoryRouter initialEntries={[initialPath]}>
        <AppRoutes />
      </MemoryRouter>
    </AuthProvider>
  );
}

describe("Parking Management System Frontend", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();

    mockedApi.getHealth.mockResolvedValue({
      status: "ok",
      service: "Parking Management System",
    });
    mockedApi.getMe.mockResolvedValue({
      id: 1,
      email: "admin@parking.local",
      full_name: "Parking Admin",
      is_active: true,
    });
    mockedApi.logout.mockResolvedValue();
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
    mockedApi.listAvailableSlots.mockResolvedValue([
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

  it("redirects unauthenticated users to the Admin Login page", async () => {
    renderApp("/");

    await waitFor(() => {
      expect(screen.getByText(/Administrator Sign In/i)).toBeInTheDocument();
    });
    expect(screen.queryByText("System Online")).not.toBeInTheDocument();
  });

  it("shows error on invalid login and navigates to dashboard on valid login", async () => {
    const user = userEvent.setup();
    mockedApi.login.mockRejectedValueOnce(new Error("Invalid email or password."));

    renderApp("/login");

    await user.type(screen.getByLabelText(/Admin Email/i), "admin@parking.local");
    await user.type(screen.getByLabelText(/^Password$/i), "wrong");
    await user.click(screen.getByRole("button", { name: /Sign In/i }));

    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent(
        /Invalid email or password\./i
      );
    });

    mockedApi.login.mockResolvedValueOnce({
      access_token: "jwt-token-123",
      token_type: "bearer",
      expires_in: 28800,
      admin: {
        id: 1,
        email: "admin@parking.local",
        full_name: "Parking Admin",
        is_active: true,
      },
    });

    await user.clear(screen.getByLabelText(/^Password$/i));
    await user.type(screen.getByLabelText(/^Password$/i), "correct");
    await user.click(screen.getByRole("button", { name: /Sign In/i }));

    await waitFor(() => {
      expect(screen.getByText("System Online")).toBeInTheDocument();
      expect(screen.getByText("A-01")).toBeInTheDocument();
    });

    // Verify only the 6 required navigation items exist
    expect(screen.getByRole("link", { name: "Dashboard" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Parking Slots" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Vehicle Entry" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Vehicle Exit" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Parking Charges" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Logout" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Payments" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Reports" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Settings" })).not.toBeInTheDocument();
  });

  it("logs out and returns to login page", async () => {
    const user = userEvent.setup();
    localStorage.setItem(AUTH_TOKEN_KEY, "valid-token");

    renderApp("/");

    await waitFor(() => {
      expect(screen.getByRole("button", { name: "Logout" })).toBeInTheDocument();
    });

    await user.click(screen.getByRole("button", { name: "Logout" }));

    await waitFor(() => {
      expect(screen.getByText(/Administrator Sign In/i)).toBeInTheDocument();
      expect(localStorage.getItem(AUTH_TOKEN_KEY)).toBeNull();
    });
  });

  it("shows Backend Offline when health check fails", async () => {
    localStorage.setItem(AUTH_TOKEN_KEY, "valid-token");
    mockedApi.getHealth.mockRejectedValueOnce(new Error("Network Error"));

    renderApp("/");

    await waitFor(() => {
      expect(screen.getByText("Backend Offline")).toBeInTheDocument();
    });
  });

  it("normalizes registration number and selects slot on Vehicle Entry", async () => {
    const user = userEvent.setup();
    localStorage.setItem(AUTH_TOKEN_KEY, "valid-token");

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

    renderApp("/entry");

    await waitFor(() => {
      expect(screen.getByRole("button", { name: /A-01/i })).toBeInTheDocument();
    });

    await user.type(
      screen.getByLabelText(/Vehicle Registration Number/i),
      "mh-12 ab 1234"
    );
    await user.click(screen.getByRole("button", { name: /A-01/i }));
    await user.click(
      screen.getByRole("button", { name: /Register Entry & Allocate Slot/i })
    );

    await waitFor(() => {
      expect(mockedApi.registerEntry).toHaveBeenCalledWith(
        expect.objectContaining({
          registration_number: "MH12AB1234",
          slot_id: 1,
        })
      );
      expect(screen.getByText(/Slot A-01 Allocated/i)).toBeInTheDocument();
    });
  });

  it("previews backend charge and confirms Vehicle Exit", async () => {
    const user = userEvent.setup();
    localStorage.setItem(AUTH_TOKEN_KEY, "valid-token");

    mockedApi.listSessions.mockResolvedValue([
      {
        id: 77,
        vehicle_id: 5,
        slot_id: 2,
        entry_time: "2026-12-10T08:00:00Z",
        exit_time: null,
        status: "ACTIVE",
        duration_minutes: null,
        calculated_fee: null,
        notes: null,
        vehicle: {
          id: 5,
          registration_number: "KA01EX7777",
          vehicle_type: "FOUR_WHEELER",
          owner_name: null,
        },
        slot: {
          id: 2,
          slot_number: "A-04",
          floor: "1",
          vehicle_type: "FOUR_WHEELER",
        },
        payments: [],
        created_at: "2026-12-10T08:00:00Z",
        updated_at: "2026-12-10T08:00:00Z",
      },
    ]);
    mockedApi.previewExit.mockResolvedValueOnce({
      session_id: 77,
      registration_number: "KA01EX7777",
      vehicle_type: "FOUR_WHEELER",
      slot_id: 2,
      slot_number: "A-04",
      floor: "1",
      entry_time: "2026-12-10T08:00:00Z",
      preview_time: "2026-12-10T10:15:00Z",
      duration_minutes: 135,
      estimated_fee: "50.00",
    });
    mockedApi.registerExit.mockResolvedValueOnce({
      id: 77,
      vehicle_id: 5,
      slot_id: 2,
      entry_time: "2026-12-10T08:00:00Z",
      exit_time: "2026-12-10T10:15:00Z",
      status: "COMPLETED",
      duration_minutes: 135,
      calculated_fee: "50.00",
      notes: null,
      vehicle: {
        id: 5,
        registration_number: "KA01EX7777",
        vehicle_type: "FOUR_WHEELER",
        owner_name: null,
      },
      slot: {
        id: 2,
        slot_number: "A-04",
        floor: "1",
        vehicle_type: "FOUR_WHEELER",
      },
      payments: [],
      created_at: "2026-12-10T08:00:00Z",
      updated_at: "2026-12-10T10:15:00Z",
    });

    renderApp("/exit");

    await waitFor(() => {
      expect(screen.getByText("KA01EX7777")).toBeInTheDocument();
    });

    await user.click(
      screen.getByRole("button", { name: /Review Exit & Charge/i })
    );

    await waitFor(() => {
      expect(screen.getByText(/Confirm Vehicle Exit/i)).toBeInTheDocument();
      expect(screen.getByText("₹50.00")).toBeInTheDocument();
    });

    await user.click(
      screen.getByRole("button", { name: /Confirm Exit & Release Slot/i })
    );

    await waitFor(() => {
      expect(mockedApi.registerExit).toHaveBeenCalledWith({ session_id: 77 });
      expect(screen.getByText(/Exit Completed/i)).toBeInTheDocument();
    });
  });

  it("renders ErrorBoundary fallback and recovers on Try Again", async () => {
    const user = userEvent.setup();
    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    let shouldThrow = true;

    function Bomb() {
      if (shouldThrow) {
        throw new Error("Simulated render crash");
      }
      return <div>Recovered Content</div>;
    }

    render(
      <ErrorBoundary fallbackTitle="Test Fallback">
        <Bomb />
      </ErrorBoundary>
    );

    expect(screen.getByRole("alert")).toBeInTheDocument();
    expect(screen.getByText("Test Fallback")).toBeInTheDocument();
    expect(screen.getByText("Simulated render crash")).toBeInTheDocument();

    shouldThrow = false;
    await user.click(screen.getByRole("button", { name: /Try Again/i }));
    expect(screen.getByText("Recovered Content")).toBeInTheDocument();
    consoleSpy.mockRestore();
  });

  it("renders and navigates across Dashboard, Slots, Entry, Exit, and Charges", async () => {
    const user = userEvent.setup();
    localStorage.setItem(AUTH_TOKEN_KEY, "valid-token");
    renderApp("/");

    await waitFor(() => {
      expect(screen.getByText(/Welcome to/i)).toBeInTheDocument();
    });

    await user.click(screen.getByRole("link", { name: "Parking Slots" }));
    await waitFor(() => {
      expect(
        screen.getByRole("heading", { level: 2, name: "Parking Slots" })
      ).toBeInTheDocument();
    });

    await user.click(screen.getByRole("link", { name: "Vehicle Entry" }));
    await waitFor(() => {
      expect(
        screen.getByRole("heading", { level: 2, name: "Vehicle Entry" })
      ).toBeInTheDocument();
    });

    await user.click(screen.getByRole("link", { name: "Vehicle Exit" }));
    await waitFor(() => {
      expect(
        screen.getByRole("heading", { level: 2, name: "Vehicle Exit" })
      ).toBeInTheDocument();
    });

    await user.click(screen.getByRole("link", { name: "Parking Charges" }));
    await waitFor(() => {
      expect(
        screen.getByRole("heading", { level: 2, name: "Parking Charges" })
      ).toBeInTheDocument();
    });
  });

  it("shows loading state while login request is in flight", async () => {
    const user = userEvent.setup();
    let resolveLogin!: (value: Awaited<ReturnType<typeof parkingApi.login>>) => void;
    mockedApi.login.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveLogin = resolve;
        })
    );

    renderApp("/login");

    await user.type(screen.getByLabelText("Admin Email"), "admin@parking.local");
    await user.type(screen.getByLabelText("Password"), "secret123");
    await user.click(screen.getByRole("button", { name: /Sign In/i }));

    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: /Signing In/i })
      ).toBeDisabled();
    });

    resolveLogin({
      access_token: "jwt-token",
      token_type: "bearer",
      expires_in: 3600,
      admin: {
        id: 1,
        email: "admin@parking.local",
        full_name: "Parking Admin",
        is_active: true,
      },
    });

    await waitFor(() => {
      expect(screen.getByText(/Welcome to/i)).toBeInTheDocument();
    });
  });

  it("preserves admin session on transient network error and recovers on retry", async () => {
    const user = userEvent.setup();
    localStorage.setItem(AUTH_TOKEN_KEY, "valid-token");
    mockedApi.getMe
      .mockRejectedValueOnce(new Error("Network Error"))
      .mockResolvedValueOnce({
        id: 1,
        email: "admin@parking.local",
        full_name: "Parking Admin",
        is_active: true,
      });

    renderApp("/slots");

    await waitFor(() => {
      expect(
        screen.getByText(/Connecting to Backend Server/i)
      ).toBeInTheDocument();
    });
    expect(localStorage.getItem(AUTH_TOKEN_KEY)).toBe("valid-token");

    await user.click(screen.getByRole("button", { name: /Retry Connection/i }));

    await waitFor(() => {
      expect(
        screen.getByRole("heading", { level: 2, name: "Parking Slots" })
      ).toBeInTheDocument();
    });
  });

  it("clears session and redirects to login on 401 from /auth/me", async () => {
    localStorage.setItem(AUTH_TOKEN_KEY, "expired-token");
    const err401 = new AxiosError(
      "Unauthorized",
      "ERR_BAD_REQUEST",
      undefined,
      undefined,
      {
        status: 401,
        statusText: "Unauthorized",
        headers: {},
        config: {} as never,
        data: { detail: "Invalid token" },
      }
    );
    mockedApi.getMe.mockRejectedValueOnce(err401);

    renderApp("/slots");

    await waitFor(() => {
      expect(screen.getByText("Administrator Sign In")).toBeInTheDocument();
    });
    expect(localStorage.getItem(AUTH_TOKEN_KEY)).toBeNull();
  });

  it("displays slot-loading error on Vehicle Entry and retries successfully", async () => {
    const user = userEvent.setup();
    localStorage.setItem(AUTH_TOKEN_KEY, "valid-token");
    mockedApi.listAvailableSlots
      .mockRejectedValueOnce(new Error("Request timed out"))
      .mockResolvedValueOnce([
        {
          id: 9,
          slot_number: "B-02",
          floor: "2",
          vehicle_type: "FOUR_WHEELER",
          status: "AVAILABLE",
          is_active: true,
          created_at: "2026-12-10T10:00:00Z",
          updated_at: "2026-12-10T10:00:00Z",
        },
      ]);

    renderApp("/entry");

    await waitFor(() => {
      expect(screen.getByText("Request timed out")).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Retry" })).toBeInTheDocument();
    });

    await user.click(screen.getByRole("button", { name: "Retry" }));

    await waitFor(() => {
      expect(screen.getByText("B-02 (F2)")).toBeInTheDocument();
    });
  });
});
