import { apiFetch } from "./client";
import type { AuthResponse, UserProfile } from "../types/auth";

const BASE = "/api/v1/auth/me";

export function getProfile(): Promise<UserProfile> {
  return apiFetch<UserProfile>(BASE);
}

/** Only the phone is editable. Name and email are read-only on the server. */
export function updatePhone(phone: string): Promise<UserProfile> {
  return apiFetch<UserProfile>(BASE, { method: "PATCH", body: { phone } });
}

/** Returns fresh tokens for this device: every other session is signed out. */
export function changePassword(currentPassword: string, newPassword: string): Promise<AuthResponse> {
  return apiFetch<AuthResponse>(`${BASE}/password`, {
    method: "POST",
    body: { currentPassword, newPassword },
    retriesOn429: 0,
  });
}

/** JPEG or PNG, max 2 MB. The server stores it as a 256x256 JPEG. */
export function uploadPhoto(image: Blob): Promise<UserProfile> {
  return apiFetch<UserProfile>(`${BASE}/photo`, { method: "PUT", rawBody: image, retriesOn429: 0 });
}

/** The photo is private: it's downloaded with the access token (a plain img src can't send one). */
export function getPhoto(): Promise<Blob> {
  return apiFetch<Blob>(`${BASE}/photo`, { responseType: "blob" });
}

export function deletePhoto(): Promise<void> {
  return apiFetch<void>(`${BASE}/photo`, { method: "DELETE" });
}
