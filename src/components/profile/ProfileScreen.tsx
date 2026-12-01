import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Camera, Lock, LogOut, Mail, Phone, Trash2, User } from "lucide-react";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { getMyAccounts } from "@/api/accounts";
import { ApiError } from "@/api/client";
import * as profileApi from "@/api/profile";
import { useAuth } from "@/contexts/AuthContext";
import { accountTypeLabel, formatCurrency } from "@/lib/format";
import { isValidPhone } from "@/lib/validation";
import type { AccountResponse } from "@/types/banking";

interface ProfileScreenProps {
  onBack: () => void;
}

function errorMessage(err: unknown, fallback: string): string {
  return err instanceof ApiError ? err.message : fallback;
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <Card>
      <CardContent className="flex flex-col gap-4 p-5">
        <h2 className="text-sm font-semibold">{title}</h2>
        {children}
      </CardContent>
    </Card>
  );
}

/** A field the customer can't change here, with how to change it. */
function ReadOnlyField({
  icon,
  label,
  value,
  hint,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  hint: string;
}) {
  return (
    <div className="flex items-start gap-3">
      <span className="mt-0.5 text-muted-foreground">{icon}</span>
      <div className="min-w-0 flex-1">
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="truncate text-sm font-medium">{value}</p>
        <p className="mt-0.5 flex items-center gap-1 text-xs text-muted-foreground">
          <Lock size={11} /> {hint}
        </p>
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ photo

const PHOTO_OUTPUT_SIZE = 512;
const MAX_PICK_BYTES = 15 * 1024 * 1024;

/** Center-crops to a square and shrinks it in the browser, so uploads are small (the server re-encodes anyway). */
async function toSquareJpeg(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  try {
    const side = Math.min(bitmap.width, bitmap.height);
    if (side < 64) throw new Error("The photo must be at least 64×64 pixels.");
    const out = Math.min(PHOTO_OUTPUT_SIZE, side);
    const canvas = document.createElement("canvas");
    canvas.width = out;
    canvas.height = out;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Your browser can't process images.");
    ctx.fillStyle = "#ffffff"; // transparent PNG areas
    ctx.fillRect(0, 0, out, out);
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, out, out);
    return await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Couldn't process the photo."))), "image/jpeg", 0.9)
    );
  } finally {
    bitmap.close();
  }
}

