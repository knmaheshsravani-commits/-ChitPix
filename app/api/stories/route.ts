import { NextResponse } from "next/server"
import { createServerClient } from "@supabase/ssr"
import { cookies } from "next/headers"
import { supabaseAdmin } from "../../../lib/supabaseAdmin"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"

const HOURS_24_MS = 24 * 60 * 60 * 1000

async function getSessionClient() {
  const cookieStore = await cookies()

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll()
        },
        setAll() {
          // Read-only: session refresh not needed here
        },
      },
    }
  )
}

async function getAuthenticatedUser() {
  const supabase = await getSessionClient()

  const {
    data: { user },
    error,
  } = await supabase.auth.getUser()

  if (error || !user) return null

  return user
}

// GET: RLS decides visibility (own + following, not expired)
export async function GET() {
  try {
    const supabase = await getSessionClient()

    const { data, error } = await supabase
      .from("stories")
      .select("*")
            .gt("expires_at", new Date().toISOString())
      .order("created_at", { ascending: false })
      .limit(500)

    if (error) {
      console.error("GET STORIES ERROR:", error)
      return NextResponse.json(
        { error: "Stories load failed" },
        { status: 500 }
      )
    }
       const {
      data: { user },
    } = await supabase.auth.getUser()
    const viewerId = user?.id || ""

    const followingIds = new Set<string>()
    if (viewerId) {
      const { data: follows } = await supabaseAdmin
        .from("user_follows")
        .select("following_id")
        .eq("follower_id", viewerId)

      ;(follows || []).forEach((row: any) =>
        followingIds.add(String(row.following_id))
      )
    }

    const visibleStories = (data || []).filter((story: any) => {
      if (story.user_id === viewerId) return true

      const audience = story.audience || "Everyone"

      if (audience === "Everyone") return true
      if (audience === "Followers") return followingIds.has(String(story.user_id))

      return false
    })
        return NextResponse.json(visibleStories, {
      headers: {
        "Cache-Control": "no-store, no-cache, must-revalidate",
      },
    })
  } catch (error: any) {
    console.error("GET STORIES ERROR:", error)
    return NextResponse.json(
      { error: error.message || "Stories load failed" },
      { status: 500 }
    )
  }
}

// CREATE STORY + NOTIFY FOLLOWERS
export async function POST(req: Request) {
  try {
    const user = await getAuthenticatedUser()

    if (!user) {
      return NextResponse.json(
        { error: "Please login first" },
        { status: 401 }
      )
    }

    const body = await req.json()

    if (!body?.user_id || body.user_id !== user.id) {
      return NextResponse.json(
        { error: "User ID mismatch" },
        { status: 403 }
      )
    }

    const { data: profile, error: profileError } = await supabaseAdmin
      .from("profiles")
      .select("username, avatar_url")
      .eq("id", user.id)
      .maybeSingle()

    if (profileError) {
      console.error("Story profile error:", profileError)
    }

    const username = String(profile?.username || body.username || "")
      .trim()
      .replace(/^@/, "")

    if (!username) {
      return NextResponse.json(
        { error: "Username missing" },
        { status: 400 }
      )
    }

    const imageUrl = String(
      body.image_url || body.url || body.video_url || ""
    ).trim()

    if (!imageUrl) {
      return NextResponse.json(
        { error: "Story image or video missing" },
        { status: 400 }
      )
    }

    if (!/^https?:\/\//i.test(imageUrl)) {
      return NextResponse.json(
        { error: "Invalid story URL" },
        { status: 400 }
      )
    }

    const now = Date.now()

    const story = {
      id: `${now}_${Math.random().toString(36).slice(2, 9)}`,
      user_id: user.id,
      username,
      avatar_url: profile?.avatar_url || body.avatar_url || "",
      image_url: imageUrl,
      video_url: body.video_url || "",
      caption: body.caption || "",
            audience: ["Everyone", "Followers", "Close Friends", "Only Me"].includes(body.audience)
        ? body.audience
        : "Everyone",
      created_at: new Date(now).toISOString(),
      expires_at: new Date(now + HOURS_24_MS).toISOString(),
    }

    const { error: insertError } = await supabaseAdmin
      .from("stories")
      .insert(story)

    if (insertError) {
      console.error("STORY INSERT ERROR:", insertError)
      return NextResponse.json(
        { error: "Story save failed" },
        { status: 500 }
      )
    }

    // NOTIFY FOLLOWERS (story upload already saved; failure here is non-fatal)
    let notificationSent = 0

    try {
      const { data: followers, error: followError } = await supabaseAdmin
        .from("user_follows")
        .select("follower_id")
        .eq("following_id", user.id)

      if (followError) throw followError

      const recipientIds = Array.from(
        new Set(
          (followers || [])
            .map((f: any) => String(f.follower_id))
            .filter((id: string) => Boolean(id) && id !== user.id)
        )
      )

      const rows = recipientIds.map((recipientId) => ({
        recipient_id: recipientId,
        actor_id: user.id,
        type: "story",
        content_id: story.id,
        message: `${username} added a new story`,
        is_read: false,
      }))

      // Chunked insert: 10L followers ki one big insert avoid
      for (let i = 0; i < rows.length; i += 500) {
        const { error: notificationError } = await supabaseAdmin
          .from("notifications")
          .insert(rows.slice(i, i + 500))

        if (notificationError) throw notificationError
      }

      notificationSent = rows.length
    } catch (notificationError) {
      console.error("STORY NOTIFICATION ERROR:", notificationError)
    }

    return NextResponse.json(
      { success: true, story, notificationSent },
      { status: 201 }
    )
  } catch (error: any) {
    console.error("POST STORY ERROR:", error)
    return NextResponse.json(
      { error: error.message || "Story upload failed" },
      { status: 500 }
    )
  }
}

// DELETE STORY (OWNER ONLY)
export async function DELETE(req: Request) {
  try {
    const user = await getAuthenticatedUser()

    if (!user) {
      return NextResponse.json(
        { error: "Please login first" },
        { status: 401 }
      )
    }

    const id = new URL(req.url).searchParams.get("id")

    if (!id) {
      return NextResponse.json(
        { error: "Story ID missing" },
        { status: 400 }
      )
    }

    const { data, error } = await supabaseAdmin
      .from("stories")
      .delete()
      .eq("id", id)
      .eq("user_id", user.id)
      .select("id")

    if (error) {
      console.error("DELETE STORY ERROR:", error)
      return NextResponse.json(
        { error: "Story delete failed" },
        { status: 500 }
      )
    }

    if (!data || data.length === 0) {
      return NextResponse.json(
        { error: "Story not found or not yours" },
        { status: 404 }
      )
    }

    return NextResponse.json({
      success: true,
      message: "Story deleted successfully",
    })
  } catch (error: any) {
    console.error("DELETE STORY ERROR:", error)
    return NextResponse.json(
      { error: error.message || "Story delete failed" },
      { status: 500 }
    )
  }
}
