import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { hasDevAuthBypass, login } from "@/lib/auth";
import { friendlyErrorMessage } from "@/lib/supabase-compat";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { Lock } from "lucide-react";

export const Route = createFileRoute("/login")({ component: LoginPage });

function LoginPage() {
  const nav = useNavigate();
  const [username, setUsername] = useState("");
  const [pw, setPw] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    // LOCAL DEV ONLY: skip the login screen for Codex/browser testing when explicitly enabled.
    if (hasDevAuthBypass()) nav({ to: "/" });
  }, [nav]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await login(username, pw);
      toast.success("Welcome back");
      nav({ to: "/" });
    } catch (error) {
      toast.error(friendlyErrorMessage(error, "Invalid credentials"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen grid md:grid-cols-2 bg-background">
      <div className="hidden md:flex flex-col justify-between p-12 bg-sidebar text-sidebar-foreground">
        <div>
          <img src="/nausikhiye-logo-light.png" alt="Nausikhiye" className="h-12 w-auto" />
          <div className="text-xs tracking-widest uppercase text-sidebar-foreground/60 mt-2">
            Personal business dashboard
          </div>
        </div>
        <blockquote className="font-display text-2xl leading-snug text-sidebar-foreground/90">
          "Knot by knot, number by number - your craft, organized."
        </blockquote>
        <div className="text-xs text-sidebar-foreground/50">(c) Nausikhiye</div>
      </div>

      <div className="flex items-center justify-center p-6">
        <form onSubmit={submit} className="w-full max-w-sm space-y-6">
          <div className="space-y-2">
            <div className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-accent/10 text-accent">
              <Lock className="h-5 w-5" />
            </div>
            <h1 className="font-display text-3xl">Sign in</h1>
            <p className="text-sm text-muted-foreground">
              Enter your credentials to access the dashboard.
            </p>
          </div>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="username">Username</Label>
              <Input
                id="username"
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                autoComplete="username"
                autoFocus
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="pw">Password</Label>
              <Input
                id="pw"
                type="password"
                value={pw}
                onChange={(e) => setPw(e.target.value)}
                autoComplete="current-password"
                required
              />
            </div>
          </div>
          <Button
            type="submit"
            disabled={saving}
            className="w-full bg-primary text-primary-foreground hover:opacity-90"
          >
            {saving ? "Signing in..." : "Sign in"}
          </Button>
        </form>
      </div>
    </div>
  );
}
