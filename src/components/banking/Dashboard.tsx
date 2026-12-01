import { Bell, LogOut } from "lucide-react";
import { useState } from "react";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/contexts/AuthContext";
import { useAccount } from "@/hooks/useAccount";
import { useTransactionHistory } from "@/hooks/useTransactionHistory";

import { BalanceCard } from "./BalanceCard";
import { MonthlyInsights } from "./MonthlyInsights";
import { NotificationsPanel } from "./NotificationsPanel";
import { QuickActions } from "./QuickActions";
import { TransactionsList } from "./TransactionsList";

interface DashboardProps {
  accountNumber: string;
  onTransfer?: () => void;
  onTopUp?: () => void;
  onSwitchAccount?: () => void;
  onOpenProfile?: () => void;
}

export function Dashboard({
  accountNumber,
  onTransfer,
  onTopUp,
  onSwitchAccount,
  onOpenProfile,
}: DashboardProps) {
  const { role, logout, profile, photoUrl } = useAuth();
  const {
    account,
    isLoading,
    isRateLimited,
    isForbidden,
    error,
    blockThisAccount,
    isBlocking,
    unblockThisAccount,
    isUnblocking,
  } = useAccount(accountNumber);
  const history = useTransactionHistory(accountNumber);
  const displayName = profile?.fullName ?? account?.accountHolderName ?? accountNumber;
  const [showNotifications, setShowNotifications] = useState(false);

  return (
    <div className="mx-auto flex min-h-svh w-full max-w-md flex-col gap-6 px-4 pb-16 pt-6 lg:max-w-5xl lg:px-8 lg:pt-8">
      <header className="flex items-center justify-between">
        <Button
          type="button"
          variant="ghost"
          className="h-auto justify-start gap-3 px-2 py-1.5 text-left font-normal"
          onClick={onOpenProfile}
          aria-label="Open your profile"
        >
          <Avatar name={displayName} src={photoUrl} />
          <div>
            <p className="text-xs text-muted-foreground">Welcome back</p>
            <p className="text-sm font-medium">{displayName}</p>
          </div>
        </Button>

        <div className="flex items-center gap-2">
          <Popover open={showNotifications} onOpenChange={setShowNotifications}>
            <PopoverTrigger asChild>
              <Button variant="secondary" size="icon" className="rounded-full" aria-label="Notifications">
                <Bell size={18} />
              </Button>
            </PopoverTrigger>
            <PopoverContent align="end" className="w-80 p-0">
              <NotificationsPanel
                accountNumber={accountNumber}
                transactions={history.transactions}
                isLoading={history.isLoading}
                isForbidden={history.isForbidden}
                error={history.error}
                onClose={() => setShowNotifications(false)}
              />
            </PopoverContent>
          </Popover>

          <Button
            variant="secondary"
            size="icon"
            className="rounded-full"
            aria-label="Log out"
            onClick={() => void logout()}
          >
            <LogOut size={18} />
          </Button>
        </div>
      </header>

      <div className="flex flex-col gap-6 lg:grid lg:grid-cols-3 lg:items-start lg:gap-8">
        <div className="flex flex-col gap-6 lg:col-span-2">
          {isLoading && <Skeleton className="h-44 w-full rounded-card" />}

          {!isLoading && isRateLimited && (
            <Alert variant="warning">
              <AlertDescription>Too many requests — retrying shortly…</AlertDescription>
            </Alert>
          )}

          {!isLoading && isForbidden && (
            <Alert>
              <AlertDescription className="text-muted-foreground">
                You don't have access to this account.
              </AlertDescription>
            </Alert>
          )}

          {!isLoading && error && (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          {!isLoading && account && (
            <BalanceCard
              account={account}
              role={role}
              onBlock={blockThisAccount}
              isBlocking={isBlocking}
              onUnblock={unblockThisAccount}
              isUnblocking={isUnblocking}
            />
          )}

          <QuickActions
            role={role}
            onTransfer={onTransfer}
            onTopUp={onTopUp}
            onMore={onSwitchAccount}
          />

          <MonthlyInsights accountNumber={accountNumber} />
        </div>

        <Card className="lg:sticky lg:top-8">
          <CardHeader>
            <CardTitle>Recent activity</CardTitle>
          </CardHeader>
          <CardContent className="pt-0">
            <TransactionsList
              accountNumber={accountNumber}
              transactions={history.transactions}
              isLoading={history.isLoading}
              isForbidden={history.isForbidden}
              error={history.error}
            />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
