"use client"

import { useEffect, useState, useCallback } from "react"
import { useRouter } from "next/navigation"
import AvatarRing from "./AvatarRing"
import { useStoryRingUsers } from "../../lib/storyRing"

export interface NotificationItem {
  id: string
  recipient_id: string
  actor_id: string
  actor_username?: string
  actor_avatar?: string | null
  actor_avatar_url?: string | null
  avatar_url?: string | null
  type: "post" | "reel" | "story" | "follow" | string
  content_id: string
  message: string
  action_text?: string
  thumb_url?: string | null
  is_read: boolean
  is_following_back?: boolean
  created_at: string
}

interface NotificationsModalProps {
  isOpen: boolean
  onClose: () => void
  onUnreadCountChange?: (count: number) => void
}

function timeAgo(iso: string) {
  const mins = Math.floor((Date.now() - new Date(iso).getTime()) / 60000)
  if (mins < 1) return "now"
  if (mins < 60) return `${mins}m`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24) return `${hrs}h`
  const days = Math.floor(hrs / 24)
  if (days < 7) return `${days}d`
  return `${Math.floor(days / 7)}w`
}

// Type batti fixed text. Message lo username undadu, so duplicate name raadu.
function getActionText(item: NotificationItem) {
  switch (item.type) {
    case "post":
      return "shared a new post"
    case "reel":
      return "shared a new reel"
    case "story":
      return "added to their story"
    case "follow":
      return "started following you"
    default:
      return "sent you a notification"
  }
}

