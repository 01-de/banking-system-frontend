import { X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { TransactionsList } from "./TransactionsList";
import type { TransactionResponse } from "@/types/banking";

interface NotificationsPanelProps {
  accountNumber: string;
  transactions: TransactionResponse[];
  isLoading: boolean;
  isForbidden?: boolean;
  error: string | null;
  onClose: () => void;
}

export function NotificationsPanel({
  accountNumber,
  transactions,
  isLoading,
  isForbidden,
  error,
  onClose,
}: NotificationsPanelProps) {
  const received = transactions.filter((tx) => tx.receiverAccountNumber === accountNumber);

  return (
    <div className="max-h-96 overflow-y-auto">
      <div className="flex items-center justify-between border-b border-border px-4 py-3">
        <p className="text-sm font-medium">Money received</p>
        <Button variant="ghost" size="icon" className="h-7 w-7 rounded-full" onClick={onClose} aria-label="Close">
          <X size={16} />
        </Button>
      </div>
      <div className="px-4">
        <TransactionsList
          accountNumber={accountNumber}
          transactions={received}
          isLoading={isLoading}
          isForbidden={isForbidden}
          error={error}
        />
      </div>
    </div>
  );
}
