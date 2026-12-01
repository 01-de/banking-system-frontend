import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";

import * as authApi from "@/api/auth";
import * as profileApi from "@/api/profile";
import { setAccessToken, setAuthExpiredHandler, setAuthRefreshedHandler } from "@/api/client";
import {
  clearStoredRefreshToken,
  getStoredRefreshToken,
  setStoredRefreshToken,
} from "@/lib/tokenStorage";
import type {
  AuthResponse,
  LoginRequest,
  RegisterRequest,
  RegistrationPendingResponse,
  Role,
  UserProfile,
  VerifyRegistrationRequest,
} from "@/types/auth";

type AuthStatus = "booting" | "authenticated" | "unauthenticated";

interface AuthState {
  accessToken: string | null;
  role: Role | null;
  status: AuthStatus;
  sessionExpiredMessage: string | null;
  /** From GET /auth/me: loaded after login, registration and page reload, so no screen asks for it again. */
  profile: UserProfile | null;
}

interface AuthContextValue extends AuthState {
  login: (payload: LoginRequest) => Promise<void>;
  register: (payload: RegisterRequest) => Promise<RegistrationPendingResponse>;
  verifyRegistration: (payload: VerifyRegistrationRequest) => Promise<void>;
  resendRegistrationCode: (email: string) => Promise<RegistrationPendingResponse>;
  logout: () => Promise<void>;
  /** Reloads the profile, e.g. after opening an account saved a missing name to it. */
  refreshProfile: () => Promise<void>;
  /** Replaces the profile with one an API call returned (phone change, photo upload...). */
  setProfile: (profile: UserProfile) => void;
  /** Object URL of the profile photo (downloaded with the token), or null. */
  photoUrl: string | null;
  /** Signs out every other session; this device continues with the new tokens. */
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AuthState>({
    accessToken: null,
    role: null,
    status: "booting",
    sessionExpiredMessage: null,
    profile: null,
  });
  const refreshTokenAtBoot = useRef(getStoredRefreshToken());

  // Tokens first, then the profile. The app opens once both are in, so screens never see a user without one.
  const applyAuthResponse = useCallback(async (auth: AuthResponse) => {
    setAccessToken(auth.accessToken);
    setStoredRefreshToken(auth.refreshToken);
    let profile: UserProfile | null = null;
    try {
      profile = await authApi.getMe();
    } catch {
      // Not fatal: screens fall back to account data; the next sign-in loads it again
    }
    setState({
      accessToken: auth.accessToken,
      role: auth.role,
      status: "authenticated",
      sessionExpiredMessage: null,
      profile,
    });
  }, []);

  const clearSession = useCallback((sessionExpiredMessage: string | null) => {
    setAccessToken(null);
    clearStoredRefreshToken();
    setState({
      accessToken: null,
      role: null,
      status: "unauthenticated",
      sessionExpiredMessage,
      profile: null,
    });
  }, []);

  // Run once: StrictMode re-runs effects in dev, and sending the same refresh token twice looks like token
  // theft to the API (rotation reuse detection), which ends the session.
  const bootStarted = useRef(false);
  useEffect(() => {
    if (bootStarted.current) return;
    bootStarted.current = true;
    if (!refreshTokenAtBoot.current) {
      setState((prev) => ({ ...prev, status: "unauthenticated" }));
      return;
    }
    authApi
      .refresh({ refreshToken: refreshTokenAtBoot.current })
      .then(applyAuthResponse)
      .catch(() => clearSession(null));
  }, []);

  useEffect(() => {
    setAuthExpiredHandler(() => {
      clearSession("Your session expired — please log in again.");
    });
    setAuthRefreshedHandler((auth) => {
      setState((prev) => ({ ...prev, accessToken: auth.accessToken, role: auth.role }));
    });
    return () => {
      setAuthExpiredHandler(null);
      setAuthRefreshedHandler(null);
    };
  }, [clearSession]);

  const login = useCallback(
    async (payload: LoginRequest) => {
      const auth = await authApi.login(payload);
      await applyAuthResponse(auth);
    },
    [applyAuthResponse]
  );

  const register = useCallback(
    (payload: RegisterRequest) => authApi.register(payload),
    []
  );

  // Correct code: the account now exists and the API returns tokens, so the user is logged in right away.
  const verifyRegistration = useCallback(
    async (payload: VerifyRegistrationRequest) => {
      const auth = await authApi.verifyRegistration(payload);
      await applyAuthResponse(auth);
    },
    [applyAuthResponse]
  );

  const resendRegistrationCode = useCallback(
    (email: string) => authApi.resendRegistrationCode(email),
    []
  );

  const setProfile = useCallback((profile: UserProfile) => {
    setState((prev) => ({ ...prev, profile }));
  }, []);

  const changePassword = useCallback(async (currentPassword: string, newPassword: string) => {
    const auth = await profileApi.changePassword(currentPassword, newPassword);
    setAccessToken(auth.accessToken);
    setStoredRefreshToken(auth.refreshToken);
    setState((prev) => ({ ...prev, accessToken: auth.accessToken, role: auth.role }));
  }, []);

  // Download the photo whenever it changes (photoUpdatedAt), and free the previous one
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const photoVersion = state.profile?.hasPhoto ? state.profile.photoUpdatedAt : null;
  useEffect(() => {
    if (!photoVersion) {
      setPhotoUrl(null);
      return;
    }
    let url: string | null = null;
    let cancelled = false;
    profileApi
      .getPhoto()
      .then((blob) => {
        if (cancelled) return;
        url = URL.createObjectURL(blob);
        setPhotoUrl(url);
      })
      .catch(() => {
        if (!cancelled) setPhotoUrl(null);
      });
    return () => {
      cancelled = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [photoVersion]);

  const refreshProfile = useCallback(async () => {
    const profile = await authApi.getMe();
    setState((prev) => ({ ...prev, profile }));
  }, []);

  const logout = useCallback(async () => {
    const refreshToken = getStoredRefreshToken();
    if (refreshToken) {
      await authApi.logout({ refreshToken }).catch(() => {});
    }
    clearSession(null);
  }, [clearSession]);

  return (
    <AuthContext.Provider
      value={{
        ...state,
        login,
        register,
        verifyRegistration,
        resendRegistrationCode,
        logout,
        refreshProfile,
        setProfile,
        photoUrl,
        changePassword,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within an AuthProvider");
  return ctx;
}
