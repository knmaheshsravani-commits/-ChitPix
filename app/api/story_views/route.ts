import { NextResponse } from "next/server"
import import { supabaseAdmin } from "../../../lib/supabaseAdmin"

export const dynamic = "force-dynamic"

function cleanName(value: unknown) {
  return String(value || "").trim().replace(/^@/, "").toLowerCase()
}

async function countViews(storyId: string) {
  const { count } = await supabaseAdmin
    .from("story_views")
    .select("id", { count: "exact", head: true })
    .eq("story_id", storyId)
  return count || 0
}

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url)
    const storyId = String(searchParams.get("storyId") || "").trim()

    if (!storyId) {
      return NextResponse.json({ error: "storyId required" }, { status: 400 })
    }

    const { data, error } = await supabaseAdmin
      .from("story_views")
      .select("viewer_username, created_at")
      .eq("story_id", storyId)
      .order("created_at", { ascending: false })
      .limit(200)

    if (error) throw error

    const count = await countViews(storyId)

    return NextResponse.json({
      success: true,
      count,
      viewers: (data || []).map((row: any) => ({
        username: row.viewer_username,
        viewed_at: row.created_at,
      })),
    })
  } catch (error: any) {
    console.error("Story views GET error:", error)
    return NextResponse.json(
      { error: "Could not load story views" },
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

    // Owner ki own view count avvadu
    if (storyOwner && username === storyOwner) {
      const count = await countViews(storyId)
      return NextResponse.json({ success: true, count, alreadyViewed: true })
    }

    const { data: existing, error: findError } = await supabaseAdmin
      .from("story_views")
      .select("id")
      .eq("story_id", storyId)
      .eq("viewer_username", username)
      .maybeSingle()

    if (findError) throw findError

    let alreadyViewed = !!existing

    if (!existing) {
      const { error } = await supabaseAdmin.from("story_views").insert({
        story_id: storyId,
        viewer_username: username,
        story_owner: storyOwner || null,
      })

      // 23505 = already viewed (race), treat as success
      if (error && error.code !== "23505") throw error
    }

    const count = await countViews(storyId)

    return NextResponse.json({ success: true, count, alreadyViewed })
  } catch (error: any) {
    console.error("Story views POST error:", error)
    return NextResponse.json(
      { error: "Could not save story view" },
      { status: 500 }
    )
  }
}
