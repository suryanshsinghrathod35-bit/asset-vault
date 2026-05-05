import { useState, useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/lib/supabase";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Separator } from "@/components/ui/separator";
import {
  CheckCircle2,
  Loader2,
  LogOut,
  Trash2,
  ShieldAlert,
  Eye,
  EyeOff,
} from "lucide-react";

// ── Helpers ──────────────────────────────────────────────────────────────────

function getFullName(user: { user_metadata?: Record<string, unknown> } | null): string {
  if (!user) return "";
  const meta = user.user_metadata as Record<string, unknown> | undefined;
  return meta?.full_name ? String(meta.full_name).trim() : "";
}

function getInitials(name: string, email: string): string {
  if (name.trim()) {
    const parts = name.trim().split(" ").filter(Boolean);
    if (parts.length >= 2) return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
    return parts[0].slice(0, 2).toUpperCase();
  }
  return email.slice(0, 2).toUpperCase();
}

// Palette — pick a consistent colour from the user's initials
const AVATAR_COLOURS = [
  "bg-violet-600",
  "bg-blue-600",
  "bg-emerald-600",
  "bg-rose-600",
  "bg-amber-600",
  "bg-cyan-600",
  "bg-pink-600",
  "bg-indigo-600",
];
function avatarColour(str: string) {
  let hash = 0;
  for (const ch of str) hash = (hash * 31 + ch.charCodeAt(0)) % AVATAR_COLOURS.length;
  return AVATAR_COLOURS[hash];
}

// ── PasswordInput ─────────────────────────────────────────────────────────────

function PasswordInput(props: React.InputHTMLAttributes<HTMLInputElement>) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <Input {...props} type={show ? "text" : "password"} className={`pr-10 h-11 ${props.className ?? ""}`} />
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

// ── SavedBanner ───────────────────────────────────────────────────────────────

function SavedBanner({ show }: { show: boolean }) {
  if (!show) return null;
  return (
    <div className="flex items-center gap-2 text-sm text-emerald-700 bg-emerald-50 dark:bg-emerald-950/30 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800 rounded-lg px-3 py-2">
      <CheckCircle2 className="w-4 h-4 shrink-0" />
      Changes saved successfully
    </div>
  );
}

// ── ProfilePage ───────────────────────────────────────────────────────────────

export default function ProfilePage() {
  const { user, signOut } = useAuth();
  const { toast } = useToast();

  // ─ Profile info ────────────────────────────────────────────────────────────
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileSaved, setProfileSaved] = useState(false);
  const [profileFetching, setProfileFetching] = useState(true);

  // ─ Password ────────────────────────────────────────────────────────────────
  const [currentPw, setCurrentPw] = useState("");
  const [newPw, setNewPw] = useState("");
  const [confirmPw, setConfirmPw] = useState("");
  const [pwLoading, setPwLoading] = useState(false);
  const [pwSaved, setPwSaved] = useState(false);

  // ─ Delete account ──────────────────────────────────────────────────────────
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const email = user?.email ?? "";
  const displayName = getFullName(user);
  const initials = getInitials(displayName || email, email);
  const avatarBg = avatarColour(email);

  // Load profile on mount
  useEffect(() => {
    if (!user) return;
    setFullName(getFullName(user));
    setProfileFetching(true);
    supabase
      .from("profiles")
      .select("phone_number")
      .eq("id", user.id)
      .maybeSingle()
      .then(({ data }) => {
        if (data?.phone_number) setPhone(data.phone_number as string);
        setProfileFetching(false);
      });
  }, [user]);

  // ─ Save profile ────────────────────────────────────────────────────────────
  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setProfileLoading(true);
    setProfileSaved(false);

    // Update full_name in Supabase auth user_metadata
    const { error: metaError } = await supabase.auth.updateUser({
      data: { full_name: fullName.trim() },
    });

    // Upsert phone_number in profiles table
    const { error: profileError } = await supabase.from("profiles").upsert(
      { id: user.id, phone_number: phone.trim() || null, updated_at: new Date().toISOString() },
      { onConflict: "id" }
    );

    setProfileLoading(false);

    if (metaError || profileError) {
      toast({
        title: "Failed to save profile",
        description: (metaError ?? profileError)!.message,
        variant: "destructive",
      });
    } else {
      setProfileSaved(true);
      setTimeout(() => setProfileSaved(false), 4000);
    }
  };

  // ─ Change password ─────────────────────────────────────────────────────────
  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    if (newPw !== confirmPw) {
      toast({ title: "Passwords don't match", variant: "destructive" });
      return;
    }
    if (newPw.length < 6) {
      toast({ title: "Password must be at least 6 characters", variant: "destructive" });
      return;
    }

    setPwLoading(true);
    setPwSaved(false);

    // Verify current password by re-authenticating
    const { error: authError } = await supabase.auth.signInWithPassword({
      email,
      password: currentPw,
    });

    if (authError) {
      setPwLoading(false);
      toast({ title: "Current password is incorrect", variant: "destructive" });
      return;
    }

    // Set new password
    const { error: updateError } = await supabase.auth.updateUser({ password: newPw });
    setPwLoading(false);

    if (updateError) {
      toast({ title: "Failed to update password", description: updateError.message, variant: "destructive" });
    } else {
      setPwSaved(true);
      setCurrentPw("");
      setNewPw("");
      setConfirmPw("");
      setTimeout(() => setPwSaved(false), 4000);
    }
  };

  // ─ Delete account ──────────────────────────────────────────────────────────
  const handleDeleteAccount = async () => {
    if (!user) return;
    setDeleteLoading(true);

    // Delete all assets first (covered by cascade, but explicit for clarity)
    await supabase.from("assets").delete().eq("user_id", user.id);

    // Call the RPC that deletes the auth user (security definer function)
    const { error } = await supabase.rpc("delete_own_account");

    if (error) {
      setDeleteLoading(false);
      toast({
        title: "Couldn't delete account",
        description: error.message,
        variant: "destructive",
      });
      return;
    }

    await signOut();
  };

  return (
    <div className="p-4 md:p-6 max-w-2xl mx-auto space-y-5 md:space-y-6">
      {/* Page title */}
      <div>
        <h1 className="text-xl md:text-2xl font-bold text-foreground">Profile</h1>
        <p className="text-sm text-muted-foreground mt-0.5">Manage your account settings</p>
      </div>

      {/* ── Avatar ── */}
      <div className="flex flex-col items-center py-6">
        <div
          className={`w-20 h-20 rounded-full flex items-center justify-center text-white text-2xl font-bold select-none ${avatarBg}`}
          aria-label={`Avatar for ${displayName || email}`}
        >
          {initials}
        </div>
        <p className="mt-3 text-base font-semibold text-foreground">
          {displayName || email.split("@")[0]}
        </p>
        <p className="text-sm text-muted-foreground">{email}</p>
      </div>

      {/* ── 1. Profile Information ── */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Profile Information</CardTitle>
          <CardDescription>Update your display name and contact details</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSaveProfile} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="full-name">Full Name</Label>
              <Input
                id="full-name"
                placeholder="Ravi Kumar"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="h-11"
                disabled={profileFetching}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="email">Email Address</Label>
              <Input
                id="email"
                value={email}
                readOnly
                disabled
                className="h-11 bg-muted/50 text-muted-foreground cursor-not-allowed"
              />
              <p className="text-xs text-muted-foreground">Email cannot be changed</p>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="phone">Phone Number <span className="text-muted-foreground">(optional)</span></Label>
              <Input
                id="phone"
                type="tel"
                placeholder="+91 98765 43210"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="h-11"
                disabled={profileFetching}
              />
            </div>

            <SavedBanner show={profileSaved} />

            <Button type="submit" disabled={profileLoading || profileFetching} className="min-h-[44px]">
              {profileLoading ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
              Save Changes
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* ── 2. Security ── */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Security</CardTitle>
          <CardDescription>Change your account password</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleChangePassword} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="current-pw">Current Password</Label>
              <PasswordInput
                id="current-pw"
                placeholder="Enter current password"
                value={currentPw}
                onChange={(e) => setCurrentPw(e.target.value)}
                required
                autoComplete="current-password"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="new-pw">New Password</Label>
              <PasswordInput
                id="new-pw"
                placeholder="Min. 6 characters"
                value={newPw}
                onChange={(e) => setNewPw(e.target.value)}
                required
                autoComplete="new-password"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="confirm-pw">Confirm New Password</Label>
              <PasswordInput
                id="confirm-pw"
                placeholder="Re-enter new password"
                value={confirmPw}
                onChange={(e) => setConfirmPw(e.target.value)}
                required
                autoComplete="new-password"
              />
            </div>

            <SavedBanner show={pwSaved} />

            <Button type="submit" disabled={pwLoading} className="min-h-[44px]">
              {pwLoading ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
              Update Password
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* ── 3. Danger Zone ── */}
      <Card className="border-destructive/30">
        <CardHeader className="pb-3">
          <div className="flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-destructive" />
            <CardTitle className="text-base text-destructive">Danger Zone</CardTitle>
          </div>
          <CardDescription>Irreversible actions — proceed with caution</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <Separator />

          {/* Sign out */}
          <div className="flex items-center justify-between gap-4 py-2">
            <div>
              <p className="text-sm font-medium text-foreground">Sign Out</p>
              <p className="text-xs text-muted-foreground">Sign out of your account on this device</p>
            </div>
            <Button
              variant="outline"
              onClick={signOut}
              className="shrink-0 min-h-[44px]"
              data-testid="button-signout"
            >
              <LogOut className="w-4 h-4 mr-2" />
              Sign Out
            </Button>
          </div>

          <Separator />

          {/* Delete account */}
          <div className="flex items-center justify-between gap-4 py-2">
            <div>
              <p className="text-sm font-medium text-foreground">Delete Account</p>
              <p className="text-xs text-muted-foreground">
                Permanently removes all your assets and data
              </p>
            </div>
            <Button
              variant="destructive"
              onClick={() => setDeleteOpen(true)}
              className="shrink-0 min-h-[44px]"
              data-testid="button-delete-account"
            >
              <Trash2 className="w-4 h-4 mr-2" />
              Delete
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* ── Delete confirmation dialog ── */}
      <AlertDialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Are you sure?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete all your assets and data and cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="min-h-[44px]" disabled={deleteLoading}>
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteAccount}
              disabled={deleteLoading}
              className="bg-destructive hover:bg-destructive/90 text-destructive-foreground min-h-[44px]"
              data-testid="button-confirm-delete-account"
            >
              {deleteLoading ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
              Yes, delete my account
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