// Same actor + type + content ki okkate row chupinchali
function dedupeItems(list: NotificationItem[]) {
  const seen = new Set<string>()
  return list.filter((n) => {
    const key = `${n.actor_id}|${n.type}|${n.content_id}`
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}

function groupItems(list: NotificationItem[]) {
  const now = Date.now()
  const day = 24 * 60 * 60 * 1000
  const groups: { label: string; rows: NotificationItem[] }[] = [
    { label: "Today", rows: [] },
    { label: "Yesterday", rows: [] },
    { label: "Last 7 days", rows: [] },
    { label: "Earlier", rows: [] },
  ]
  list.forEach((n) => {
    const age = now - new Date(n.created_at).getTime()
    if (age < day) groups[0].rows.push(n)
    else if (age < 2 * day) groups[1].rows.push(n)
    else if (age < 7 * day) groups[2].rows.push(n)
    else groups[3].rows.push(n)
  })
  return groups.filter((g) => g.rows.length > 0)
}

export function NotificationsModal({
  isOpen,
  onClose,
  onUnreadCountChange,
}: NotificationsModalProps) {
  const router = useRouter()
  const [items, setItems] = useState<NotificationItem[]>([])
  const [loading, setLoading] = useState(false)
  const [followingMap, setFollowingMap] = useState<Record<string, boolean>>({})

  const storyRingUserIds = useStoryRingUsers() // Set<string>

  const syncUnreadCount = useCallback(
    (list: NotificationItem[]) => {
      if (onUnreadCountChange) {
        onUnreadCountChange(list.filter((n) => !n.is_read).length)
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
      const list: NotificationItem[] = Array.isArray(data)
        ? dedupeItems(data)
        : []
      setItems(list)
      syncUnreadCount(list)
    } catch (err) {
      console.error("Failed to fetch notifications:", err)
    } finally {
      setLoading(false)
    }
  }, [syncUnreadCount])

  useEffect(() => {
    if (isOpen) loadNotifications()
  }, [isOpen, loadNotifications])

  const markAllRead = async () => {
    const res = await fetch("/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ markAll: true }),
    }).catch(() => null)
    if (res?.ok) {
      const updated = items.map((n) => ({ ...n, is_read: true }))
      setItems(updated)
      syncUnreadCount(updated)
    }
  }

  const openItem = (item: NotificationItem) => {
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
    } else if (item.type === "follow") {
      router.push(`/${item.actor_username}`)
    }
  }

  const handleFollowClick = async (
    e: React.MouseEvent,
    actorId: string,
    currentState: boolean
  ) => {
    e.stopPropagation()
    // Optimistic update
    setFollowingMap((prev) => ({ ...prev, [actorId]: !currentState }))

    try {
      const res = await fetch("/api/follow", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ following: actorId }),
      })
      if (!res.ok) throw new Error("Follow failed")
    } catch {
      // Error vasthe revert
      setFollowingMap((prev) => ({ ...prev, [actorId]: currentState }))
    }
  }
    if (!isOpen) return null

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/40 sm:items-center sm:justify-center">
      <div className="flex h-full w-full max-w-md flex-col overflow-hidden bg-white sm:h-[85vh] sm:rounded-2xl shadow-xl">
        {/* HEADER */}
        <div className="flex items-center justify-between border-b border-zinc-100 px-4 py-3 sticky top-0 bg-white z-10">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onClose}
              className="text-2xl leading-none text-zinc-900 p-1"
            >
              ←
            </button>
            <div>
              <h2 className="text-[20px] font-bold text-zinc-900">
                Notifications
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={markAllRead}
            disabled={items.every((n) => n.is_read) || items.length === 0}
            className="text-[13px] font-semibold text-blue-500 disabled:opacity-30"
          >
            Mark all read
          </button>
        </div>

        {/* LIST */}
        <div className="flex-1 overflow-y-auto">
          {loading ? (
            <p className="py-20 text-center text-sm text-zinc-400">Loading...</p>
          ) : items.length === 0 ? (
            <div className="px-6 py-24 text-center">
              <p className="text-base font-semibold text-zinc-900">
                No notifications yet
              </p>
              <p className="mt-1 text-sm text-zinc-500">
                When people interact with you, it will show up here.
              </p>
            </div>
          ) : (
            groupItems(items).map((group) => (
              <section key={group.label}>
                <h3 className="px-4 pb-2 pt-5 text-[15px] font-bold text-zinc-900">
                  {group.label}
                </h3>

                {group.rows.map((item) => {
                  const actorName = item.actor_username || "ChitPix User"
                  const avatarSrc =
                    item.actor_avatar ||
                    item.actor_avatar_url ||
                    item.avatar_url ||
                    "/icon-192.png"
                  const text = getActionText(item)
                  const isFollowing =
                    followingMap[item.actor_id] ?? !!item.is_following_back

                  return (
                    <div
                      key={item.id}
                      onClick={() => openItem(item)}
                      className={`flex items-center gap-3 px-4 py-3 cursor-pointer transition active:bg-zinc-50 ${
                        item.is_read ? "bg-white" : "bg-blue-50/50"
                      }`}
                    >
                      {/* Avatar */}
                      <div className="shrink-0">
                        <AvatarRing
                          src={avatarSrc}
                          size={44}
                          hasStory={storyRingUserIds?.has(item.actor_id)}
                        />
                      </div>

                      {/* Text */}
                      <div className="min-w-0 flex-1">
                        <p className="text-[14px] leading-snug text-zinc-900">
                          <span className="font-semibold">{actorName}</span>{" "}
                          <span className="font-normal">{text}</span>{" "}
                          <span className="text-zinc-400 text-[13px]">
                            {timeAgo(item.created_at)}
                          </span>
                        </p>
                      </div>

                      {/* Right side */}
                      <div className="shrink-0 flex items-center">
                        {item.thumb_url ? (
                          <img
                            src={item.thumb_url}
                            alt=""
                            className="h-11 w-11 rounded-md object-cover"
                          />
                        ) : item.type === "follow" ? (
                          <button
                            type="button"
                            onClick={(e) =>
                              handleFollowClick(e, item.actor_id, isFollowing)
                            }
                            className={`rounded-lg px-4 py-1.5 text-[13px] font-semibold transition ${
                              isFollowing
                                ? "bg-zinc-200 text-zinc-900"
                                : "bg-blue-500 text-white hover:bg-blue-600"
                            }`}
                          >
                            {isFollowing ? "Following" : "Follow back"}
                          </button>
                        ) : null}
                      </div>
                    </div>
                  )
                })}
              </section>
            ))
          )}
        </div>
      </div>
    </div>
  )
}

// --- Keep these exports as they are ---
export async function notifyFollowersOfContent(
  type: "post" | "reel" | "story",
  contentId: string | number
) {
  try {
    if (!contentId) return
    const res = await fetch("/api/notifications", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type, content_id: String(contentId) }),
    })
    return await res.json()
  } catch (err) {
    console.error("Failed to notify followers:", err)
    return null
  }
}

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
