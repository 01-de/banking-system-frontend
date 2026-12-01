export type Role = "CUSTOMER" | "ADMIN";

export interface RegisterRequest {
  email: string;
  fullName: string;
  phone: string;
  password: string;
}

/** 202 from POST /auth/register: the account exists only after the emailed code is verified. */
export interface RegistrationPendingResponse {
  status: "VERIFICATION_REQUIRED";
  email: string;
  expiresAt: string;
  resendAvailableAt: string;
}

/** The code AND the password chosen at registration are both required. */
export interface VerifyRegistrationRequest {
  email: string;
  code: string;
  password: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface RefreshRequest {
  refreshToken: string;
}

/** GET /auth/me: the signed-in user's profile (alerts and codes go to this email/phone). */
export interface UserProfile {
  id: string;
  email: string;
  phone: string;
  /** null only for older users who haven't given a name yet: they're asked once, when opening an account. */
  fullName: string | null;
  role: Role;
  memberSince: string;
  hasPhoto: boolean;
  /** Changes on every upload: used to know when to download the photo again. */
  photoUpdatedAt: string | null;
}

export interface AuthResponse {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
  role: Role;
}
