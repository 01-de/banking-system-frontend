import { apiFetch } from "./client";
import type { AccountResponse, AccountSummary, CreateAccountRequest } from "../types/banking";

const BASE = "/api/v1/accounts";

export function createAccount(
  payload: CreateAccountRequest
): Promise<AccountResponse> {
  return apiFetch<AccountResponse>(BASE, { method: "POST", body: payload });
}

export function getMyAccounts(): Promise<AccountResponse[]> {
  return apiFetch<AccountResponse[]>(BASE);
}

export function getAccount(accountNumber: string): Promise<AccountResponse> {
  return apiFetch<AccountResponse>(`${BASE}/${accountNumber}`);
}

export function getAccountBalance(accountNumber: string): Promise<number> {
  return apiFetch<number>(`${BASE}/${accountNumber}/balance`);
}

export function blockAccount(accountNumber: string): Promise<string> {
  return apiFetch<string>(`${BASE}/${accountNumber}/block`, { method: "PUT" });
}

export function unblockAccount(accountNumber: string): Promise<string> {
  return apiFetch<string>(`${BASE}/${accountNumber}/unblock`, { method: "PUT" });
}

/** The browser's time zone, so "this month" and days match what the user sees on their clock. */
export function browserTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  } catch {
    return "UTC";
  }
}

/** Money in / out for a month ("2026-12"; omitted = this month). */
export function getAccountSummary(accountNumber: string, month?: string): Promise<AccountSummary> {
  return apiFetch<AccountSummary>(`${BASE}/${accountNumber}/summary`, {
    params: { month, tz: browserTimeZone() },
  });
}
