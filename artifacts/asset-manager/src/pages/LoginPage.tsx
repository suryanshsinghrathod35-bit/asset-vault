import { useState } from "react";
import { useLocation } from "wouter";
import { supabase } from "@/lib/supabase";
import { validateEmail } from "@/lib/validation";
import { FieldError } from "@/components/ui/field-error";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { Loader2, TrendingUp } from "lucide-react";

export default function LoginPage() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [mode, setMode] = useState<"login" | "reset">("login");
  const [resetSent, setResetSent] = useState(false);

  // touched tracks whether the user has interacted with each field
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const touch = (field: string) => setTouched((t) => ({ ...t, [field]: true }));

  const emailError = touched.email ? validateEmail(email) : null;
  const passwordError = touched.password && !password.trim() ? "Password is required" : null;

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    // Mark all fields touched so errors show on submit
    setTouched({ email: true, password: true });

    const eErr = validateEmail(email);
    const pErr = !password.trim() ? "Password is required" : null;
    if (eErr || pErr) return;

    setLoading(true);
    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    setLoading(false);
    if (error) {
      toast({ title: "Login failed", description: error.message, variant: "destructive" });
    } else {
      setLocation("/");
    }
  };

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setTouched({ email: true });
    if (validateEmail(email)) return;

    setLoading(true);
    const base = import.meta.env.BASE_URL.replace(/\/$/, "");
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}${base}/reset-password`,
    });
    setLoading(false);
    if (error) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } else {
      setResetSent(true);
    }
  };

  const switchMode = (next: "login" | "reset") => {
    setMode(next);
    setTouched({});
  };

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
            Manage your personal assets in one place
          </p>
        </div>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-lg">
              {mode === "login" ? "Sign in to your account" : "Reset your password"}
            </CardTitle>
            <CardDescription>
              {mode === "login"
                ? "Enter your credentials to access your assets"
                : "Enter your email and we'll send a reset link"}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {mode === "login" ? (
              <form onSubmit={handleLogin} className="space-y-4" noValidate>
                <div className="space-y-1.5">
                  <Label htmlFor="email">Email *</Label>
                  <Input
                    id="email"
                    type="email"
                    placeholder="you@example.com"
                    value={email}
                    onChange={(e) => { setEmail(e.target.value); touch("email"); }}
                    autoComplete="email"
                    className={emailError ? "border-destructive focus-visible:ring-destructive" : ""}
                    data-testid="input-email"
                  />
                  <FieldError error={emailError} />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="password">Password *</Label>
                  <Input
                    id="password"
                    type="password"
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => { setPassword(e.target.value); touch("password"); }}
                    autoComplete="current-password"
                    className={passwordError ? "border-destructive focus-visible:ring-destructive" : ""}
                    data-testid="input-password"
                  />
                  <FieldError error={passwordError} />
                </div>

                <Button type="submit" className="w-full min-h-[44px]" disabled={loading} data-testid="button-login">
                  {loading && <Loader2 className="w-4 h-4 animate-spin mr-2" />}
                  Sign In
                </Button>
                <button
                  type="button"
                  className="w-full text-sm text-muted-foreground hover:text-primary transition-colors"
                  onClick={() => switchMode("reset")}
                >
                  Forgot your password?
                </button>
              </form>
            ) : (
              <div className="space-y-4">
                {resetSent ? (
                  <div className="text-center py-4 space-y-2">
                    <p className="text-sm font-medium text-foreground">Check your email</p>
                    <p className="text-sm text-muted-foreground">
                      We sent a password reset link to <strong>{email}</strong>
                    </p>
                    <Button
                      variant="outline"
                      className="mt-2 min-h-[44px]"
                      onClick={() => { switchMode("login"); setResetSent(false); }}
                    >
                      Back to sign in
                    </Button>
                  </div>
                ) : (
                  <form onSubmit={handleReset} className="space-y-4" noValidate>
                    <div className="space-y-1.5">
                      <Label htmlFor="reset-email">Email *</Label>
                      <Input
                        id="reset-email"
                        type="email"
                        placeholder="you@example.com"
                        value={email}
                        onChange={(e) => { setEmail(e.target.value); touch("email"); }}
                        autoComplete="email"
                        className={emailError ? "border-destructive focus-visible:ring-destructive" : ""}
                        data-testid="input-reset-email"
                      />
                      <FieldError error={emailError} />
                    </div>
                    <Button type="submit" className="w-full min-h-[44px]" disabled={loading} data-testid="button-reset">
                      {loading && <Loader2 className="w-4 h-4 animate-spin mr-2" />}
                      Send Reset Link
                    </Button>
                    <button
                      type="button"
                      className="w-full text-sm text-muted-foreground hover:text-primary transition-colors"
                      onClick={() => switchMode("login")}
                    >
                      Back to sign in
                    </button>
                  </form>
                )}
              </div>
            )}
          </CardContent>
        </Card>

        <p className="text-center text-sm text-muted-foreground">
          Don't have an account?{" "}
          <button
            className="font-medium text-primary hover:underline"
            onClick={() => setLocation("/signup")}
            data-testid="link-signup"
          >
            Create one
          </button>
        </p>
      </div>
    </div>
  );
}
