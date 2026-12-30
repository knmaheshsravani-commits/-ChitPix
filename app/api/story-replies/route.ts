import { NextResponse } from "next/server"
import { supabaseAdmin } from "../../../lib/supabaseAdmin"

export const dynamic = "force-dynamic"

function cleanName(value: unknown) {
  return String(value || "").trim().replace(/^@/, "").toLowerCase()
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

async function saveStoryReplyNotification(
  storyId: string,
  actorUsername: string,
  storyOwnerUsername: string
) {
  const actorId = await resolveProfileId(actorUsername)
  if (!actorId) return

  let recipientId = await resolveProfileId(storyOwnerUsername)
  if (!recipientId) {
    const { data: storyRow } = await supabaseAdmin
      .from("stories")
      .select("user_id")
      .eq("id", storyId)
      .maybeSingle()
    recipientId = storyRow?.user_id || null
  }

  if (!recipientId || recipientId === actorId) return

  const { error: notifyError } = await supabaseAdmin
    .from("notifications")
    .upsert(
      {
        recipient_id: recipientId,
        actor_id: actorId,
        type: "story_reply",
        content_id: storyId,
        message: "replied to your story",
        is_read: false,
        created_at: new Date().toISOString(),
      },
      {
        onConflict: "recipient_id,actor_id,type,content_id",
      }
    )

  if (notifyError) {
    console.error("Story reply notification failed:", notifyError)
  }
}

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url)
    const storyId = String(searchParams.get("storyId") || "").trim()

    if (!storyId) {
      return NextResponse.json({ error: "storyId required" }, { status: 400 })
    }

    const { data, error } = await supabaseAdmin
      .from("story_replies")
      .select("id, username, message, created_at")
      .eq("story_id", storyId)
      .order("created_at", { ascending: false })
      .limit(200)

    if (error) throw error

    return NextResponse.json(
      { success: true, replies: data || [] },
      { headers: { "Cache-Control": "no-store" } }
    )
  } catch (error: any) {
    console.error("Story replies GET error:", error)
    return NextResponse.json(
      { error: "Could not load replies" },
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
    const message = String(body.message || "").trim()

    if (!storyId || !username || !message) {
      return NextResponse.json(
        { error: "storyId, username and message required" },
        { status: 400 }
      )
    }

    if (message.length > 1000) {
      return NextResponse.json(
        { error: "Reply is too long (max 1000 characters)" },
        { status: 400 }
      )
    }

    const { data: reply, error } = await supabaseAdmin
      .from("story_replies")
      .insert({
        story_id: storyId,
        username,
        story_owner: storyOwner || null,
        message,
      })
      .select("id, username, message, created_at")
      .single()

    if (error) throw error

    await saveStoryReplyNotification(storyId, username, storyOwner)

    return NextResponse.json({ success: true, reply })
  } catch (error: any) {
    console.error("Story replies POST error:", error)
    return NextResponse.json(
      { error: "Could not save reply" },
      { status: 500 }
    )
  }
}
