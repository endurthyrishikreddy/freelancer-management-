import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import type { Enums, Tables } from "@/lib/supabase/types";

export type UserRole = Enums<"user_role">;
export type Profile = Tables<"profiles">;
export type SessionUser = { id: string; email: string | null };

/**
 * Who is signed in, plus their profile.
 *
 * - getClaims() verifies the JWT signature locally against the project's cached
 *   public key (ES256), instead of a network round trip to Supabase Auth on every call.
 *   The proxy refreshes the session before this runs. Data access is still enforced by RLS.
 * - cache() dedupes this per request, so the layout and the page share one lookup.
 */
export const getSessionUser = cache(async () => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;

  if (!claims?.sub) {
    return { supabase, user: null };
  }

  const user: SessionUser = {
    id: claims.sub,
    email: typeof claims.email === "string" ? claims.email : null,
  };
  return { supabase, user };
});

/** Same as getSessionUser, plus the profile row (role, name). Pages that only need
 *  the user id should call getSessionUser so they don't wait on the profile query. */
export const getCurrentUserAndProfile = cache(async () => {
  const { supabase, user } = await getSessionUser();

  if (!user) {
    return { supabase, user: null, profile: null };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .maybeSingle();

  return { supabase, user, profile };
});

export async function getHomePathForUser(
  userId: string,
  role: UserRole | null | undefined,
): Promise<string> {
  if (role === "team") {
    return "/dashboard";
  }

  const supabase = await createClient();
  const { data: project } = await supabase
    .from("projects")
    .select("id")
    .eq("client_id", userId)
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();

  if (project) {
    return `/project/${project.id}`;
  }

  return "/project";
}
