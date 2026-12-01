import { useCallback, useEffect, useState } from "react";
import { ChevronRight, Plus } from "lucide-react";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { createAccount, getMyAccounts } from "@/api/accounts";
import { ApiError } from "@/api/client";
import { useAuth } from "@/contexts/AuthContext";
import { accountTypeLabel, formatCurrency } from "@/lib/format";
import { isNonEmpty, isValidAccountNumber, isValidFullName } from "@/lib/validation";
import type { AccountResponse, AccountType } from "@/types/banking";

interface AccountPickerProps {
  onSelect: (accountNumber: string) => void;
  onOpenProfile?: () => void;
}

const statusVariant = {
  ACTIVE: "success",
  BLOCKED: "danger",
  CLOSED: "default",
} as const;

interface CreateAccountFormProps {
  onCreated: (account: AccountResponse) => void;
  /** The verified profile name every account is opened under. null: an older user without one yet. */
  profileName: string | null;
  /** Where alerts and transfer codes go: the user's verified profile email, not a per-account one. */
  alertsEmail: string | null;
}

function CreateAccountForm({ onCreated, profileName, alertsEmail }: CreateAccountFormProps) {
  // Only asked when the profile has no name (older users). The API saves it to the profile, so it's asked once.
  const [needsName, setNeedsName] = useState(!profileName);
  const [fullName, setFullName] = useState("");
  const [accountType, setAccountType] = useState<AccountType>("SAVINGS");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [nameError, setNameError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (needsName && !isValidFullName(fullName)) {
      setNameError("Enter your full name (letters, spaces, apostrophes and hyphens).");
      return;
    }
    setNameError(null);
    setIsSubmitting(true);
    try {
      const account = await createAccount({
        accountType,
        ...(needsName ? { accountHolderName: fullName.trim().replace(/\s+/g, " ") } : {}),
      });
      onCreated(account);
    } catch (err: unknown) {
      if (err instanceof ApiError && typeof err.raw === "object" && err.raw?.code === "FULL_NAME_REQUIRED") {
        setNeedsName(true); // the profile we had was out of date
      }
      setError(err instanceof ApiError ? err.message : "Couldn't create the account.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-3" noValidate>
      {needsName ? (
        <div>
          <Input
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="Your full name"
            autoComplete="name"
            disabled={isSubmitting}
            required
            error={!!nameError}
          />
          {nameError ? (
            <p className="mt-1 text-xs text-danger">{nameError}</p>
          ) : (
            <p className="mt-1 text-xs text-muted-foreground">
              Asked once: it's saved to your profile and used for all your accounts.
            </p>
          )}
        </div>
      ) : (
        <p className="text-sm">
          Opening in the name of <span className="font-medium">{profileName}</span>
        </p>
      )}
      <Select
        value={accountType}
        onValueChange={(value) => setAccountType(value as AccountType)}
        disabled={isSubmitting}
      >
        <SelectTrigger>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="SAVINGS">Savings</SelectItem>
          <SelectItem value="CURRENT">Current</SelectItem>
          <SelectItem value="FIXED_DEPOSIT">Fixed Deposit</SelectItem>
        </SelectContent>
      </Select>
      <p className="text-xs text-muted-foreground">
        The account opens with a 0.00 balance. Add money with Top up.
        {alertsEmail && (
          <>
            {" "}Alerts and transfer codes go to{" "}
            <span className="font-medium text-foreground">{alertsEmail}</span>.
          </>
        )}
      </p>

      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <Button type="submit" size="lg" disabled={isSubmitting}>
        {isSubmitting ? "Creating…" : "Create account"}
      </Button>
    </form>
  );
}

function AdminLookup({ onSelect }: { onSelect: (accountNumber: string) => void }) {
  const [draft, setDraft] = useState("");
  const [draftError, setDraftError] = useState<string | null>(null);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!isNonEmpty(draft)) {
      setDraftError("Enter an account number.");
      return;
    }
    if (!isValidAccountNumber(draft)) {
      setDraftError("Account number should be 6–20 digits.");
      return;
    }
    setDraftError(null);
    onSelect(draft.trim());
  }

  return (
    <form className="flex flex-col gap-3" onSubmit={handleSubmit} noValidate>
      <div>
        <Input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Account number"
          required
          error={!!draftError}
        />
        {draftError && <p className="mt-1 text-xs text-danger">{draftError}</p>}
      </div>
      <Button type="submit" variant="outline">
        Look up account
      </Button>
    </form>
  );
}

