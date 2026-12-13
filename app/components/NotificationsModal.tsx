"use client"

import { useEffect, useState, useCallback } from "react"
import { useRouter } from "next/navigation"
import AvatarRing from "./AvatarRing"
import { useStoryRingUsers } from "../../lib/storyRing";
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

function groupItems(list: NotificationItem[]) {
  const now = Date.now()
  const day = 24 * 60 * 60 * 1000
  const groups: { label: string; rows: NotificationItem[] }[] = [
    { label: "Today", rows: [] },
    { label: "Last 7 days", rows: [] },
    { label: "Last 30 days", rows: [] },
    { label: "Earlier", rows: [] },
  ]
  list.forEach((n) => {
    const age = now - new Date(n.created_at).getTime()
    if (age < day) groups[0].rows.push(n)
    else if (age < 7 * day) groups[1].rows.push(n)
    else if (age < 30 * day) groups[2].rows.push(n)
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
    if (isOpen) loadNotifications()
  }, [isOpen, loadNotifications])

  // Username repeat avvakunda action text clean cheyyi
  const getActionText = (item: NotificationItem) => {
    const actorName = (item.actor_username || "").trim()
    let text = (item.action_text || item.message || "").trim()
    while (
      actorName &&
      text.toLowerCase().startsWith(actorName.toLowerCase())
    ) {
      text = text.slice(actorName.length).trim()
    }
    return text || "shared an update"
  }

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
    }
  }

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/40 sm:items-center sm:justify-center">
      <div className="flex h-full w-full max-w-md flex-col overflow-hidden bg-white sm:h-[82vh] sm:rounded-2xl">
        {/* HEADER: back, title, settings-style right action */}
        <div className="flex items-center justify-between border-b border-zinc-100 px-4 py-3">
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={onClose}
              aria-label="Back"
              className="text-2xl leading-none text-zinc-900"
            >
              ←
            </button>
            <h2 className="text-[22px] font-bold tracking-tight text-zinc-900">
              Notifications
            </h2>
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
            <p className="py-16 text-center text-sm text-zinc-400">
              Loading...
            </p>
          ) : items.length === 0 ? (
            <div className="px-6 py-20 text-center">
              <p className="text-base font-semibold text-zinc-900">
                No notifications yet
              </p>
              <p className="mt-1 text-sm text-zinc-500">
                Activity from people you follow will show up here.
              </p>
            </div>
          ) : (
            groupItems(items).map((group) => (
              <section key={group.label}>
                <h3 className="px-4 pb-2 pt-4 text-[16px] font-bold text-zinc-900">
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

                  return (
                    <div
                      key={item.id}
                      onClick={() => openItem(item)}
                      className={`flex cursor-pointer items-center gap-3 px-4 py-2.5 transition ${
                        item.is_read ? "bg-white" : "bg-blue-50/60"
                      }`}
                    >
                      <img
                        src={avatarSrc}
                        alt={actorName}
                        className="h-11 w-11 shrink-0 rounded-full object-cover"
                      />

                      <p className="min-w-0 flex-1 text-[14px] leading-snug text-zinc-900">
                        <span className="font-semibold">{actorName}</span>{" "}
                        <span>{text}</span>{" "}
                        <span className="text-zinc-400">
                          {timeAgo(item.created_at)}
                        </span>
                      </p>

                      {/* Post thumbnail (API lo thumb_url return cheyyali) */}
                      {item.thumb_url && (
                        <img
                          src={item.thumb_url}
                          alt=""
                          className="h-11 w-11 shrink-0 rounded-md object-cover"
                        />
                      )}

                      {/* Follow type notifications kosam (future) */}
                      {item.type === "follow" && !item.thumb_url && (
                        <button
                          type="button"
                          onClick={(e) => e.stopPropagation()}
                          className="shrink-0 rounded-lg bg-blue-500 px-4 py-1.5 text-[13px] font-semibold text-white"
                        >
                          Follow
                        </button>
                      )}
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
