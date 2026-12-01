import { useState } from "react";

import { useAuth } from "@/contexts/AuthContext";

import { LoginScreen } from "./LoginScreen";
import { RegisterScreen } from "./RegisterScreen";

type Mode = "login" | "register";

export function AuthGate() {
  const { sessionExpiredMessage } = useAuth();
  const [mode, setMode] = useState<Mode>("login");
  const [banner, setBanner] = useState<string | null>(null);
  const [prefillEmail, setPrefillEmail] = useState<string | undefined>(undefined);

  if (mode === "register") {
    // A verified registration logs the user in, so the app leaves this screen by itself.
    return (
      <RegisterScreen
        onSwitchToLogin={(email) => {
          if (email) {
            setPrefillEmail(email);
            setBanner("This email already has an account — please log in.");
          }
          setMode("login");
        }}
      />
    );
  }

  return (
    <LoginScreen
      onSwitchToRegister={() => {
        setBanner(null);
        setMode("register");
      }}
      banner={banner ?? sessionExpiredMessage}
      bannerTone={banner ? "success" : "warning"}
      prefillEmail={prefillEmail}
    />
  );
}
