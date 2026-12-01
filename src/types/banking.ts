export type AccountType = "SAVINGS" | "CURRENT" | "FIXED_DEPOSIT";
export type AccountStatus = "ACTIVE" | "BLOCKED" | "CLOSED";

export type TransactionType = "DEPOSIT" | "WITHDRAW" | "PAYMENT" | "TRANSFER";
export type TransactionStatus =
  | "PENDING"
  | "PROCESSING"
  | "PENDING_VERIFICATION"
  | "COMPLETED"
  | "FLAGGED"
  | "FAILED"
  | "REFUNDED";

export type PaymentStatus =
  | "CREATED"
  | "PENDING"
  | "COMPLETED"
  | "FAILED"
  | "REFUNDED"
  | "NEEDS_REVIEW";

/**
 * The holder name, email and phone come from the signed-in user's profile; new accounts start at 0.00 (use Top up).
 * accountHolderName is only for users whose profile has no name yet: the API saves it to the profile.
 */
export interface CreateAccountRequest {
  accountHolderName?: string;
  accountType: AccountType;
  currency?: string;
}

export interface AccountResponse {
  id: string;
  accountHolderName: string;
  accountNumber: string;
  email: string;
  phone: string;
  accountType: AccountType;
  status: AccountStatus;
  balance: number;
  dailyTransactionLimit: number;
}

export interface TransferRequest {
  senderAccountNumber: string;
  receiverAccountNumber: string;
  amount: number;
  description: string;
  idempotencyKey: string;
}

export interface TransactionResponse {
  id: string;
  senderAccountNumber: string;
  receiverAccountNumber: string;
  amount: number;
  type: TransactionType;
  status: TransactionStatus;
  description: string;
  failureReason: string | null;
  referenceNumber: string;
  createdAt: string;
  completedAt: string | null;
}

export interface CreatePaymentRequest {
  accountNumber: string;
  amount: number;
  description?: string;
}

export interface PaymentOrderResponse {
  paymentId: string;
  stripePaymentIntentId: string;
  amount: number;
  currency: string;
  status: PaymentStatus;
  clientSecret: string;
}

export interface PaymentStatusResponse {
  paymentId: string;
  stripePaymentIntentId: string;
  accountNumber: string;
  amount: number;
  currency: string;
  status: PaymentStatus;
  description: string | null;
  failureReason: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface SpringDefaultError {
  timestamp: string;
  status: number;
  error: string;
  message: string;
  path: string;
  /** Stable machine-readable error code from the API, e.g. "INVALID_CODE". */
  code?: string;
  requestId?: string;
  remainingAttempts?: number;
  retryAfterSeconds?: number;
}

export type LedgerReason = "TRANSFER_OUT" | "TRANSFER_IN" | "REFUND" | "DEPOSIT" | "ADJUSTMENT";

/** GET /accounts/{n}/summary: one month from the ledger, days in the caller's time zone. */
export interface AccountSummary {
  accountNumber: string;
  currency: string;
  /** "2026-12" */
  month: string;
  timeZone: string;
  moneyIn: number;
  moneyOut: number;
  net: number;
  openingBalance: number;
  closingBalance: number;
  previousMonth: { moneyIn: number; moneyOut: number };
  days: { date: string; moneyIn: number; moneyOut: number; balance: number }[];
  breakdown: { reason: LedgerReason; direction: "CREDIT" | "DEBIT"; total: number; count: number }[];
}
