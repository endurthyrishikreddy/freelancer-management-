import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/types";

const BUCKET = "voice-notes";
const SIGNED_URL_SECONDS = 60 * 60;

/**
 * Creates short-lived signed URLs for private files. Uses the user's own client, so
 * storage RLS decides access. Signed URLs are never stored or logged.
 */
export async function signedUrlsFor(
  supabase: SupabaseClient<Database>,
  voicePath: string | null,
  imagePaths: string[],
): Promise<{ voiceUrl: string | null; imageUrls: string[] }> {
  const [voice, images] = await Promise.all([
    voicePath
      ? supabase.storage.from(BUCKET).createSignedUrl(voicePath, SIGNED_URL_SECONDS)
      : Promise.resolve(null),
    imagePaths.length > 0
      ? supabase.storage.from(BUCKET).createSignedUrls(imagePaths, SIGNED_URL_SECONDS)
      : Promise.resolve(null),
  ]);

  return {
    voiceUrl: voice?.data?.signedUrl ?? null,
    imageUrls: (images?.data ?? [])
      .map((i) => i.signedUrl)
      .filter((u): u is string => Boolean(u)),
  };
}
