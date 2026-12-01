import { ArrowLeft, CheckCircle2, XCircle } from "lucide-react";
import { useEffect, useState } from "react";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { getMyAccounts } from "@/api/accounts";
import { useTransfer } from "@/hooks/useTransfer";
import { accountTypeLabel, formatCurrency } from "@/lib/format";
import { cn } from "@/lib/utils";
import { isPositiveAmount, isValidAccountNumber } from "@/lib/validation";
import type { AccountResponse } from "@/types/banking";

interface TransferFlowProps {
  /** The account open on the dashboard: the default "From" account. */
  senderAccountNumber: string;
  /** Called after a transfer from a different account, so the dashboard shows that account. */
  onSenderChange?: (accountNumber: string) => void;
  onClose: () => void;
  onCompleted?: () => void;
}

const OTP_LENGTH = 6;

function last4(accountNumber: string): string {
  return `•••• ${accountNumber.slice(-4)}`;
}

export function TransferFlow({
  senderAccountNumber: initialSender,
  onSenderChange,
  onClose,
  onCompleted,
}: TransferFlowProps) {
  const { stage, transaction, errorMessage, submitTransfer, submitOtp, reset } = useTransfer();

  // "From": any of the user's active accounts (defaults to the one open on the dashboard)
  const [myAccounts, setMyAccounts] = useState<AccountResponse[] | null>(null);
  const [senderAccountNumber, setSenderAccountNumber] = useState(initialSender);
  useEffect(() => {
    getMyAccounts()
      .then((accounts) => setMyAccounts(accounts.filter((a) => a.status === "ACTIVE")))
      .catch(() => setMyAccounts([]));
  }, []);
  const sender = myAccounts?.find((a) => a.accountNumber === senderAccountNumber);
  const senderOptions = myAccounts ?? [];
  // An admin viewing someone else's account sends from that account: it isn't in their own list (!sender)
  const otherOwnAccounts = (myAccounts ?? []).filter((a) => a.accountNumber !== senderAccountNumber);

  function finish() {
    reset();
    if (senderAccountNumber !== initialSender) onSenderChange?.(senderAccountNumber);
    onCompleted?.();
    onClose();
  }

  const [receiverAccountNumber, setReceiverAccountNumber] = useState("");
  const [amount, setAmount] = useState("");
  const [description, setDescription] = useState("");
  const [otp, setOtp] = useState("");
  const [receiverError, setReceiverError] = useState<string | null>(null);
  const [amountError, setAmountError] = useState<string | null>(null);

  const isBusy = stage === "submitting" || stage === "polling_status" || stage === "verifying_otp";

  function validate(): boolean {
    let valid = true;
    if (!isValidAccountNumber(receiverAccountNumber)) {
      setReceiverError("Enter a valid account number (6–20 digits).");
      valid = false;
    } else if (receiverAccountNumber.trim() === senderAccountNumber) {
      setReceiverError("You can't send money to the same account. Choose a different one.");
      valid = false;
    } else {
      setReceiverError(null);
    }
    if (!isPositiveAmount(amount)) {
      setAmountError("Enter an amount greater than 0.");
      valid = false;
    } else if (sender && Number(amount) > sender.balance) {
      setAmountError(`Not enough money in this account (available ${formatCurrency(sender.balance)}).`);
      valid = false;
    } else {
      setAmountError(null);
    }
    return valid;
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!validate()) return;
    const parsedAmount = Number(amount);
    void submitTransfer({
      senderAccountNumber,
      receiverAccountNumber: receiverAccountNumber.trim(),
      amount: parsedAmount,
      description: description.trim() || "Transfer",
    });
  }

  function handleOtpChange(value: string) {
    setOtp(value);
    if (value.length === OTP_LENGTH) {
      void submitOtp(value);
    }
  }

  const showHeader =
    stage !== "completed" && stage !== "flagged" && stage !== "failed" && stage !== "forbidden";

  return (
    <div className="mx-auto flex min-h-svh w-full max-w-md flex-col px-4 pb-10 pt-6 md:min-h-0 md:max-w-lg md:my-10 md:rounded-card md:border md:border-border md:bg-card md:px-8 md:pb-8 md:shadow-xl">
      {showHeader && (
        <header className="mb-6 flex items-center gap-3">
          <Button
            type="button"
            variant="secondary"
            size="icon"
            onClick={onClose}
            className="rounded-full"
            aria-label="Back"
          >
            <ArrowLeft size={18} />
          </Button>
          <h1 className="text-lg font-semibold">
            {stage === "awaiting_otp" || stage === "verifying_otp" ? "Verify transfer" : "Send money"}
          </h1>
        </header>
      )}

      {(stage === "idle" ||
        stage === "submitting" ||
        stage === "polling_status" ||
        stage === "rate_limited" ||
        stage === "error") && (
        <form onSubmit={handleSubmit} className="flex flex-1 flex-col gap-4" noValidate>
          <div>
            <Label className="mb-1.5 block">From</Label>
            {senderOptions.length > 1 || (senderOptions.length === 1 && !sender) ? (
              <Select value={senderAccountNumber} onValueChange={setSenderAccountNumber} disabled={isBusy}>
                <SelectTrigger aria-label="From account">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {!sender && (
                    <SelectItem value={initialSender}>Account {last4(initialSender)}</SelectItem>
                  )}
                  {senderOptions.map((a) => (
                    <SelectItem key={a.accountNumber} value={a.accountNumber}>
                      {accountTypeLabel(a.accountType)} {last4(a.accountNumber)} · {formatCurrency(a.balance)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            ) : (
              <div className="flex h-11 items-center rounded-2xl border border-border bg-card px-4 text-sm">
                {sender
                  ? `${accountTypeLabel(sender.accountType)} ${last4(sender.accountNumber)} · ${formatCurrency(sender.balance)}`
                  : `Account ${last4(senderAccountNumber)}`}
              </div>
            )}
          </div>

          <div>
            <Label className="mb-1.5 block">Recipient account number</Label>
            <Input
              value={receiverAccountNumber}
              onChange={(e) => setReceiverAccountNumber(e.target.value)}
              placeholder="e.g. 495147077468"
              disabled={isBusy}
              required
              error={!!receiverError}
            />
            {receiverError && <p className="mt-1 text-xs text-danger">{receiverError}</p>}
            {otherOwnAccounts.length > 0 && (
              <div className="mt-2 flex flex-wrap items-center gap-1.5">
                <span className="text-xs text-muted-foreground">To my account:</span>
                {otherOwnAccounts.map((a) => (
                  <button
                    key={a.accountNumber}
                    type="button"
                    disabled={isBusy}
                    onClick={() => {
                      setReceiverAccountNumber(a.accountNumber);
                      setReceiverError(null);
                    }}
                    className={cn(
                      "rounded-full border border-border px-2.5 py-1 text-xs hover:bg-muted",
                      receiverAccountNumber === a.accountNumber && "border-accent text-accent"
                    )}
                  >
                    {accountTypeLabel(a.accountType)} {last4(a.accountNumber)}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div>
            <Label className="mb-1.5 block">Amount</Label>
            <div
              className={cn(
                "flex items-center rounded-2xl border border-border bg-card px-4",
                amountError && "border-danger"
              )}
            >
              <span className="text-2xl font-semibold text-muted-foreground">$</span>
              <Input
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0.00"
                type="number"
                min="0.01"
                step="0.01"
                disabled={isBusy}
                required
                className="h-14 rounded-none border-0 bg-transparent px-2 text-2xl font-semibold focus:border-0"
              />
            </div>
            {amountError && <p className="mt-1 text-xs text-danger">{amountError}</p>}
          </div>

          <div>
            <Label className="mb-1.5 block">What's it for? (optional)</Label>
            <Input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Description"
              disabled={isBusy}
            />
          </div>

          {(stage === "rate_limited" || stage === "error") && errorMessage && (
            <Alert variant="destructive">
              <AlertDescription>{errorMessage}</AlertDescription>
            </Alert>
          )}

          <div className="flex-1" />

          <Button type="submit" size="lg" disabled={isBusy}>
            {stage === "submitting"
              ? "Sending…"
              : stage === "polling_status"
                ? "Confirming…"
                : "Send"}
          </Button>
        </form>
      )}

      {(stage === "awaiting_otp" || stage === "verifying_otp") && (
        <div className="flex flex-1 flex-col items-center gap-6 pt-10 text-center">
          <p className="text-sm text-muted-foreground">
            This transfer looked unusual, so we sent a verification code. Enter it below to
            continue.
          </p>

          <InputOTP
            maxLength={OTP_LENGTH}
            value={otp}
            onChange={handleOtpChange}
            disabled={stage === "verifying_otp"}
          >
            <InputOTPGroup>
              {Array.from({ length: OTP_LENGTH }).map((_, i) => (
                <InputOTPSlot key={i} index={i} />
              ))}
            </InputOTPGroup>
          </InputOTP>

          {errorMessage && (
            <Alert variant="destructive">
              <AlertDescription>{errorMessage}</AlertDescription>
            </Alert>
          )}
          {stage === "verifying_otp" && (
            <p className="text-sm text-muted-foreground">Verifying…</p>
          )}
        </div>
      )}

      {stage === "completed" && transaction && (
        <div className="flex flex-1 flex-col items-center justify-center gap-4 text-center">
          <CheckCircle2 size={56} className="text-success" />
          <h2 className="text-xl font-semibold">Transfer complete</h2>
          <p className="text-3xl font-semibold tabular-nums">
            {formatCurrency(transaction.amount)}
          </p>
          <p className="text-sm text-muted-foreground">
            to {transaction.receiverAccountNumber}
          </p>
          <Button
            size="lg"
            className="mt-6 w-full"
            onClick={finish}
          >
            Done
          </Button>
        </div>
      )}

      {(stage === "flagged" || stage === "failed") && (
        <div className="flex flex-1 flex-col items-center justify-center gap-4 text-center">
          <XCircle size={56} className="text-danger" />
          <h2 className="text-xl font-semibold">
            {stage === "flagged" ? "Transfer was flagged" : "Transfer failed"}
          </h2>
          {errorMessage && <p className="text-sm text-muted-foreground">{errorMessage}</p>}
          <Button
            size="lg"
            className="mt-6 w-full"
            onClick={finish}
          >
            Done
          </Button>
        </div>
      )}

      {stage === "forbidden" && (
        <div className="flex flex-1 flex-col items-center justify-center gap-4 text-center">
          <XCircle size={56} className="text-muted-foreground" />
          <h2 className="text-xl font-semibold">You don't have access</h2>
          <p className="text-sm text-muted-foreground">
            This isn't your account or transaction.
          </p>
          <Button size="lg" className="mt-6 w-full" onClick={onClose}>
            Close
          </Button>
        </div>
      )}
    </div>
  );
}
