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
      message: `${username} ${actionMap[type]}`,
      is_read: false,
    }))

    const { error: insertError } = await supabaseAdmin
      .from("notifications")
      .insert(rows)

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

    const result = notifications.map((n: any) => {
      const actor = profiles.find((p: any) => p.id === n.actor_id)
      const actorUsername = actor?.username || "ChitPix User"

      const defaultAction =
        n.type === "story"
          ? "added a new story"
          : n.type === "reel"
          ? "shared a new reel"
          : "shared a new post"

      const cleanAction =
        typeof n.message === "string" && n.message.startsWith(actorUsername)
          ? n.message.slice(actorUsername.length).trim() || defaultAction
          : n.message || defaultAction

      return {
        ...n,
        actor_id: n.actor_id,
        actor_username: actorUsername,
        actor_avatar: actor?.avatar_url || null,
        actor_avatar_url: actor?.avatar_url || null,
        avatar_url: actor?.avatar_url || null,
        action_text: cleanAction,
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
"use client"

import { useEffect, useState, useCallback } from "react"
import { useRouter } from "next/navigation"

export interface NotificationItem {
  id: string
  recipient_id: string
  actor_id: string
  actor_username?: string
  actor_avatar?: string | null
  actor_avatar_url?: string | null
  avatar_url?: string | null
  type: "post" | "reel" | "story" | string
  content_id: string
  message: string
  action_text?: string
  is_read: boolean
  created_at: string
  app_logo?: string
  badge_logo?: string
}

interface NotificationsModalProps {
  isOpen: boolean
  onClose: () => void
  onUnreadCountChange?: (count: number) => void
}

export function NotificationsModal({
  isOpen,
  onClose,
  onUnreadCountChange,
}: NotificationsModalProps) {
  const router = useRouter()
  const [items, setItems] = useState<NotificationItem[]>([])
  const [loading, setLoading] = useState(false)
  const [markingAll, setMarkingAll] = useState(false)

  const syncUnreadCount = useCallback(
    (list: NotificationItem[]) => {
      if (onUnreadCountChange) {
        const unread = list.filter((n) => !n.is_read).length
        onUnreadCountChange(unread)
      }
    },
    [onUnreadCountChange]
  )

  const loadNotifications = useCallback(async () => {
    try {
      setLoading(true)
      const res = await fetch("/api/notifications", {
        method: "GET",
        cache: "no-store",
      })
      if (!res.ok) return

      const data = await res.json()
      const list: NotificationItem[] = Array.isArray(data) ? data : []
      setItems(list)
      syncUnreadCount(list)
    } catch (err) {
      console.error("Failed to fetch notifications:", err)
    } finally {
      setLoading(false)
    }
  }, [syncUnreadCount])

  useEffect(() => {
    if (isOpen) {
      loadNotifications()
    }
  }, [isOpen, loadNotifications])

  const getCleanActionText = (item: NotificationItem) => {
    if (item.action_text) return item.action_text
    const actorName = item.actor_username || ""
    if (actorName && item.message?.startsWith(actorName)) {
      return item.message.slice(actorName.length).trim()
    }
    return item.message || "shared an update"
  }

  const handleMarkAllRead = async () => {
    try {
      setMarkingAll(true)
      const res = await fetch("/api/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ markAll: true }),
      })
      if (res.ok) {
        const updated = items.map((n) => ({ ...n, is_read: true }))
        setItems(updated)
        syncUnreadCount(updated)
      }
    } catch (err) {
      console.error("Mark all read failed:", err)
    } finally {
      setMarkingAll(false)
    }
  }

  const handleOpenItem = async (item: NotificationItem) => {
    if (!item.is_read) {
      const updated = items.map((n) =>
        n.id === item.id ? { ...n, is_read: true } : n
      )
      setItems(updated)
      syncUnreadCount(updated)

      fetch("/api/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: item.id }),
      }).catch(() => {})
    }

    onClose()

    if (item.type === "post" && item.content_id) {
      router.push(`/post/${item.content_id}`)
    } else if (item.type === "reel") {
      router.push("/reels")
    } else if (item.type === "story") {
      router.push("/")
    }
  }

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px] flex justify-end sm:justify-center sm:items-center">
      <div className="w-full max-w-md h-full sm:h-[82vh] bg-white sm:rounded-3xl shadow-2xl flex flex-col overflow-hidden">
        {/* Header with ChitPix Logo */}
        <div className="px-4 py-3.5 border-b border-zinc-200 flex items-center justify-between bg-white">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onClose}
              aria-label="Close notifications"
              className="w-9 h-9 rounded-full bg-zinc-100 hover:bg-zinc-200 flex items-center justify-center text-zinc-800 font-bold text-sm transition"
            >
              ✕
            </button>

            <img
              src="/icon-192.png"
              alt="ChitPix"
              className="w-7 h-7 rounded-lg object-cover border border-zinc-200"
            />

            <div>
              <h2 className="text-[16px] font-extrabold text-zinc-900 leading-tight">
                Notifications
              </h2>
              <p className="text-[11px] text-zinc-500">
                Updates from people you follow
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleMarkAllRead}
            disabled={markingAll || items.length === 0}
            className="text-[12px] font-bold text-pink-600 hover:text-pink-700 disabled:opacity-40 px-2 py-1"
          >
            {markingAll ? "Updating..." : "Mark all read"}
          </button>
        </div>

        {/* Notifications List */}
        <div className="flex-1 overflow-y-auto p-3 space-y-2">
          {loading ? (
            <div className="py-16 text-center text-sm text-zinc-400">
              Loading notifications...
            </div>
          ) : items.length === 0 ? (
            <div className="py-16 px-6 text-center">
              <img
                src="/icon-512.png"
                alt="ChitPix"
                className="w-12 h-12 rounded-2xl mx-auto mb-3 opacity-85"
              />
              <p className="text-sm font-bold text-zinc-800">
                No notifications yet
              </p>
              <p className="text-xs text-zinc-500 mt-1">
                When creators you follow post or add stories, they appear here.
              </p>
            </div>
          ) : (
            items.map((item) => {
              const avatarSrc =
                item.actor_avatar ||
                item.actor_avatar_url ||
                item.avatar_url ||
                "/icon-192.png"
              const actorName = item.actor_username || "ChitPix User"
              const actionText = getCleanActionText(item)

              return (
                <div
                  key={item.id}
                  onClick={() => handleOpenItem(item)}
                  className={`flex items-center gap-3.5 p-3 rounded-2xl cursor-pointer transition border ${
                    item.is_read
                      ? "bg-white border-zinc-100 hover:bg-zinc-50"
                      : "bg-pink-50/75 border-pink-100 hover:bg-pink-50"
                  }`}
                >
                  {/* Creator Avatar + ChitPix Logo Badge */}
                  <div className="relative w-12 h-12 shrink-0">
                    <img
                      src={avatarSrc}
                      alt={actorName}
                      className="w-12 h-12 rounded-full object-cover border border-zinc-200"
                    />
                    <img
                      src={item.badge_logo || "/icon-192.png"}
                      alt="ChitPix badge"
                      className="w-4 h-4 rounded-full object-cover ring-2 ring-white absolute -bottom-0.5 -right-0.5 bg-white"
                    />
                  </div>

                  {/* Action Text & Timestamp */}
                  <div className="flex-1 min-w-0 text-left">
                    <p className="text-[13.5px] text-zinc-900 leading-snug">
                      <span className="font-bold">{actorName}</span>{" "}
                      <span className="text-zinc-700">{actionText}</span>
                    </p>
                    <p className="text-[11px] text-zinc-400 mt-1">
                      {new Date(item.created_at).toLocaleString()}
                    </p>
                  </div>

                  {/* Unread Indicator */}
                  {!item.is_read && (
                    <span className="w-2.5 h-2.5 rounded-full bg-pink-500 shrink-0" />
                  )}
                </div>
              )
            })
          )}
        </div>
      </div>
    </div>
  )
}

// Post / Reel / Story create అయ్యాక followers కి notification పంపడానికి helper
export async function notifyFollowersOfContent(
  type: "post" | "reel" | "story",
  contentId: string | number
) {
  try {
    if (!contentId) return
    const res = await fetch("/api/notifications", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type,
        content_id: String(contentId),
      }),
    })
    return await res.json()
  } catch (err) {
    console.error("Failed to notify followers:", err)
    return null
  }
}

// Browser / Device Notification లో ChitPix Logo తో చూపించడానికి helper
export function showChitPixBrowserNotification(title: string, body: string) {
  if (
    typeof window !== "undefined" &&
    "Notification" in window &&
    Notification.permission === "granted"
  ) {
    new Notification(title || "ChitPix", {
      body,
      icon: "/icon-512.png",
      badge: "/icon-192.png",
    })
  }
          }
                  
