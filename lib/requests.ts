import type { RequestStatus } from "@/lib/format";

/** Columns needed by request lists (client list and team inbox). */
export const REQUEST_ROW_COLUMNS =
  "id, project_id, title, ai_summary, original_text, status, created_at, updated_at";

export type RequestRow = {
  id: string;
  project_id: string;
  title: string | null;
  ai_summary: string | null;
  original_text: string | null;
  status: RequestStatus;
  created_at: string;
  updated_at: string;
};

export function requestDisplayTitle(r: {
  title: string | null;
  ai_summary: string | null;
  original_text: string | null;
}): string {
  return r.title || r.ai_summary || r.original_text || "Voice note request";
}
