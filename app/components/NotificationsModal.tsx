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

function timeAgo(iso: string) {
  const mins = Math.floor((Date.now() - new Date(iso).getTime()) / 60000)
  if (mins < 1) return "Just now"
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
        {/* Header */}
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
            groupItems(items).map((group) => (
              <div key={group.label} className="space-y-2">
                <p className="px-1 pt-3 pb-1 text-[15px] font-bold text-zinc-900">
                  {group.label}
                </p>
                {group.rows.map((item) => {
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
                      <div className="relative w-12 h-12 shrink-0">
                        <img
                          src={avatarSrc}
                          alt={actorName}
                          className="w-12 h-12 rounded-full object-cover border border-zinc-200"
                        />
                      </div>

                      <div className="flex-1 min-w-0 text-left">
                        <p className="text-[13.5px] text-zinc-900 leading-snug">
                          <span className="font-bold">{actorName}</span>{" "}
                          <span className="text-zinc-700">{actionText}</span>
                        </p>
                        <p className="text-[11px] text-zinc-400 mt-1">
                          {timeAgo(item.created_at)}
                        </p>
                      </div>

                      {!item.is_read && (
                        <span className="w-2.5 h-2.5 rounded-full bg-pink-500 shrink-0" />
                      )}
                    </div>
                  )
                })}
              </div>
            ))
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
