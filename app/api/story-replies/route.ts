import { NextResponse } from "next/server"
import { supabaseAdmin } from "../../../lib/supabaseAdmin"

export const dynamic = "force-dynamic"

function cleanName(value: unknown) {
  return String(value || "").trim().replace(/^@/, "").toLowerCase()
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

    if (storyOwner && storyOwner !== username) {
      const { data: ownerProfile } = await supabaseAdmin
        .from("profiles")
        .select("id")
        .eq("username", storyOwner)
        .maybeSingle()

      const { data: actorProfile } = await supabaseAdmin
        .from("profiles")
        .select("id")
        .eq("username", username)
        .maybeSingle()

      if (ownerProfile?.id && actorProfile?.id) {
        const { error: notifyError } = await supabaseAdmin
          .from("notifications")
          .insert({
            recipient_id: ownerProfile.id,
            actor_id: actorProfile.id,
            type: "story_reply",
            content_id: storyId,
          })

        if (notifyError) {
          console.error("Story reply notification failed:", notifyError)
        }
      }
    }

    return NextResponse.json({ success: true, reply })
  } catch (error: any) {
    console.error("Story replies POST error:", error)
    return NextResponse.json(
      { error: "Could not save reply" },
      { status: 500 }
    )
  }
}