function PhotoEditor({ name }: { name: string }) {
  const { profile, photoUrl, setProfile } = useAuth();
  const fileInput = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<{ blob: Blob; url: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => () => {
    if (preview) URL.revokeObjectURL(preview.url);
  }, [preview]);

  async function handleFile(file: File | undefined) {
    if (fileInput.current) fileInput.current.value = ""; // allow picking the same file again
    if (!file) return;
    setError(null);
    if (!["image/jpeg", "image/png"].includes(file.type)) {
      setError("Choose a JPEG or PNG photo.");
      return;
    }
    if (file.size > MAX_PICK_BYTES) {
      setError("That photo is too big. Choose one under 15 MB.");
      return;
    }
    try {
      const blob = await toSquareJpeg(file);
      setPreview({ blob, url: URL.createObjectURL(blob) });
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Couldn't read that photo.");
    }
  }

  async function save() {
    if (!preview) return;
    setBusy(true);
    setError(null);
    try {
      setProfile(await profileApi.uploadPhoto(preview.blob));
      setPreview(null);
    } catch (err: unknown) {
      setError(errorMessage(err, "Couldn't save the photo."));
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!profile) return;
    setBusy(true);
    setError(null);
    try {
      await profileApi.deletePhoto();
      setProfile({ ...profile, hasPhoto: false, photoUpdatedAt: null });
    } catch (err: unknown) {
      setError(errorMessage(err, "Couldn't remove the photo."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col items-center gap-3">
      <div className="relative">
        <Avatar name={name} src={preview?.url ?? photoUrl} className="h-28 w-28 text-3xl" />
        {!preview && (
          <Button
            type="button"
            size="icon"
            className="absolute bottom-0 right-0 h-9 w-9 rounded-full border-2 border-background"
            onClick={() => fileInput.current?.click()}
            disabled={busy}
            aria-label={photoUrl ? "Change photo" : "Add photo"}
          >
            <Camera size={16} />
          </Button>
        )}
        <input
          ref={fileInput}
          type="file"
          accept="image/jpeg,image/png"
          className="hidden"
          onChange={(e) => void handleFile(e.target.files?.[0])}
        />
      </div>

      {preview ? (
        <div className="flex flex-col items-center gap-2">
          <p className="text-xs text-muted-foreground">This is how your photo will look.</p>
          <div className="flex gap-2">
            <Button type="button" size="sm" onClick={() => void save()} disabled={busy}>
              {busy ? "Saving…" : "Save photo"}
            </Button>
            <Button type="button" size="sm" variant="ghost" onClick={() => setPreview(null)} disabled={busy}>
              Cancel
            </Button>
          </div>
        </div>
      ) : (
        photoUrl && (
          <Button
            type="button"
            size="sm"
            variant="ghost"
            className="text-muted-foreground"
            onClick={() => void remove()}
            disabled={busy}
          >
            <Trash2 size={14} /> Remove photo
          </Button>
        )
      )}

      {error && (
        <Alert variant="destructive" className="w-full">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
    </div>
  );
}

// ------------------------------------------------------------------ phone

function PhoneField() {
  const { profile, setProfile } = useAuth();
  const [editing, setEditing] = useState(false);
  const [phone, setPhone] = useState(profile?.phone ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!isValidPhone(phone)) {
      setError("Enter a valid phone number, including country code (e.g. +44 7911 123456).");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      setProfile(await profileApi.updatePhone(phone.trim()));
      setEditing(false);
      setSaved(true);
    } catch (err: unknown) {
      setError(errorMessage(err, "Couldn't update your phone number."));
    } finally {
      setBusy(false);
    }
  }

  if (!editing) {
    return (
      <div className="flex items-start gap-3">
        <span className="mt-0.5 text-muted-foreground">
          <Phone size={16} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-xs text-muted-foreground">Phone</p>
          <p className="truncate text-sm font-medium">{profile?.phone}</p>
          {saved && <p className="mt-0.5 text-xs text-success">Saved. Your accounts use the new number.</p>}
        </div>
        <Button
          type="button"
          size="sm"
          variant="secondary"
          onClick={() => {
            setPhone(profile?.phone ?? "");
            setSaved(false);
            setEditing(true);
          }}
        >
          Edit
        </Button>
      </div>
    );
  }

  return (
    <form className="flex flex-col gap-2" onSubmit={(e) => void save(e)} noValidate>
      <label className="text-xs text-muted-foreground" htmlFor="profile-phone">
        Phone, with country code
      </label>
      <Input
        id="profile-phone"
        type="tel"
        value={phone}
        onChange={(e) => setPhone(e.target.value)}
        autoComplete="tel"
        disabled={busy}
        autoFocus
        error={!!error}
      />
      {error && <p className="text-xs text-danger">{error}</p>}
      <div className="flex gap-2">
        <Button type="submit" size="sm" disabled={busy}>
          {busy ? "Saving…" : "Save"}
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={() => setEditing(false)} disabled={busy}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

// ------------------------------------------------------------------ password

function ChangePasswordForm() {
  const { changePassword } = useAuth();
  const [open, setOpen] = useState(false);
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  function reset() {
    setCurrent("");
    setNext("");
    setConfirm("");
    setError(null);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!current) return setError("Enter your current password.");
    if (next.length < 8 || next.length > 72) return setError("The new password must be 8 to 72 characters.");
    if (next !== confirm) return setError("The new passwords don't match.");
    setBusy(true);
    try {
      await changePassword(current, next);
      reset();
      setOpen(false);
      setDone(true);
    } catch (err: unknown) {
      setError(errorMessage(err, "Couldn't change your password."));
    } finally {
      setBusy(false);
    }
  }

  if (!open) {
    return (
      <div className="flex flex-col gap-2">
        {done && (
          <Alert>
            <AlertDescription>Password changed. You were signed out on all your other devices.</AlertDescription>
          </Alert>
        )}
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-sm font-medium">Password</p>
            <p className="text-xs text-muted-foreground">Changing it signs you out everywhere else.</p>
          </div>
          <Button
            type="button"
            size="sm"
            variant="secondary"
            onClick={() => {
              setDone(false);
              setOpen(true);
            }}
          >
            Change
          </Button>
        </div>
      </div>
    );
  }

  return (
    <form className="flex flex-col gap-3" onSubmit={(e) => void submit(e)} noValidate>
      <Input
        type="password"
        placeholder="Current password"
        autoComplete="current-password"
        value={current}
        onChange={(e) => setCurrent(e.target.value)}
        disabled={busy}
        autoFocus
      />
      <Input
        type="password"
        placeholder="New password (min 8 characters)"
        autoComplete="new-password"
        value={next}
        onChange={(e) => setNext(e.target.value)}
        disabled={busy}
      />
      <Input
        type="password"
        placeholder="Confirm new password"
        autoComplete="new-password"
        value={confirm}
        onChange={(e) => setConfirm(e.target.value)}
        disabled={busy}
      />
      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
      <div className="flex gap-2">
        <Button type="submit" size="sm" disabled={busy}>
          {busy ? "Changing…" : "Change password"}
        </Button>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          onClick={() => {
            reset();
            setOpen(false);
          }}
          disabled={busy}
        >
          Cancel
        </Button>
      </div>
    </form>
  );
}

// ------------------------------------------------------------------ accounts

function AccountsList() {
  const [accounts, setAccounts] = useState<AccountResponse[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getMyAccounts()
      .then(setAccounts)
      .catch((err: unknown) => setError(errorMessage(err, "Couldn't load your accounts.")));
  }, []);

  if (error) {
    return <p className="text-sm text-danger">{error}</p>;
  }
  if (!accounts) {
    return <Skeleton className="h-14 w-full" />;
  }
  if (accounts.length === 0) {
    return <p className="text-sm text-muted-foreground">You don't have any accounts yet.</p>;
  }
  return (
    <ul className="flex flex-col divide-y divide-border">
      {accounts.map((a) => (
        <li key={a.accountNumber} className="flex items-center justify-between py-2.5 first:pt-0 last:pb-0">
          <div>
            <p className="text-sm font-medium">{accountTypeLabel(a.accountType)}</p>
            <p className="font-mono text-xs text-muted-foreground">•••• {a.accountNumber.slice(-4)}</p>
          </div>
          <div className="text-right">
            <p className="text-sm font-semibold tabular-nums">{formatCurrency(a.balance)}</p>
            <p className="text-xs text-muted-foreground">{a.status === "ACTIVE" ? "Active" : a.status}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}

// ------------------------------------------------------------------ screen

export function ProfileScreen({ onBack }: ProfileScreenProps) {
  const { profile, refreshProfile, logout } = useAuth();
  const [loadError, setLoadError] = useState<string | null>(null);

  // The profile normally loads at sign-in; fetch it here if that failed
  useEffect(() => {
    if (!profile) {
      refreshProfile().catch((err: unknown) => setLoadError(errorMessage(err, "Couldn't load your profile.")));
    }
  }, [profile, refreshProfile]);

  const name = profile?.fullName ?? profile?.email ?? "";
  const memberSince = profile
    ? new Date(profile.memberSince).toLocaleDateString("en-US", { month: "long", year: "numeric" })
    : "";

  return (
    <div className="mx-auto flex min-h-svh w-full max-w-md flex-col gap-6 px-4 pb-16 pt-6 lg:max-w-5xl lg:px-8 lg:pt-8">
      <header className="flex items-center gap-2">
        <Button variant="ghost" size="icon" className="rounded-full" onClick={onBack} aria-label="Back">
          <ArrowLeft size={18} />
        </Button>
        <h1 className="text-lg font-semibold">Profile</h1>
      </header>

      {loadError && (
        <Alert variant="destructive">
          <AlertDescription>{loadError}</AlertDescription>
        </Alert>
      )}

      {!profile ? (
        !loadError && <Skeleton className="h-64 w-full rounded-card" />
      ) : (
        <div className="flex flex-col gap-6 lg:grid lg:grid-cols-2 lg:items-start lg:gap-8">
          <div className="flex flex-col gap-6">
            <Card>
              <CardContent className="flex flex-col items-center gap-3 p-6 text-center">
                <PhotoEditor name={name} />
                <div>
                  <p className="text-lg font-semibold">{profile.fullName ?? "Name not set"}</p>
                  <p className="text-xs text-muted-foreground">Customer since {memberSince}</p>
                </div>
              </CardContent>
            </Card>

            <Section title="Personal details">
              <ReadOnlyField
                icon={<User size={16} />}
                label="Full name"
                value={profile.fullName ?? "Not set yet"}
                hint={
                  profile.fullName
                    ? "Your legal name. Contact the bank to change it."
                    : "You'll be asked for it when you open an account."
                }
              />
              <ReadOnlyField
                icon={<Mail size={16} />}
                label="Email"
                value={profile.email}
                hint="Your login. Contact the bank to change it."
              />
              <PhoneField />
            </Section>
          </div>

          <div className="flex flex-col gap-6">
            <Section title="Security">
              <ChangePasswordForm />
            </Section>

            <Section title="Your accounts">
              <AccountsList />
            </Section>

            <Button variant="secondary" onClick={() => void logout()}>
              <LogOut size={16} /> Log out
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
