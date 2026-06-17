import { createClient } from "@supabase/supabase-js";
import type { Editor } from "tldraw";
import { getSnapshot, loadSnapshot } from "tldraw";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

// Null when Supabase isn't configured — the app still runs, just without saving.
export const supabase = url && key ? createClient(url, key) : null;

const BOARD_ID = "demo-board"; // swap for per-user/per-board ids later

export async function saveBoard(editor: Editor) {
  if (!supabase) {
    alert("Supabase not configured — set the env vars to enable saving.");
    return;
  }
  const snapshot = getSnapshot(editor.store);
  const { error } = await supabase
    .from("boards")
    .upsert({ id: BOARD_ID, snapshot });
  if (error) console.error(error);
}

export async function loadBoard(editor: Editor) {
  if (!supabase) return;
  const { data, error } = await supabase
    .from("boards")
    .select("snapshot")
    .eq("id", BOARD_ID)
    .single();
  if (error || !data?.snapshot) return;
  loadSnapshot(editor.store, data.snapshot);
}
