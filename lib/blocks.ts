import { supabase } from "./supabase"

// Block chesina users + mantu block chesina users (both directions) ids
export async function getBlockedUserIds(userId: string): Promise<Set<string>> {
  const ids = new Set<string>()
  if (!userId) return ids

  const { data: mine } = await supabase
    .from("user_blocks")
    .select("target_id")
    .eq("user_id", userId)

  const { data: theirs } = await supabase
    .from("user_blocks")
    .select("user_id")
    .eq("target_id", userId)

  ;(mine || []).forEach((r: any) => ids.add(String(r.target_id)))
  ;(theirs || []).forEach((r: any) => ids.add(String(r.user_id)))

  return ids
}
