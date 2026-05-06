import { AlertCircle } from "lucide-react";
import { getPasswordStrength } from "@/lib/validation";
import { cn } from "@/lib/utils";

/** Inline error message shown below a form field. */
export function FieldError({ error }: { error?: string | null }) {
  if (!error) return null;
  return (
    <p className="flex items-center gap-1 text-xs text-destructive mt-1">
      <AlertCircle className="w-3 h-3 shrink-0" />
      {error}
    </p>
  );
}

/** Three-bar password strength indicator shown below password input. */
export function PasswordStrengthBar({ password }: { password: string }) {
  if (!password) return null;
  const strength = getPasswordStrength(password);
  const bars = strength === "weak" ? 1 : strength === "medium" ? 2 : 3;
  const barColor =
    strength === "weak"
      ? "bg-red-400"
      : strength === "medium"
      ? "bg-yellow-400"
      : "bg-green-500";
  const label =
    strength === "weak" ? "Weak" : strength === "medium" ? "Medium" : "Strong";
  const labelColor =
    strength === "weak"
      ? "text-red-500"
      : strength === "medium"
      ? "text-yellow-600"
      : "text-green-600";

  return (
    <div className="space-y-1 mt-1.5">
      <div className="flex gap-1">
        {[1, 2, 3].map((i) => (
          <div
            key={i}
            className={cn(
              "h-1 flex-1 rounded-full transition-colors",
              i <= bars ? barColor : "bg-muted"
            )}
          />
        ))}
      </div>
      <p className={cn("text-xs font-medium", labelColor)}>{label} password</p>
    </div>
  );
}
