import { supabase } from "@/integrations/supabase/client";

const devBypassAuth = import.meta.env.DEV && import.meta.env.VITE_DEV_BYPASS_AUTH === "true";

export function hasDevAuthBypass() {
  return devBypassAuth;
}

export async function login(email: string, password: string) {
  // LOCAL DEV ONLY: allow browser automation to enter the app without changing production auth.
  if (devBypassAuth) return;

  const { error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (error) throw error;
  await ensureUserProfile();
}

export async function logout() {
  // LOCAL DEV ONLY: there is no Supabase session to clear when the dev bypass is active.
  if (devBypassAuth) return;

  const { error } = await supabase.auth.signOut();
  if (error) throw error;
}

export async function isAuthed() {
  // LOCAL DEV ONLY: this does not grant Supabase privileges or change RLS.
  if (devBypassAuth) return true;

  const { data, error } = await supabase.auth.getSession();
  if (error) return false;
  if (!data.session) return false;

  try {
    await ensureUserProfile(data.session.user.id);
    return true;
  } catch (error) {
    console.error("[auth] missing or inaccessible app user profile", error);
    return false;
  }
}

export async function getCurrentUserId() {
  const { data, error } = await supabase.auth.getSession();
  if (error) throw error;
  const userId = data.session?.user.id;
  if (!userId) throw new Error("Sign in again before saving changes.");
  await ensureUserProfile(userId);
  return userId;
}

async function ensureUserProfile(userId?: string) {
  const resolvedUserId = userId ?? (await supabase.auth.getSession()).data.session?.user.id;
  if (!resolvedUserId) throw new Error("Sign in again before saving changes.");

  const { data, error } = await supabase
    .from("users")
    .select("id")
    .eq("id", resolvedUserId)
    .maybeSingle();
  if (error) throw error;
  if (!data) {
    throw new Error(
      "This login is missing an app user profile. Create a public.users row whose id matches the Supabase Auth user id.",
    );
  }
}
