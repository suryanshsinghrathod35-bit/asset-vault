import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { supabase } from "@/lib/supabase";
import {
  validatePassword,
  validateConfirmPassword,
} from "@/lib/validation";
import { FieldError, PasswordStrengthBar } from "@/components/ui/field-error";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { Loader2, TrendingUp, KeyRound, Eye, EyeOff } from "lucide-react";

type PageState = "loading" | "form" | "no-session";

function PasswordInput({
  id,
  placeholder,
  value,
  onChange,
  hasError,
  autoComplete,
  autoFocus,
  "data-testid": testId,
}: {
  id: string;
  placeholder: string;
  value: string;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  hasError?: boolean;
  autoComplete?: string;
  autoFocus?: boolean;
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
        autoFocus={autoFocus}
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

export default function ResetPasswordPage() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();

  const [pageState, setPageState] = useState<PageState>("loading");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const touch = (field: string) => setTouched((t) => ({ ...t, [field]: true }));

  const passwordError = touched.password ? validatePassword(password) : null;
  const confirmError = touched.confirm
    ? validateConfirmPassword(password, confirmPassword)
    : null;

  useEffect(() => {
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY" && session) {
        setPageState("form");
      } else if (event === "INITIAL_SESSION" && !session) {
        setPageState("no-session");
      }
    });

    supabase.auth.getSession().then(({ data: { session } }) => {
      if (!session) {
        const timer = setTimeout(() => {
          setPageState((prev) => (prev === "loading" ? "no-session" : prev));
        }, 2000);
        return () => clearTimeout(timer);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (pageState === "no-session") setLocation("/login");
  }, [pageState, setLocation]);

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setTouched({ password: true, confirm: true });

    const pErr = validatePassword(password);
    const cErr = validateConfirmPassword(password, confirmPassword);
    if (pErr || cErr) return;

    setSubmitting(true);
    const { error } = await supabase.auth.updateUser({ password });
    setSubmitting(false);

    if (error) {
      toast({ title: "Reset failed", description: error.message, variant: "destructive" });
    } else {
      toast({
        title: "Password updated",
        description: "Your password has been changed successfully.",
      });
      await supabase.auth.signOut();
      setLocation("/login");
    }
  };

  if (pageState === "loading" || pageState === "no-session") {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-4">
      <div className="w-full max-w-sm space-y-6">
        <div className="flex flex-col items-center gap-2">
          <div className="flex items-center justify-center w-12 h-12 rounded-xl bg-primary text-primary-foreground">
            <TrendingUp className="w-6 h-6" />
          </div>
          <h1 className="text-2xl font-bold text-foreground">AssetVault</h1>
          <p className="text-sm text-muted-foreground text-center">Set your new password</p>
        </div>

        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center gap-2 mb-1">
              <KeyRound className="w-4 h-4 text-primary" />
              <CardTitle className="text-lg">Create new password</CardTitle>
            </div>
            <CardDescription>
              Must be at least 8 characters and include a letter and a number.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleReset} className="space-y-4" noValidate>
              <div className="space-y-1.5">
                <Label htmlFor="new-password">New Password *</Label>
                <PasswordInput
                  id="new-password"
                  placeholder="Min. 8 characters"
                  value={password}
                  onChange={(e) => { setPassword(e.target.value); touch("password"); }}
                  hasError={!!passwordError}
                  autoComplete="new-password"
                  autoFocus
                  data-testid="input-new-password"
                />
                {touched.password && <PasswordStrengthBar password={password} />}
                <FieldError error={passwordError} />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="confirm-new-password">Confirm New Password *</Label>
                <PasswordInput
                  id="confirm-new-password"
                  placeholder="Re-enter your new password"
                  value={confirmPassword}
                  onChange={(e) => { setConfirmPassword(e.target.value); touch("confirm"); }}
                  hasError={!!confirmError}
                  autoComplete="new-password"
                  data-testid="input-confirm-new-password"
                />
                <FieldError error={confirmError} />
              </div>

              <Button
                type="submit"
                className="w-full min-h-[44px]"
                disabled={submitting}
                data-testid="button-update-password"
              >
                {submitting && <Loader2 className="w-4 h-4 animate-spin mr-2" />}
                Update Password
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
