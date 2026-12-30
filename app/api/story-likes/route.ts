import { NextResponse } from "next/server"
import { supabaseAdmin } from "../../../lib/supabaseAdmin"

export const dynamic = "force-dynamic"

function cleanName(value: unknown) {
  return String(value || "").trim().replace(/^@/, "").toLowerCase()
}

async function countLikes(storyId: string) {
  const { count } = await supabaseAdmin
    .from("story_likes")
    .select("id", { count: "exact", head: true })
    .eq("story_id", storyId)
  return count || 0
}

function escapeLike(value: string) {
  return value.replace(/[\\%_]/g, "\\$&")
}

async function resolveProfileId(username: string): Promise<string | null> {
  if (!username) return null
  const { data } = await supabaseAdmin
    .from("profiles")
    .select("id")
    .ilike("username", escapeLike(username))
    .maybeSingle()
  return data?.id || null
}

async function resolveStoryParticipants(
  storyId: string,
  actorUsername: string,
  storyOwnerUsername: string
): Promise<{ actorId: string; recipientId: string } | null> {
  const actorId = await resolveProfileId(actorUsername)
  if (!actorId) return null

  let recipientId = await resolveProfileId(storyOwnerUsername)
  if (!recipientId) {
    const { data: storyRow } = await supabaseAdmin
      .from("stories")
      .select("user_id")
      .eq("id", storyId)
      .maybeSingle()
    recipientId = storyRow?.user_id || null
  }

  if (!recipientId || recipientId === actorId) return null
  return { actorId, recipientId }
}

async function saveStoryLikeNotification(
  storyId: string,
  actorUsername: string,
  storyOwnerUsername: string
) {
  const ids = await resolveStoryParticipants(storyId, actorUsername, storyOwnerUsername)
  if (!ids) return

  const { error: notifyError } = await supabaseAdmin
    .from("notifications")
    .upsert(
      {
        recipient_id: ids.recipientId,
        actor_id: ids.actorId,
        type: "story_like",
        content_id: storyId,
        message: "liked your story",
        is_read: false,
        created_at: new Date().toISOString(),
      },
      {
        onConflict: "recipient_id,actor_id,type,content_id",
      }
    )

  if (notifyError) {
    console.error("Story like notification failed:", notifyError)
  }
}

async function deleteStoryLikeNotification(
  storyId: string,
  actorUsername: string,
  storyOwnerUsername: string
) {
  const ids = await resolveStoryParticipants(storyId, actorUsername, storyOwnerUsername)
  if (!ids) return

  const { error: notifyError } = await supabaseAdmin
    .from("notifications")
    .delete()
    .eq("recipient_id", ids.recipientId)
    .eq("actor_id", ids.actorId)
    .eq("type", "story_like")
    .eq("content_id", storyId)

  if (notifyError) {
    console.error("Story like notification delete failed:", notifyError)
  }
}

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url)
    const storyId = String(searchParams.get("storyId") || "").trim()
    const username = cleanName(searchParams.get("username"))

    if (!storyId) {
      return NextResponse.json({ error: "storyId required" }, { status: 400 })
    }

    let liked = false
    if (username) {
      const { data, error } = await supabaseAdmin
        .from("story_likes")
        .select("id")
        .eq("story_id", storyId)
        .eq("username", username)
        .maybeSingle()

      if (error) throw error
      liked = !!data
    }

    const count = await countLikes(storyId)

    return NextResponse.json(
      { success: true, liked, count },
      { headers: { "Cache-Control": "no-store" } }
    )
  } catch (error: any) {
    console.error("Story likes GET error:", error)
    return NextResponse.json(
      { error: "Could not load story likes" },
      { status: 500 }
    )
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json()
    const storyId = String(body.storyId || "").trim()
    const username = cleanName(body.username)
    const storyOwner = cleanName(body.storyOwner)

    if (!storyId || !username) {
      return NextResponse.json(
        { error: "storyId and username required" },
        { status: 400 }
      )
    }

    const { data: existing, error: findError } = await supabaseAdmin
      .from("story_likes")
      .select("id")
      .eq("story_id", storyId)
      .eq("username", username)
      .maybeSingle()

    if (findError) throw findError

    let action: "liked" | "unliked"

    if (existing) {
      const { error } = await supabaseAdmin
        .from("story_likes")
        .delete()
        .eq("id", existing.id)

      if (error) throw error
      action = "unliked"

      await deleteStoryLikeNotification(storyId, username, storyOwner)
    } else {
      const { error } = await supabaseAdmin
        .from("story_likes")
        .insert({ story_id: storyId, username })

      // 23505 = already liked (unique constraint), treat as success
      if (error && error.code !== "23505") throw error
      action = "liked"

      await saveStoryLikeNotification(storyId, username, storyOwner)
    }

    const count = await countLikes(storyId)

    return NextResponse.json({ success: true, action, count })
  } catch (error: any) {
    console.error("Story likes POST error:", error)
    return NextResponse.json(
      { error: "Could not save story like" },
      { status: 500 }
    )
  }
}
