import { createClient } from "@/lib/supabase/server";
import type { Enums, Tables } from "@/lib/supabase/types";

export type UserRole = Enums<"user_role">;
export type Profile = Tables<"profiles">;

export async function getCurrentUserAndProfile() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { supabase, user: null, profile: null };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .maybeSingle();

  return { supabase, user, profile };
}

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

