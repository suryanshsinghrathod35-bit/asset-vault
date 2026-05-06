import { useState } from "react";
import { useLocation } from "wouter";
import { supabase } from "@/lib/supabase";
import {
  validateEmail,
  validateFullName,
  validatePassword,
  validateConfirmPassword,
  toTitleCase,
} from "@/lib/validation";
import { FieldError, PasswordStrengthBar } from "@/components/ui/field-error";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useToast } from "@/hooks/use-toast";
import { Loader2, TrendingUp, AlertCircle, Eye, EyeOff } from "lucide-react";

type SignupError =
  | { kind: "confirmed" }
  | { kind: "unconfirmed" }
  | { kind: "other"; message: string }
  | null;

function PasswordInput({
  id,
  placeholder,
  value,
  onChange,
  hasError,
  autoComplete,
  "data-testid": testId,
}: {
  id: string;
  placeholder: string;
  value: string;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  hasError?: boolean;
  autoComplete?: string;
  "data-testid"?: string;
}) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <Input
        id={id}
        type={show ? "text" : "password"}
        placeholder={placeholder}
        value={value}
        onChange={onChange}
        autoComplete={autoComplete}
        className={`pr-10 h-11 ${hasError ? "border-destructive focus-visible:ring-destructive" : ""}`}
        data-testid={testId}
      />
      <button
        type="button"
        onClick={() => setShow((s) => !s)}
        className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
        tabIndex={-1}
      >
        {show ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
      </button>
    </div>
  );
}

