import { useState } from "react";
import { useLocation } from "wouter";
import { supabase } from "@/lib/supabase";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useToast } from "@/hooks/use-toast";
import { Loader2, TrendingUp, AlertCircle } from "lucide-react";

type SignupError =
  | { kind: "confirmed" }
  | { kind: "unconfirmed" }
  | { kind: "other"; message: string }
  | null;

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

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    setSignupError(null);

    if (password !== confirmPassword) {
      toast({ title: "Passwords don't match", variant: "destructive" });
      return;
    }
    if (password.length < 6) {
      toast({ title: "Password must be at least 6 characters", variant: "destructive" });
      return;
    }

    setLoading(true);
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { full_name: fullName.trim() || null },
      },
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

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-4">
      <div className="w-full max-w-sm space-y-6">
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
            {done ? (
              <div className="text-center py-4 space-y-3">
                <p className="text-sm font-medium text-foreground">Check your email</p>
                <p className="text-sm text-muted-foreground">
                  We sent a confirmation link to <strong>{email}</strong>. Click it to activate your account.
                </p>
                <Button variant="outline" onClick={() => setLocation("/login")}>
                  Go to Sign In
                </Button>
              </div>
            ) : (
              <form onSubmit={handleSignup} className="space-y-4">
                {signupError && (
                  <Alert variant="destructive" data-testid="alert-signup-error">
                    <AlertCircle className="h-4 w-4" />
                    <AlertDescription>
                      {signupError.kind === "confirmed" && (
                        <>
                          An account with this email already exists.{" "}
                          <button
                            type="button"
                            className="underline font-medium"
                            onClick={() => setLocation("/login")}
                          >
                            Sign in
                          </button>{" "}
                          or use{" "}
                          <button
                            type="button"
                            className="underline font-medium"
                            onClick={() => setLocation("/login?forgot=1")}
                          >
                            forgot password
                          </button>{" "}
                          if you need to reset it.
                        </>
                      )}
                      {signupError.kind === "unconfirmed" && (
                        <>
                          This email is already registered but not yet confirmed. Please check your
                          inbox for the confirmation link, or contact support if you need help.
                        </>
                      )}
                      {signupError.kind === "other" && signupError.message}
                    </AlertDescription>
                  </Alert>
                )}

                <div className="space-y-1.5">
                  <Label htmlFor="full-name">Full Name</Label>
                  <Input
                    id="full-name"
                    type="text"
                    placeholder="Ravi Kumar"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    data-testid="input-full-name"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="email">Email *</Label>
                  <Input
                    id="email"
                    type="email"
                    placeholder="you@example.com"
                    value={email}
                    onChange={(e) => { setEmail(e.target.value); setSignupError(null); }}
                    required
                    data-testid="input-email"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="password">Password *</Label>
                  <Input
                    id="password"
                    type="password"
                    placeholder="Min. 6 characters"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    data-testid="input-password"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="confirm-password">Confirm Password *</Label>
                  <Input
                    id="confirm-password"
                    type="password"
                    placeholder="••••••••"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    required
                    data-testid="input-confirm-password"
                  />
                </div>
                <Button type="submit" className="w-full" disabled={loading} data-testid="button-signup">
                  {loading ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
                  Create Account
                </Button>
              </form>
            )}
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