interface AccountRowProps {
  account: AccountResponse;
  onSelect: (accountNumber: string) => void;
}

function AccountRow({ account, onSelect }: AccountRowProps) {
  return (
    <Card
      role="button"
      tabIndex={0}
      onClick={() => onSelect(account.accountNumber)}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onSelect(account.accountNumber);
        }
      }}
      className="cursor-pointer transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50"
    >
      <CardContent className="flex items-center justify-between p-5">
        <div>
          <div className="flex items-center gap-2">
            <p className="text-sm font-medium">{accountTypeLabel(account.accountType)}</p>
            <Badge variant={statusVariant[account.status]}>{account.status}</Badge>
          </div>
          <p className="mt-0.5 font-mono text-xs text-muted-foreground">
            {account.accountNumber}
          </p>
          <p className="mt-1 text-lg font-semibold tabular-nums">
            {formatCurrency(account.balance)}
          </p>
        </div>
        <ChevronRight size={18} className="text-muted-foreground" />
      </CardContent>
    </Card>
  );
}

export function AccountPicker({ onSelect, onOpenProfile }: AccountPickerProps) {
  const { role, profile, photoUrl, logout, refreshProfile } = useAuth();
  const [accounts, setAccounts] = useState<AccountResponse[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [showAdminLookup, setShowAdminLookup] = useState(false);

  const loadAccounts = useCallback(() => {
    setError(null);
    getMyAccounts()
      .then(setAccounts)
      .catch((err: unknown) => {
        setError(err instanceof ApiError ? err.message : "Couldn't load your accounts.");
      });
  }, []);

  useEffect(() => {
    loadAccounts();
  }, [loadAccounts]);

  const isLoading = accounts === null && !error;

  return (
    <div className="mx-auto flex min-h-svh w-full max-w-md flex-col gap-6 px-4 py-6 lg:max-w-3xl lg:px-8">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Your accounts</h1>
        <div className="flex items-center gap-1">
          {onOpenProfile && (
            <Button
              variant="ghost"
              size="icon"
              className="rounded-full"
              onClick={onOpenProfile}
              aria-label="Open your profile"
            >
              <Avatar name={profile?.fullName ?? profile?.email ?? "?"} src={photoUrl} className="h-8 w-8 text-xs" />
            </Button>
          )}
          <Button variant="ghost" size="sm" onClick={() => void logout()}>
            Log out
          </Button>
        </div>
      </div>

      {isLoading && (
        <div className="flex flex-col gap-3">
          <Skeleton className="h-20 w-full rounded-card" />
          <Skeleton className="h-20 w-full rounded-card" />
        </div>
      )}

      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {accounts && accounts.length > 0 && (
        <div className="grid gap-3 lg:grid-cols-2">
          {accounts.map((account) => (
            <AccountRow key={account.accountNumber} account={account} onSelect={onSelect} />
          ))}
        </div>
      )}

      {accounts && accounts.length === 0 && !showCreate && (
        <p className="text-sm text-muted-foreground">
          You don't have any accounts yet.
        </p>
      )}

      {accounts && !showCreate && (
        <Button variant="secondary" onClick={() => setShowCreate(true)}>
          <Plus size={16} />
          Create {accounts.length > 0 ? "another" : "your first"} account
        </Button>
      )}

      {showCreate && (
        <Card>
          <CardContent className="p-5">
            <CreateAccountForm
              profileName={profile?.fullName ?? null}
              alertsEmail={profile?.email ?? accounts?.[0]?.email ?? null}
              onCreated={(account) => {
                setShowCreate(false);
                if (!profile?.fullName) void refreshProfile().catch(() => {}); // a name may have been saved
                loadAccounts();
                onSelect(account.accountNumber);
              }}
            />
          </CardContent>
        </Card>
      )}

      {role === "ADMIN" && (
        <div className="mt-4 flex flex-col gap-3">
          <Separator />
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="self-start"
            onClick={() => setShowAdminLookup((v) => !v)}
          >
            Admin: look up any account
          </Button>
          {showAdminLookup && <AdminLookup onSelect={onSelect} />}
        </div>
      )}
    </div>
  );
}
