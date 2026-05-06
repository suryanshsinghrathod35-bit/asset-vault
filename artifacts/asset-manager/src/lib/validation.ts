// ── Validators ────────────────────────────────────────────────────────────────
// Each returns null (valid) or an error string.

export function validateEmail(value: string): string | null {
  const v = value.trim();
  if (!v) return "Email is required";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v))
    return "Please enter a valid email address";
  return null;
}

export function validateFullName(value: string): string | null {
  const v = value.trim();
  if (!v) return null; // name is optional on some forms
  if (v.length < 2) return "Name must be at least 2 characters";
  if (v.length > 50) return "Name must be 50 characters or less";
  if (!/^[a-zA-Z\s]+$/.test(v)) return "Name can only contain letters and spaces";
  return null;
}

export function validateRequiredFullName(value: string): string | null {
  const v = value.trim();
  if (!v) return "Full name is required";
  return validateFullName(v);
}

export function validatePhone(value: string): string | null {
  if (!value.trim()) return null; // phone is optional
  const digits = value.replace(/\D/g, "");
  if (digits.length !== 10) return "Please enter a valid 10 digit phone number";
  return null;
}

export type PasswordStrength = "weak" | "medium" | "strong";

export function getPasswordStrength(password: string): PasswordStrength {
  if (password.length < 8) return "weak";
  const hasLetter = /[a-zA-Z]/.test(password);
  const hasNumber = /[0-9]/.test(password);
  if (!hasLetter || !hasNumber) return "weak";
  const hasSpecial = /[^a-zA-Z0-9]/.test(password);
  return hasSpecial ? "strong" : "medium";
}

export function validatePassword(value: string): string | null {
  if (!value) return "Password is required";
  if (value.length < 8) return "Password must be at least 8 characters";
  if (!/[a-zA-Z]/.test(value)) return "Password must contain at least one letter";
  if (!/[0-9]/.test(value)) return "Password must contain at least one number";
  return null;
}

export function validateConfirmPassword(
  password: string,
  confirm: string
): string | null {
  if (!confirm) return "Please confirm your password";
  if (password !== confirm) return "Passwords don't match";
  return null;
}

export function validateAssetName(value: string): string | null {
  const v = value.trim();
  if (!v) return "Asset name is required";
  if (!/^[a-zA-Z0-9\s]+$/.test(v))
    return "Asset name can only contain letters, numbers and spaces";
  return null;
}

export function validatePurchasePrice(
  value: number | string | undefined
): string | null {
  if (value === undefined || value === "") return null; // optional
  const n = typeof value === "string" ? parseFloat(value) : value;
  if (isNaN(n)) return "Please enter a valid price";
  if (n < 0) return "Price cannot be negative";
  return null;
}

export function validatePurchaseDate(value: string): string | null {
  if (!value) return null; // optional
  const d = new Date(value);
  if (isNaN(d.getTime())) return "Please enter a valid date";
  const today = new Date();
  today.setHours(23, 59, 59, 999);
  if (d > today) return "Purchase date cannot be in the future";
  return null;
}

export function validateLocation(value: string): string | null {
  if (!value.trim()) return null; // optional
  if (!/^[a-zA-Z0-9\s,]+$/.test(value.trim()))
    return "Location can only contain letters, numbers, spaces and commas";
  return null;
}

// ── Formatters ────────────────────────────────────────────────────────────────

/** Capitalise first letter of each word, preserve rest. */
export function toTitleCase(value: string): string {
  return value.replace(/\b([a-zA-Z])/g, (c) => c.toUpperCase());
}

/** Format raw digits as XXXXX-XXXXX (Indian mobile). */
export function formatPhone(raw: string): string {
  const digits = raw.replace(/\D/g, "").slice(0, 10);
  if (digits.length <= 5) return digits;
  return `${digits.slice(0, 5)}-${digits.slice(5)}`;
}

/** Strip the dash added by formatPhone to get raw digits only. */
export function phoneDigits(formatted: string): string {
  return formatted.replace(/\D/g, "");
}
