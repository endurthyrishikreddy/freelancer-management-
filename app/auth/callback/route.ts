import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getHomePathForUser } from "@/lib/auth";

const callbackQuerySchema = z.object({
  code: z.string().min(1).optional(),
  token_hash: z.string().min(1).optional(),
  type: z
    .enum(["email", "magiclink", "signup", "recovery", "invite", "email_change"])
    .optional(),
});

export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const parsed = callbackQuerySchema.safeParse({
    code: searchParams.get("code") ?? undefined,
    token_hash: searchParams.get("token_hash") ?? undefined,
    type: searchParams.get("type") ?? undefined,
  });

  if (!parsed.success) {
    return NextResponse.redirect(`${origin}/login?error=invalid_link`);
  }

  const supabase = await createClient();
  const { code, token_hash, type } = parsed.data;

  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) {
      return NextResponse.redirect(`${origin}/login?error=auth_failed`);
    }
  } else if (token_hash && type) {
    const { error } = await supabase.auth.verifyOtp({
      token_hash,
      type,
    });
    if (error) {
      return NextResponse.redirect(`${origin}/login?error=auth_failed`);
    }
  } else {
    return NextResponse.redirect(`${origin}/login?error=missing_token`);
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.redirect(`${origin}/login?error=auth_failed`);
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();

  const destination = await getHomePathForUser(user.id, profile?.role);
  return NextResponse.redirect(`${origin}${destination}`);
}

