import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import axios from "axios";
import {
  AUTH_TOKEN_KEY,
  parkingApi,
  setUnauthorizedHandler,
} from "@/api/client";
import { extractApiError } from "@/lib/utils";
import type { AdminUser } from "@/types/api";

interface AuthContextValue {
  admin: AdminUser | null;
  isAuthenticated: boolean;
  isCheckingAuth: boolean;
  authError: string | null;
  retryAuth: () => void;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [admin, setAdmin] = useState<AdminUser | null>(null);
  const [isCheckingAuth, setIsCheckingAuth] = useState<boolean>(() =>
    Boolean(localStorage.getItem(AUTH_TOKEN_KEY))
  );
  const [authError, setAuthError] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState(0);

  const clearSession = useCallback(() => {
    localStorage.removeItem(AUTH_TOKEN_KEY);
    setAdmin(null);
    setAuthError(null);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(clearSession);
    return () => setUnauthorizedHandler(null);
  }, [clearSession]);

  useEffect(() => {
    const token = localStorage.getItem(AUTH_TOKEN_KEY);
    if (!token) {
      setIsCheckingAuth(false);
      setAuthError(null);
      return;
    }

    let active = true;
    setIsCheckingAuth(true);
    setAuthError(null);

    parkingApi
      .getMe()
      .then((user) => {
        if (active) {
          setAdmin(user);
          setAuthError(null);
        }
      })
      .catch((err) => {
        if (!active) return;
        const status = axios.isAxiosError(err) ? err.response?.status : undefined;
        if (status === 401) {
          clearSession();
          return;
        }
        // Preserve the existing token on transient cold-start timeouts, network errors, or 5xx.
        setAuthError(
          extractApiError(
            err,
            "Unable to verify administrator session right now. Please retry."
          )
        );
      })
      .finally(() => {
        if (active) setIsCheckingAuth(false);
      });

    return () => {
      active = false;
    };
  }, [clearSession, retryCount]);

  const retryAuth = useCallback(() => {
    setRetryCount((c) => c + 1);
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const res = await parkingApi.login({ email, password });
    localStorage.setItem(AUTH_TOKEN_KEY, res.access_token);
    setAdmin(res.admin);
    setAuthError(null);
  }, []);

  const logout = useCallback(async () => {
    try {
      await parkingApi.logout();
    } catch {
      // Clear local session even if backend is unreachable
    } finally {
      clearSession();
    }
  }, [clearSession]);

  return (
    <AuthContext.Provider
      value={{
        admin,
        isAuthenticated: admin !== null,
        isCheckingAuth,
        authError,
        retryAuth,
        login,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within an AuthProvider.");
  }
  return ctx;
}
