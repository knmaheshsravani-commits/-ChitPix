import { NextResponse } from "next/server"
import { createServerClient } from "@supabase/ssr"
import { cookies } from "next/headers"
import { supabaseAdmin } from "../../../../lib/supabaseAdmin"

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

export async function POST() {
  try {
    const user = await getAuthenticatedUser()
    if (!user) {
      return NextResponse.json({ error: "Please login first" }, { status: 401 })
    }

    const userId = user.id

    // Child data first (foreign keys valla order important)
    await supabaseAdmin.from("notifications").delete().or(`recipient_id.eq.${userId},actor_id.eq.${userId}`)
    await supabaseAdmin.from("user_follows").delete().or(`follower_id.eq.${userId},following_id.eq.${userId}`)
    await supabaseAdmin.from("user_blocks").delete().or(`blocker_id.eq.${userId},blocked_id.eq.${userId}`)
    await supabaseAdmin.from("comment_likes").delete().eq("user_id", userId)
    await supabaseAdmin.from("post_likes").delete().eq("user_id", userId)
    await supabaseAdmin.from("post_comments").delete().eq("user_id", userId)
    await supabaseAdmin.from("post_reposts").delete().eq("user_id", userId)
    await supabaseAdmin.from("saved_posts").delete().eq("user_id", userId)
    await supabaseAdmin.from("posts").delete().eq("user_id", userId)
    await supabaseAdmin.from("user_settings").delete().eq("user_id", userId)
    await supabaseAdmin.from("profiles").delete().eq("id", userId)

    const { error: authError } = await supabaseAdmin.auth.admin.deleteUser(userId)
    if (authError) {
      console.error("Auth delete error:", authError)
      return NextResponse.json({ error: "Account delete avvaledu" }, { status: 500 })
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Account delete error:", error)
    return NextResponse.json({ error: "Server error" }, { status: 500 })
  }
}