export default function SignupPage() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);
  const [signupError, setSignupError] = useState<SignupError>(null);

  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const touch = (field: string) => setTouched((t) => ({ ...t, [field]: true }));

  const nameError = touched.fullName ? validateFullName(fullName) : null;
  const emailError = touched.email ? validateEmail(email) : null;
  const passwordError = touched.password ? validatePassword(password) : null;
  const confirmError = touched.confirm
    ? validateConfirmPassword(password, confirmPassword)
    : null;

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    setSignupError(null);
    setTouched({ fullName: true, email: true, password: true, confirm: true });

    const errors = [
      validateFullName(fullName),
      validateEmail(email),
      validatePassword(password),
      validateConfirmPassword(password, confirmPassword),
    ];
    if (errors.some(Boolean)) return;

    setLoading(true);
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: { data: { full_name: fullName.trim() || null } },
    });
    setLoading(false);

    if (error) {
      const msg = error.message.toLowerCase();
      if (
        msg.includes("user already registered") ||
        msg.includes("already registered") ||
        msg.includes("already exists") ||
        error.status === 422
      ) {
        setSignupError({ kind: "confirmed" });
      } else {
        setSignupError({ kind: "other", message: error.message });
      }
      return;
    }

    if (data.user && (!data.user.identities || data.user.identities.length === 0)) {
      setSignupError({ kind: "unconfirmed" });
      return;
    }

    setDone(true);
  };

  if (done) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background p-4">
        <div className="w-full max-w-sm space-y-6">
          <div className="flex flex-col items-center gap-2">
            <div className="flex items-center justify-center w-12 h-12 rounded-xl bg-primary text-primary-foreground">
              <TrendingUp className="w-6 h-6" />
            </div>
            <h1 className="text-2xl font-bold text-foreground">AssetVault</h1>
          </div>
          <Card>
            <CardContent className="pt-6 text-center space-y-3">
              <p className="text-sm font-medium text-foreground">Check your email</p>
              <p className="text-sm text-muted-foreground">
                We sent a confirmation link to <strong>{email}</strong>. Click it to activate your account.
              </p>
              <Button variant="outline" onClick={() => setLocation("/login")} className="min-h-[44px]">
                Go to Sign In
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-4">
      <div className="w-full max-w-sm space-y-6">
        {/* Brand */}
        <div className="flex flex-col items-center gap-2">
          <div className="flex items-center justify-center w-12 h-12 rounded-xl bg-primary text-primary-foreground">
            <TrendingUp className="w-6 h-6" />
          </div>
          <h1 className="text-2xl font-bold text-foreground">AssetVault</h1>
          <p className="text-sm text-muted-foreground text-center">
            Start tracking your personal assets today
          </p>
        </div>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-lg">Create an account</CardTitle>
            <CardDescription>Enter your details to get started</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSignup} className="space-y-4" noValidate>
              {signupError && (
                <Alert variant="destructive" data-testid="alert-signup-error">
                  <AlertCircle className="h-4 w-4" />
                  <AlertDescription>
                    {signupError.kind === "confirmed" && (
                      <>
                        An account with this email already exists.{" "}
                        <button type="button" className="underline font-medium" onClick={() => setLocation("/login")}>
                          Sign in
                        </button>{" "}
                        or use{" "}
                        <button type="button" className="underline font-medium" onClick={() => setLocation("/login?forgot=1")}>
                          forgot password
                        </button>{" "}
                        if you need to reset it.
                      </>
                    )}
                    {signupError.kind === "unconfirmed" &&
                      "This email is already registered but not yet confirmed. Please check your inbox for the confirmation link."}
                    {signupError.kind === "other" && signupError.message}
                  </AlertDescription>
                </Alert>
              )}

              {/* Full Name */}
              <div className="space-y-1.5">
                <Label htmlFor="full-name">Full Name</Label>
                <Input
                  id="full-name"
                  type="text"
                  placeholder="Ravi Kumar"
                  value={fullName}
                  onChange={(e) => {
                    const v = toTitleCase(e.target.value.replace(/[^a-zA-Z\s]/g, ""));
                    setFullName(v);
                    touch("fullName");
                  }}
                  className={`h-11 ${nameError ? "border-destructive focus-visible:ring-destructive" : ""}`}
                  autoComplete="name"
                  data-testid="input-full-name"
                />
                <FieldError error={nameError} />
              </div>

              {/* Email */}
              <div className="space-y-1.5">
                <Label htmlFor="email">Email *</Label>
                <Input
                  id="email"
                  type="email"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    touch("email");
                    setSignupError(null);
                  }}
                  className={`h-11 ${emailError ? "border-destructive focus-visible:ring-destructive" : ""}`}
                  autoComplete="email"
                  data-testid="input-email"
                />
                <FieldError error={emailError} />
              </div>

              {/* Password */}
              <div className="space-y-1.5">
                <Label htmlFor="password">Password *</Label>
                <PasswordInput
                  id="password"
                  placeholder="Min. 8 characters"
                  value={password}
                  onChange={(e) => { setPassword(e.target.value); touch("password"); }}
                  hasError={!!passwordError}
                  autoComplete="new-password"
                  data-testid="input-password"
                />
                {touched.password && <PasswordStrengthBar password={password} />}
                <FieldError error={passwordError} />
              </div>

              {/* Confirm Password */}
              <div className="space-y-1.5">
                <Label htmlFor="confirm-password">Confirm Password *</Label>
                <PasswordInput
                  id="confirm-password"
                  placeholder="Re-enter your password"
                  value={confirmPassword}
                  onChange={(e) => { setConfirmPassword(e.target.value); touch("confirm"); }}
                  hasError={!!confirmError}
                  autoComplete="new-password"
                  data-testid="input-confirm-password"
                />
                <FieldError error={confirmError} />
              </div>

              <Button
                type="submit"
                className="w-full min-h-[44px]"
                disabled={loading}
                data-testid="button-signup"
              >
                {loading && <Loader2 className="w-4 h-4 animate-spin mr-2" />}
                Create Account
              </Button>
            </form>
          </CardContent>
        </Card>

        <p className="text-center text-sm text-muted-foreground">
          Already have an account?{" "}
          <button
            className="font-medium text-primary hover:underline"
            onClick={() => setLocation("/login")}
            data-testid="link-login"
          >
            Sign in
          </button>
        </p>
      </div>
    </div>
  );
}
