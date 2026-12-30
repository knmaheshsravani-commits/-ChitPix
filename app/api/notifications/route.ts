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

// CREATE POST / REEL / STORY NOTIFICATIONS (ONLY FOR FOLLOWERS)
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
    const type = body?.type
    const contentId = body?.content_id

    if (!["post", "reel", "story"].includes(type)) {
      return NextResponse.json(
        { success: false, error: "Invalid notification type" },
        { status: 400 }
      )
    }

    if (
      typeof contentId !== "string" ||
      !contentId.trim() ||
      contentId.length > 200
    ) {
      return NextResponse.json(
        { success: false, error: "Valid content_id is required" },
        { status: 400 }
      )
    }

    const { data: profile } = await supabaseAdmin
      .from("profiles")
      .select("username")
      .eq("id", user.id)
      .maybeSingle()

    const username = profile?.username || "ChitPix User"

    const { data: followers, error: followError } = await supabaseAdmin
      .from("user_follows")
      .select("follower_id")
      .eq("following_id", user.id)

    if (followError) {
      console.error("Followers error:", followError)
      return NextResponse.json(
        { success: false, error: "Could not load followers" },
        { status: 500 }
      )
    }

    const recipientIds = Array.from(
      new Set(
        (followers || [])
          .map((f: any) => f.follower_id)
          .filter((id: string) => id && id !== user.id)
      )
    )

    if (recipientIds.length === 0) {
      return NextResponse.json({
        success: true,
        sent: 0,
        message: "No followers to notify",
      })
    }

    const actionMap: Record<string, string> = {
      post: "shared a new post",
      reel: "shared a new reel",
      story: "added a new story",
    }

    const rows = recipientIds.map((recipientId) => ({
      recipient_id: recipientId,
      actor_id: user.id,
      type,
      content_id: contentId.trim(),
            message: actionMap[type],
      is_read: false,
    }))

        const { error: insertError } = await supabaseAdmin
      .from("notifications")
      .upsert(rows, {
        onConflict: "recipient_id,actor_id,type,content_id",
        ignoreDuplicates: true,
      })

    if (insertError) {
      console.error("Notification insert error:", insertError)
      return NextResponse.json(
        { success: false, error: "Could not save notifications" },
        { status: 500 }
      )
    }

    return NextResponse.json({
      success: true,
      sent: rows.length,
    })
  } catch (error) {
    console.error("Notification POST error:", error)
    return NextResponse.json(
      { success: false, error: "Server error" },
      { status: 500 }
    )
  }
}

