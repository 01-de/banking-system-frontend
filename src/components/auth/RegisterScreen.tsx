import { useEffect, useState } from "react";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp";
import { useAuth } from "@/contexts/AuthContext";
import { ApiError } from "@/api/client";
import { isValidEmail, isValidFullName, isValidPhone } from "@/lib/validation";
import type { RegistrationPendingResponse } from "@/types/auth";

const CODE_LENGTH = 6;

interface RegisterScreenProps {
  /** Pass the email when it already has an account, so the login screen can prefill it. */
  onSwitchToLogin: (email?: string) => void;
}

type Step = "details" | "code";

function errorCode(err: unknown): string | undefined {
  return err instanceof ApiError && typeof err.raw === "object" ? err.raw?.code : undefined;
}

function errorMessage(err: unknown, fallback: string): string {
  return err instanceof ApiError ? err.message : fallback;
}

export function RegisterScreen({ onSwitchToLogin }: RegisterScreenProps) {
  const { register, verifyRegistration, resendRegistrationCode } = useAuth();
  const [step, setStep] = useState<Step>("details");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [emailTaken, setEmailTaken] = useState(false);
  const [fullNameError, setFullNameError] = useState<string | null>(null);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [phoneError, setPhoneError] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [confirmPasswordError, setConfirmPasswordError] = useState<string | null>(null);

  // code step
  const [pending, setPending] = useState<RegistrationPendingResponse | null>(null);
  const [code, setCode] = useState("");
  const [isVerifying, setIsVerifying] = useState(false);
  const [codeError, setCodeError] = useState<string | null>(null);
  const [codeNotice, setCodeNotice] = useState<string | null>(null);
  const [resendIn, setResendIn] = useState(0);

  // Countdown until "Send a new code" is allowed (the API allows one code per 60 s)
  useEffect(() => {
    if (!pending) return;
    const tick = () =>
      setResendIn(Math.max(0, Math.ceil((Date.parse(pending.resendAvailableAt) - Date.now()) / 1000)));
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [pending]);

  function validate(): boolean {
    let valid = true;
    if (!isValidFullName(fullName)) {
      setFullNameError("Enter your full name (letters, spaces, apostrophes and hyphens).");
      valid = false;
    } else {
      setFullNameError(null);
    }
    if (!isValidEmail(email)) {
      setEmailError("Enter a valid email address.");
      valid = false;
    } else {
      setEmailError(null);
    }
    if (!isValidPhone(phone)) {
      setPhoneError("Enter a valid phone number, including country code (e.g. +44 7911 123456).");
      valid = false;
    } else {
      setPhoneError(null);
    }
    if (password.length < 8) {
      setPasswordError("Password must be at least 8 characters.");
      valid = false;
    } else {
      setPasswordError(null);
    }
    if (password !== confirmPassword) {
      setConfirmPasswordError("Passwords don't match.");
      valid = false;
    } else {
      setConfirmPasswordError(null);
    }
    return valid;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setEmailTaken(false);
    if (!validate()) return;

    setIsSubmitting(true);
    try {
      const result = await register({
        email: email.trim(),
        fullName: fullName.trim().replace(/\s+/g, " "),
        phone: phone.trim(),
        password,
      });
      setPending(result);
      setCode("");
      setCodeError(null);
      setCodeNotice(null);
      setStep("code");
    } catch (err: unknown) {
      setEmailTaken(errorCode(err) === "EMAIL_TAKEN");
      setError(errorMessage(err, "Something went wrong. Please try again."));
    } finally {
      setIsSubmitting(false);
    }
  }

  async function submitCode(value: string) {
    if (!pending || value.length !== CODE_LENGTH) return;
    setIsVerifying(true);
    setCodeError(null);
    setCodeNotice(null);
    try {
      // Success logs the user in: the app then leaves this screen by itself.
      await verifyRegistration({ email: pending.email, code: value, password });
    } catch (err: unknown) {
      const reason = errorCode(err);
      const message = errorMessage(err, "Couldn't verify that code.");
      if (reason === "TOO_MANY_ATTEMPTS" || reason === "NO_PENDING_REGISTRATION") {
        // The registration is gone: start over from the form (fields are kept)
        backToDetails(message);
      } else if (reason === "EMAIL_TAKEN") {
        backToDetails(message);
        setEmailTaken(true);
      } else {
        setCodeError(message); // INVALID_CODE ("... N attempts left"), CODE_EXPIRED, ...
        setCode("");
      }
    } finally {
      setIsVerifying(false);
    }
  }

  function handleCodeChange(value: string) {
    setCode(value);
    if (value.length === CODE_LENGTH) void submitCode(value);
  }

  async function handleResend() {
    if (!pending) return;
    setCodeError(null);
    setCodeNotice(null);
    try {
      const result = await resendRegistrationCode(pending.email);
      setPending(result);
      setCode("");
      setCodeNotice(`We sent a new code to ${result.email}.`);
    } catch (err: unknown) {
      const reason = errorCode(err);
      const message = errorMessage(err, "Couldn't send a new code.");
      if (reason === "RESEND_LIMIT_REACHED" || reason === "NO_PENDING_REGISTRATION") {
        backToDetails(message);
      } else {
        setCodeError(message); // CODE_RECENTLY_SENT: "... in N seconds"
      }
    }
  }

  function backToDetails(message: string | null) {
    setStep("details");
    setPending(null);
    setCode("");
    setError(message);
  }

  if (step === "code" && pending) {
    const expiresAt = new Date(pending.expiresAt).toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    });
    return (
      <div className="mx-auto flex min-h-svh w-full max-w-md flex-col justify-center gap-6 px-4 md:max-w-2xl">
        <div className="flex flex-col gap-6 md:rounded-card md:border md:border-border md:bg-card md:p-10 md:shadow-sm">
          <div>
            <h1 className="text-2xl font-semibold">Check your email</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              We sent a {CODE_LENGTH}-digit code to{" "}
              <span className="font-medium text-foreground">{pending.email}</span>. Enter it to finish
              creating your account. It expires at {expiresAt}.
            </p>
          </div>

          <div className="flex flex-col items-center gap-4">
            <InputOTP
              maxLength={CODE_LENGTH}
              value={code}
              onChange={handleCodeChange}
              disabled={isVerifying}
              autoFocus
            >
              <InputOTPGroup>
                {Array.from({ length: CODE_LENGTH }).map((_, i) => (
                  <InputOTPSlot key={i} index={i} />
                ))}
              </InputOTPGroup>
            </InputOTP>
            {isVerifying && <p className="text-sm text-muted-foreground">Verifying…</p>}
          </div>

          {codeError && (
            <Alert variant="destructive">
              <AlertDescription>{codeError}</AlertDescription>
            </Alert>
          )}
          {codeNotice && (
            <Alert>
              <AlertDescription>{codeNotice}</AlertDescription>
            </Alert>
          )}

          <div className="flex flex-col gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={handleResend}
              disabled={isVerifying || resendIn > 0}
            >
              {resendIn > 0 ? `Send a new code in ${resendIn}s` : "Send a new code"}
            </Button>
            <Button
              type="button"
              variant="ghost"
              onClick={() => backToDetails(null)}
              disabled={isVerifying}
              className="text-sm text-muted-foreground hover:bg-transparent hover:text-foreground"
            >
              Use a different email
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto flex min-h-svh w-full max-w-md flex-col justify-center gap-6 px-4 md:max-w-2xl">
      <div className="flex flex-col gap-6 md:rounded-card md:border md:border-border md:bg-card md:p-10 md:shadow-sm">
      <div>
        <h1 className="text-2xl font-semibold">Create an account</h1>
        <p className="mt-1 text-sm text-muted-foreground">Takes less than a minute.</p>
      </div>

      <form className="flex flex-col gap-3" onSubmit={handleSubmit} noValidate>
        <div>
          <Input
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="Full name"
            autoComplete="name"
            disabled={isSubmitting}
            autoFocus
            required
            error={!!fullNameError}
          />
          {fullNameError && <p className="mt-1 text-xs text-danger">{fullNameError}</p>}
        </div>
        <div>
          <Input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Email"
            autoComplete="email"
            disabled={isSubmitting}
            required
            error={!!emailError}
          />
          {emailError && <p className="mt-1 text-xs text-danger">{emailError}</p>}
        </div>
        <div>
          <Input
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="Phone with country code (e.g. +44 7911 123456)"
            autoComplete="tel"
            disabled={isSubmitting}
            required
            error={!!phoneError}
          />
          {phoneError && <p className="mt-1 text-xs text-danger">{phoneError}</p>}
        </div>
        <div>
          <Input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Password (min 8 characters)"
            autoComplete="new-password"
            disabled={isSubmitting}
            required
            error={!!passwordError}
          />
          {passwordError && <p className="mt-1 text-xs text-danger">{passwordError}</p>}
        </div>
        <div>
          <Input
            type="password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder="Confirm password"
            autoComplete="new-password"
            disabled={isSubmitting}
            required
            error={!!confirmPasswordError}
          />
          {confirmPasswordError && (
            <p className="mt-1 text-xs text-danger">{confirmPasswordError}</p>
          )}
        </div>

        {error && (
          <Alert variant="destructive">
            <AlertDescription>
              {error}
              {emailTaken && (
                <>
                  {" "}
                  <button
                    type="button"
                    className="font-medium underline"
                    onClick={() => onSwitchToLogin(email.trim())}
                  >
                    Log in instead
                  </button>
                </>
              )}
            </AlertDescription>
          </Alert>
        )}

        <Button type="submit" size="lg" disabled={isSubmitting}>
          {isSubmitting ? "Sending code…" : "Create account"}
        </Button>
      </form>

      <Button
        type="button"
        variant="ghost"
        onClick={() => onSwitchToLogin()}
        className="self-start px-0 text-sm text-muted-foreground hover:bg-transparent hover:text-foreground"
      >
        Already have an account? <span className="text-accent">Log in</span>
      </Button>
      </div>
    </div>
  );
}
