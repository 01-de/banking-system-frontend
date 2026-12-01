import { Mail, Phone, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { accountTypeLabel } from "@/lib/format";
import type { AccountResponse } from "@/types/banking";

interface ProfilePanelProps {
  account: AccountResponse;
  onClose: () => void;
}

export function ProfilePanel({ account, onClose }: ProfilePanelProps) {
  return (
    <div>
      <div className="flex items-center justify-between border-b border-border px-4 py-3">
        <p className="text-sm font-medium">Profile</p>
        <Button variant="ghost" size="icon" className="h-7 w-7 rounded-full" onClick={onClose} aria-label="Close">
          <X size={16} />
        </Button>
      </div>
      <div className="flex flex-col gap-3 p-4">
        <div>
          <p className="text-sm font-medium">{account.accountHolderName}</p>
          <p className="text-xs text-muted-foreground">
            {accountTypeLabel(account.accountType)} · {account.accountNumber}
          </p>
        </div>
        <div className="flex items-center gap-2 text-sm">
          <Mail size={14} className="shrink-0 text-muted-foreground" />
          <span className="truncate">{account.email}</span>
        </div>
        <div className="flex items-center gap-2 text-sm">
          <Phone size={14} className="shrink-0 text-muted-foreground" />
          <span className="truncate">{account.phone}</span>
        </div>
      </div>
    </div>
  );
}
