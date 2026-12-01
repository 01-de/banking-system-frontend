import { useCallback, useEffect, useState } from "react";

import { getMyAccounts } from "@/api/accounts";

import { AccountPicker } from "@/components/banking/AccountPicker";
import { Dashboard } from "@/components/banking/Dashboard";
import { PaymentFlow } from "@/components/banking/PaymentFlow";
import { TransferFlow } from "@/components/banking/TransferFlow";
import { AuthBootScreen } from "@/components/auth/AuthBootScreen";
import { AuthGate } from "@/components/auth/AuthGate";
import { ProfileScreen } from "@/components/profile/ProfileScreen";
import { useAuth } from "@/contexts/AuthContext";
import { getLastAccount, setLastAccount } from "@/lib/lastAccount";

type Screen = "dashboard" | "transfer" | "payment" | "profile";

function App() {
  const { status, profile } = useAuth();
  const userId = profile?.id ?? null;
  const [accountNumber, setAccountNumberState] = useState<string | null>(null);
  const [screen, setScreen] = useState<Screen>("dashboard");
  const [refreshKey, setRefreshKey] = useState(0);
  // After sign-in or a page refresh, reopen the last account before showing anything
  const [restoring, setRestoring] = useState(true);

  const selectAccount = useCallback(
    (number: string) => {
      setAccountNumberState(number);
      if (userId) setLastAccount(userId, number);
    },
    [userId]
  );

  useEffect(() => {
    if (status === "unauthenticated") {
      setAccountNumberState(null);
      setScreen("dashboard");
      setRestoring(true);
    }
  }, [status]);

  // The last account if it still exists, otherwise the first one; no accounts → the picker (to open one)
  useEffect(() => {
    if (status !== "authenticated" || !restoring) return;
    if (!userId) {
      setRestoring(false); // profile didn't load: fall back to the picker
      return;
    }
    let cancelled = false;
    getMyAccounts()
      .then((accounts) => {
        if (cancelled) return;
        const remembered = getLastAccount(userId);
        const pick = accounts.find((a) => a.accountNumber === remembered) ?? accounts[0];
        if (pick) selectAccount(pick.accountNumber);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setRestoring(false);
      });
    return () => {
      cancelled = true;
    };
  }, [status, userId, restoring, selectAccount]);

  if (status === "booting" || (status === "authenticated" && restoring)) {
    return <AuthBootScreen />;
  }

  if (status === "unauthenticated") {
    return <AuthGate />;
  }

  if (screen === "profile") {
    return <ProfileScreen onBack={() => setScreen("dashboard")} />;
  }

  if (!accountNumber) {
    return <AccountPicker onSelect={selectAccount} onOpenProfile={() => setScreen("profile")} />;
  }

  if (screen === "transfer") {
    return (
      <TransferFlow
        senderAccountNumber={accountNumber}
        onSenderChange={selectAccount}
        onClose={() => setScreen("dashboard")}
        onCompleted={() => setRefreshKey((k) => k + 1)}
      />
    );
  }

  if (screen === "payment") {
    return (
      <PaymentFlow
        accountNumber={accountNumber}
        onClose={() => setScreen("dashboard")}
        onCompleted={() => setRefreshKey((k) => k + 1)}
      />
    );
  }

  return (
    <Dashboard
      key={refreshKey}
      accountNumber={accountNumber}
      onTransfer={() => setScreen("transfer")}
      onTopUp={() => setScreen("payment")}
      onSwitchAccount={() => setAccountNumberState(null)}
      onOpenProfile={() => setScreen("profile")}
    />
  );
}

export default App;
