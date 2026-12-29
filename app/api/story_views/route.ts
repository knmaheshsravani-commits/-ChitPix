import { NextResponse } from "next/server"
import { supabaseAdmin } from "../../../lib/supabaseAdmin"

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
      .select("viewer_username, created_at, visits")
      .eq("story_id", storyId)
      .order("visits", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(200)

    if (error) throw error

    const names = Array.from(
      new Set((data || []).map((row: any) => String(row.viewer_username)))
    )

    const avatarMap: Record<string, string> = {}
    if (names.length > 0) {
      const { data: profiles } = await supabaseAdmin
        .from("profiles")
        .select("username, avatar_url")
        .in("username", names)

      ;(profiles || []).forEach((p: any) => {
        avatarMap[String(p.username).toLowerCase()] = p.avatar_url || ""
      })
    }

    const count = await countViews(storyId)

    return NextResponse.json(
      {
        success: true,
        count,
        viewers: (data || []).map((row: any) => {
          const name = String(row.viewer_username)
          return {
            username: name,
            viewed_at: row.created_at,
            visits: Number(row.visits || 1),
            avatar_url: avatarMap[name.toLowerCase()] || "",
          }
        }),
      },
      { headers: { "Cache-Control": "no-store" } }
    )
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

    if (storyOwner && username === storyOwner) {
      const count = await countViews(storyId)
      return NextResponse.json({ success: true, count, alreadyViewed: true })
    }

    const { data: existing, error: findError } = await supabaseAdmin
      .from("story_views")
      .select("id, visits")
      .eq("story_id", storyId)
      .eq("viewer_username", username)
      .maybeSingle()

    if (findError) throw findError

    if (existing) {
      const { error: updateError } = await supabaseAdmin
        .from("story_views")
        .update({ visits: Number(existing.visits || 1) + 1 })
        .eq("id", existing.id)

      if (updateError) throw updateError
    } else {
      const { error } = await supabaseAdmin.from("story_views").insert({
        story_id: storyId,
        viewer_username: username,
        story_owner: storyOwner || null,
        visits: 1,
      })

      if (error && error.code !== "23505") throw error
    }

    const count = await countViews(storyId)

    return NextResponse.json({
      success: true,
      count,
      alreadyViewed: !!existing,
    })
  } catch (error: any) {
    console.error("Story views POST error:", error)
    return NextResponse.json(
      { error: "Could not save story view" },
      { status: 500 }
    )
  }
}
