"use client";

import { useState } from "react";

import { Button } from "@/components/ui/Button";
import { FootstepLoader } from "@/components/ui/FootstepLoader";
import { FormField, inputClasses } from "@/components/ui/FormField";
import { useAuth } from "@/providers/AuthProvider";

/**
 * Sign-in / register inside the booking drawer. Form data in the booking
 * form is untouched while this step is shown.
 */
export function AuthStep({ defaultEmail, defaultName, onAuthenticated }: { defaultEmail: string; defaultName: string; onAuthenticated: () => void }) {
  const { signInWithEmail, registerWithEmail, signInWithGoogle } = useAuth();
  const [mode, setMode] = useState<"signin" | "register">("signin");
  const [name, setName] = useState(defaultName);
  const [email, setEmail] = useState(defaultEmail);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState<"email" | "google" | null>(null);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!/^\S+@\S+\.\S+$/.test(email)) return setError("Enter a valid email address.");
    if (password.length < 6) return setError("Password must be at least 6 characters.");
    if (mode === "register" && !name.trim()) return setError("Please enter your name.");
    setBusy("email");
    try {
      if (mode === "register") await registerWithEmail(name.trim(), email, password);
      else await signInWithEmail(email, password);
      onAuthenticated();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
    } finally {
      setBusy(null);
    }
  };

  const google = async () => {
    setError(null);
    setBusy("google");
    try {
      await signInWithGoogle();
      onAuthenticated();
    } catch {
      setError("Google sign-in failed. Please try again.");
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="px-6 pb-8 pt-4">
      <h3 className="font-display text-2xl text-plum">Almost there</h3>
      <p className="mt-2 text-sm text-muted">
        {mode === "signin" ? "Please login to continue with your booking." : "Create an account to continue with your booking."} Your
        booking details are saved.
      </p>

      <form onSubmit={submit} noValidate className="mt-6 space-y-4">
        {mode === "register" && (
          <FormField id="auth-name" label="Name">
            <input id="auth-name" type="text" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} className={inputClasses} />
          </FormField>
        )}
        <FormField id="auth-email" label="Email">
          <input id="auth-email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className={inputClasses} />
        </FormField>
        <FormField id="auth-password" label="Password" hint={mode === "register" ? "At least 6 characters." : undefined}>
          <input
            id="auth-password"
            type="password"
            autoComplete={mode === "register" ? "new-password" : "current-password"}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className={inputClasses}
            aria-describedby={mode === "register" ? "auth-password-hint" : undefined}
          />
        </FormField>
        {error && (
          <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">
            {error}
          </p>
        )}
        <Button type="submit" size="lg" className="w-full" disabled={busy !== null}>
          {busy === "email" ? <FootstepLoader tone="milk" size="xs" label="Please wait…" /> : "Continue"}
        </Button>
      </form>

      <div className="my-5 flex items-center gap-3 text-xs text-muted">
        <span className="h-px flex-1 bg-line" /> OR <span className="h-px flex-1 bg-line" />
      </div>

      <Button variant="secondary" size="lg" className="w-full" onClick={google} disabled={busy !== null}>
        {busy === "google" ? (
          <FootstepLoader size="xs" label="Connecting to Google…" />
        ) : (
          <>
            <svg viewBox="0 0 24 24" className="size-5" aria-hidden="true">
              <path fill="#4285F4" d="M22.5 12.3c0-.8-.1-1.5-.2-2.2H12v4.2h5.9a5 5 0 0 1-2.2 3.3v2.7h3.5c2.1-1.9 3.3-4.7 3.3-8z" />
              <path fill="#34A853" d="M12 23c3 0 5.5-1 7.3-2.7l-3.5-2.7c-1 .7-2.3 1.1-3.8 1.1-2.9 0-5.4-2-6.3-4.7H2.1v2.8A11 11 0 0 0 12 23z" />
              <path fill="#FBBC05" d="M5.7 14a6.6 6.6 0 0 1 0-4.2V7H2.1a11 11 0 0 0 0 9.9L5.7 14z" />
              <path fill="#EA4335" d="M12 5.4c1.6 0 3.1.6 4.2 1.7l3.2-3.2A11 11 0 0 0 2.1 7l3.6 2.8C6.6 7.3 9.1 5.4 12 5.4z" />
            </svg>
            Continue with Google
          </>
        )}
      </Button>

      <p className="mt-6 text-center text-sm text-muted">
        {mode === "signin" ? "Don't have an account? " : "Already have an account? "}
        <button
          type="button"
          onClick={() => {
            setMode((m) => (m === "signin" ? "register" : "signin"));
            setError(null);
          }}
          className="font-bold text-plum underline decoration-rose underline-offset-4 hover:decoration-plum"
        >
          {mode === "signin" ? "Create one" : "Sign in"}
        </button>
      </p>
    </div>
  );
}
