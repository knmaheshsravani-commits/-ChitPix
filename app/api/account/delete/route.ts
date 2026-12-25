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
    const db = supabaseAdmin

    // 1) Mee posts ki sambandhinchina rows (others' comments/likes kuda)
    const { data: myPosts } = await db.from("posts").select("id").eq("user_id", userId)
    const postIds = (myPosts || []).map((p: any) => p.id)

    // 2) Mee comments
    const { data: myComments } = await db.from("post_comments").select("id").eq("user_id", userId)
    const myCommentIds = (myComments || []).map((c: any) => c.id)

    if (myCommentIds.length > 0) {
      await db.from("comment_likes").delete().in("comment_id", myCommentIds)
    }
    await db.from("comment_likes").delete().eq("user_id", userId)

    if (postIds.length > 0) {
      await db.from("post_comments").delete().in("post_id", postIds)
      await db.from("post_likes").delete().in("post_id", postIds)
      await db.from("post_reposts").delete().in("post_id", postIds)
      await db.from("saved_posts").delete().in("post_id", postIds)
    }

    await db.from("post_comments").delete().eq("user_id", userId)
    await db.from("post_likes").delete().eq("user_id", userId)
    await db.from("post_reposts").delete().eq("user_id", userId)
    await db.from("saved_posts").delete().eq("user_id", userId)
    await db.from("posts").delete().eq("user_id", userId)

    // 3) Notifications, follows, blocks, settings
    await db.from("notifications").delete().eq("recipient_id", userId)
    await db.from("notifications").delete().eq("actor_id", userId)
    await db.from("user_follows").delete().eq("follower_id", userId)
    await db.from("user_follows").delete().eq("following_id", userId)
    await db.from("user_blocks").delete().eq("user_id", userId)
    await db.from("user_blocks").delete().eq("target_id", userId)
    await db.from("user_settings").delete().eq("user_id", userId)

    // 4) Profile delete
    const { error: profileError } = await db.from("profiles").delete().eq("id", userId)
    if (profileError) {
      console.error("Profile delete error:", profileError)
      return NextResponse.json(
        { error: "Profile delete avvaledu: " + profileError.message },
        { status: 500 }
      )
    }

    // 5) Auth user delete
    const { error: authError } = await db.auth.admin.deleteUser(userId)
    if (authError) {
      console.error("Auth delete error:", authError)
      return NextResponse.json({ error: "Auth delete avvaledu" }, { status: 500 })
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Account delete error:", error)
    return NextResponse.json({ error: "Server error" }, { status: 500 })
  }
}
