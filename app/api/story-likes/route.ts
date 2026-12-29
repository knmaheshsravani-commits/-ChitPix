import { NextResponse } from "next/server"
import { supabaseAdmin } from "../../../../lib/supabaseAdmin"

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
    } else {
      const { error } = await supabaseAdmin
        .from("story_likes")
        .insert({ story_id: storyId, username })

      // 23505 = already liked (unique constraint), treat as success
      if (error && error.code !== "23505") throw error
      action = "liked"

      if (storyOwner && storyOwner !== username) {
        try {
          await fetch(new URL("/api/notifications", req.url), {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              toUser: storyOwner,
              fromUser: username,
              type: "story_like",
              message: `${username} liked your story`,
              storyId,
            }),
          })
        } catch (notifyError) {
          console.error("Story like notification failed:", notifyError)
        }
      }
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
