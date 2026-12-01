import { apiFetch } from "./client";
import type {
  AuthResponse,
  LoginRequest,
  RefreshRequest,
  RegisterRequest,
  RegistrationPendingResponse,
  UserProfile,
  VerifyRegistrationRequest,
} from "../types/auth";

const BASE = "/api/v1/auth";

/** Step 1: emails a 6-digit code. No account is created yet. */
export function register(payload: RegisterRequest): Promise<RegistrationPendingResponse> {
  return apiFetch<RegistrationPendingResponse>(`${BASE}/register`, {
    method: "POST",
    body: payload,
    retriesOn429: 0, // 429 here means "a code was just sent": show it, don't retry
  });
}

/** Step 2: code + same password. Creates the account and logs the user in. */
export function verifyRegistration(payload: VerifyRegistrationRequest): Promise<AuthResponse> {
  return apiFetch<AuthResponse>(`${BASE}/register/verify`, { method: "POST", body: payload });
}

export function resendRegistrationCode(email: string): Promise<RegistrationPendingResponse> {
  return apiFetch<RegistrationPendingResponse>(`${BASE}/register/resend`, {
    method: "POST",
    body: { email },
    retriesOn429: 0,
  });
}

export function getMe(): Promise<UserProfile> {
  return apiFetch<UserProfile>(`${BASE}/me`);
}

export function login(payload: LoginRequest): Promise<AuthResponse> {
  return apiFetch<AuthResponse>(`${BASE}/login`, { method: "POST", body: payload });
}

export function refresh(payload: RefreshRequest): Promise<AuthResponse> {
  return apiFetch<AuthResponse>(`${BASE}/refresh`, { method: "POST", body: payload });
}

export function logout(payload: RefreshRequest): Promise<void> {
  return apiFetch<void>(`${BASE}/logout`, { method: "POST", body: payload });
}