// GET MY NOTIFICATIONS
export async function GET() {
  try {
    const user = await getAuthenticatedUser()

    if (!user) {
      return NextResponse.json(
        { success: false, error: "Please login first" },
        { status: 401 }
      )
    }

    const { data, error } = await supabaseAdmin
      .from("notifications")
      .select("*")
      .eq("recipient_id", user.id)
      .order("created_at", { ascending: false })
      .limit(50)

    if (error) {
      console.error("Notification GET error:", error)
      return NextResponse.json(
        { success: false, error: "Could not load notifications" },
        { status: 500 }
      )
    }

    const notifications = data || []

    const actorIds = Array.from(
      new Set(notifications.map((n: any) => n.actor_id).filter(Boolean))
    )

    let profiles: any[] = []

    if (actorIds.length > 0) {
      const { data: profileData, error: profileError } = await supabaseAdmin
        .from("profiles")
        .select("id, username, avatar_url")
        .in("id", actorIds)

      if (profileError) {
        console.error("Notification profiles error:", profileError)
      } else {
        profiles = profileData || []
      }
    }

    const seenContent = new Set<string>()
    const dedupedNotifications = notifications.filter((n: any) => {
      const key = `${n.actor_id || ""}::${n.type || ""}::${n.content_id || n.id}`
      if (seenContent.has(key)) {
        return false
      }
      seenContent.add(key)
      return true
    })
        const postIds = Array.from(
      new Set(
        dedupedNotifications
                    .filter((n: any) =>
                                                ["post", "reel", "like", "comment", "reply", "mention"].includes(n.type)
          )
          .map((n: any) => String(n.content_id))
          .filter(Boolean)
      )
    )

        const thumbMap: Record<string, string> = {}
    const existingPostIds = new Set<string>()
    let postLookupOk = true

    if (postIds.length > 0) {
      const { data: postRows, error: postError } = await supabaseAdmin
        .from("posts")
        .select("id, image_url, r2_url")
        .in("id", postIds)

      if (postError) {
        postLookupOk = false
        console.error("Notification post lookup error:", postError)
      }

      ;(postRows || []).forEach((p: any) => {
        existingPostIds.add(String(p.id))
        const url = [p.image_url, p.r2_url].find(
          (u: any) => typeof u === "string" && /^https?:\/\//i.test(u.trim())
        )
        if (url) thumbMap[String(p.id)] = url.trim()
      })
    }

                const POST_TYPES = ["post", "reel", "like", "comment", "reply", "mention"]
    const visibleNotifications = dedupedNotifications.filter(
      (n: any) =>
        !POST_TYPES.includes(n.type) ||
        !postLookupOk ||
        existingPostIds.has(String(n.content_id))
    )
        const followingBackSet = new Set<string>()
    if (actorIds.length > 0) {
      const { data: followBackRows } = await supabaseAdmin
        .from("user_follows")
        .select("following_id")
        .eq("follower_id", user.id)
        .in("following_id", actorIds)

      ;(followBackRows || []).forEach((r: any) =>
        followingBackSet.add(String(r.following_id))
      )
    }
        const previewMap: Record<string, string> = {}
    const commentPostIds = Array.from(
      new Set(
        visibleNotifications
          .filter((n: any) => ["comment", "reply", "mention"].includes(n.type))
          .map((n: any) => String(n.content_id))
          .filter(Boolean)
      )
    )
    if (commentPostIds.length > 0 && actorIds.length > 0) {
      const { data: commentRows } = await supabaseAdmin
        .from("post_comments")
        .select("post_id, user_id, content, created_at")
        .in("post_id", commentPostIds)
        .in("user_id", actorIds)
        .order("created_at", { ascending: false })
        .limit(1000)

      ;(commentRows || []).forEach((c: any) => {
        const key = `${c.post_id}|${c.user_id}`
        if (!previewMap[key]) previewMap[key] = String(c.content || "")
      })
    }

    const storyPreviewMap: Record<string, string> = {}
    const storyIds = Array.from(
      new Set(
        visibleNotifications
          .filter((n: any) => n.type === "story_reply")
          .map((n: any) => String(n.content_id))
          .filter(Boolean)
      )
    )
    if (storyIds.length > 0) {
      const { data: storyReplyRows } = await supabaseAdmin
        .from("story_replies")
        .select("story_id, username, message, created_at")
        .in("story_id", storyIds)
        .order("created_at", { ascending: false })
        .limit(1000)

      ;(storyReplyRows || []).forEach((r: any) => {
        const key = `${r.story_id}|${String(r.username).toLowerCase()}`
        if (!storyPreviewMap[key]) storyPreviewMap[key] = String(r.message || "")
      })
    }
    const storyThumbMap: Record<string, string> = {}
    const storyThumbIds = Array.from(
      new Set(
        visibleNotifications
          .filter((n: any) => ["story", "story_like", "story_reply"].includes(n.type))
          .map((n: any) => String(n.content_id))
          .filter(Boolean)
      )
    )
    if (storyThumbIds.length > 0) {
      const { data: storyRows, error: storyError } = await supabaseAdmin
        .from("stories")
        .select("id, image_url, video_url")
        .in("id", storyThumbIds)

      if (storyError) {
        console.error("Notification story lookup error:", storyError)
      } else {
        ;(storyRows || []).forEach((s: any) => {
          const url = [s.image_url, s.video_url].find(
            (u: any) => typeof u === "string" && /^https?:\/\//i.test(u.trim())
          )
          if (url) storyThumbMap[String(s.id)] = url.trim()
        })
      }
    }

    const defaultActionMap: Record<string, string> = {
      post: "shared a new post",
      reel: "shared a new reel",
      story: "added a new story",
      like: "liked your post",
      comment: "commented on your post",
      reply: "replied to your comment",
      mention: "mentioned you in a comment",
      follow: "started following you",
      story_like: "liked your story",
      story_reply: "replied to your story",
    }

    const result = visibleNotifications.map((n: any) => {
      const actor = profiles.find((p: any) => p.id === n.actor_id)
      const actorUsername = actor?.username || "ChitPix User"

      const defaultAction =
        defaultActionMap[n.type] || "sent you a notification"

      const cleanAction =
        typeof n.message === "string" && n.message.startsWith(actorUsername)
          ? n.message.slice(actorUsername.length).trim() || defaultAction
          : n.message || defaultAction

      return {
        ...n,
        is_following_back: followingBackSet.has(String(n.actor_id)),
        thumb_url: ["story", "story_like", "story_reply"].includes(n.type)
          ? storyThumbMap[String(n.content_id)] || null
          : thumbMap[String(n.content_id)] || null,
        actor_id: n.actor_id,
        actor_username: actorUsername,
        actor_avatar: actor?.avatar_url || null,
        actor_avatar_url: actor?.avatar_url || null,
        avatar_url: actor?.avatar_url || null,
        action_text: cleanAction,
                preview: ["comment", "reply", "mention"].includes(n.type)
          ? previewMap[`${n.content_id}|${n.actor_id}`] || null
          : n.type === "story_reply"
          ? storyPreviewMap[`${n.content_id}|${String(actorUsername).toLowerCase()}`] || null
          : null,
        app_logo: "/icon-512.png",
        badge_logo: "/icon-192.png",
      }
    })
    

    return NextResponse.json(result)
  } catch (error) {
    console.error("Notification GET error:", error)
    return NextResponse.json(
      { success: false, error: "Server error" },
      { status: 500 }
    )
  }
}

// MARK ONE OR ALL NOTIFICATIONS AS READ
export async function PATCH(req: Request) {
  try {
    const user = await getAuthenticatedUser()

    if (!user) {
      return NextResponse.json(
        { success: false, error: "Please login first" },
        { status: 401 }
      )
    }

    const body = await req.json()

    let query = supabaseAdmin
      .from("notifications")
      .update({ is_read: true })
      .eq("recipient_id", user.id)

    if (body?.markAll === true) {
      query = query.eq("is_read", false)
    } else if (typeof body?.id === "string" && body.id.trim()) {
      query = query.eq("id", body.id)
    } else {
      return NextResponse.json(
        { success: false, error: "Notification id or markAll required" },
        { status: 400 }
      )
    }

    const { error } = await query

    if (error) {
      console.error("Mark read error:", error)
      return NextResponse.json(
        { success: false, error: "Could not update notification" },
        { status: 500 }
      )
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Notification PATCH error:", error)
    return NextResponse.json(
      { success: false, error: "Server error" },
      { status: 500 }
    )
  }
       }
