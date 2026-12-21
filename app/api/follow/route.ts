import { NextResponse } from "next/server"
import { createServerClient } from "@supabase/ssr"
import { cookies } from "next/headers"
import { supabaseAdmin } from "../../../lib/supabaseAdmin"

export const runtime = "nodejs"

async function getAuthenticatedUser() {
  const cookieStore = await cookies()
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll()
        },
        setAll() {},
      },
    }
  )
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser()
  if (error || !user) return null
  return user
}

// FOLLOW / UNFOLLOW TOGGLE
export async function POST(req: Request) {
  try {
    const user = await getAuthenticatedUser()
    if (!user) {
      return NextResponse.json(
        { success: false, error: "Please login first" },
        { status: 401 }
      )
    }

    const body = await req.json()
    const following = typeof body?.following === "string" ? body.following.trim() : ""

    if (!following || following === user.id) {
      return NextResponse.json(
        { success: false, error: "Invalid user" },
        { status: 400 }
      )
    }

    const { data: existing } = await supabaseAdmin
      .from("user_follows")
      .select("follower_id")
      .eq("follower_id", user.id)
      .eq("following_id", following)
      .maybeSingle()

    if (existing) {
      const { error } = await supabaseAdmin
        .from("user_follows")
        .delete()
        .eq("follower_id", user.id)
        .eq("following_id", following)

      if (error) {
        return NextResponse.json(
          { success: false, error: "Could not unfollow" },
          { status: 500 }
        )
      }

      // Unfollow ayithe follow notification kuda remove
      await supabaseAdmin
        .from("notifications")
        .delete()
        .eq("recipient_id", following)
        .eq("actor_id", user.id)
        .eq("type", "follow")

      return NextResponse.json({ success: true, action: "unfollowed" })
    }

    const { error: insertError } = await supabaseAdmin
      .from("user_follows")
      .insert({ follower_id: user.id, following_id: following })

    if (insertError) {
      return NextResponse.json(
        { success: false, error: "Could not follow" },
        { status: 500 }
      )
    }

    // Follow notification direct DB lo save (HTTP call avasaram ledu)
    const { error: notifError } = await supabaseAdmin
      .from("notifications")
      .upsert(
        {
          recipient_id: following,
          actor_id: user.id,
          type: "follow",
          content_id: user.id,
          message: "started following you",
          is_read: false,
        },
        {
          onConflict: "recipient_id,actor_id,type,content_id",
          ignoreDuplicates: true,
        }
      )

    if (notifError) {
      console.error("Follow notification error:", notifError)
    }

    return NextResponse.json({ success: true, action: "followed" })
  } catch (error) {
    console.error("Follow POST error:", error)
    return NextResponse.json(
      { success: false, error: "Server error" },
      { status: 500 }
    )
  }
}

// GET FOLLOWS (?user=<id> ఇస్తే ఆ user కి సంబంధించినవి)
export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url)
    const userId = searchParams.get("user")

    let query = supabaseAdmin
      .from("user_follows")
      .select("follower_id, following_id, created_at")

    if (userId) {
      query = query.or(`follower_id.eq.${userId},following_id.eq.${userId}`)
    }

    const { data, error } = await query

    if (error) {
      return NextResponse.json(
        { success: false, error: "Could not load follows" },
        { status: 500 }
      )
    }

    // Old frontend format kuda work avvali
    const result = (data || []).map((f: any) => ({
      follower: f.follower_id,
      following: f.following_id,
      created_at: f.created_at,
    }))

    return NextResponse.json(result)
  } catch (error) {
    console.error("Follow GET error:", error)
    return NextResponse.json(
      { success: false, error: "Server error" },
      { status: 500 }
    )
  }
}
