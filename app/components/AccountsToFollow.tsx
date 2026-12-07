"use client"

import { useCallback, useEffect, useState } from "react"
import { supabase } from "../../lib/supabase"

type Suggestion = {
  id: string
  username: string | null
  avatar_url: string | null
  bio: string | null
}

const DISMISS_KEY = "chitpix_dismissed_suggestions"

export default function AccountsToFollow({ myId }: { myId: string }) {
  const [items, setItems] = useState<Suggestion[]>([])
  const [followed, setFollowed] = useState<string[]>([])
  const [showAll, setShowAll] = useState(false)

  const load = useCallback(async () => {
    if (!myId) return

    const [followsRes, blocksRes] = await Promise.all([
      supabase.from("user_follows").select("following_id").eq("follower_id", myId),
      supabase
        .from("user_blocks")
        .select("target_id")
        .eq("user_id", myId)
        .eq("kind", "block"),
    ])

    const exclude = new Set<string>([myId])
    for (const row of followsRes.data || []) exclude.add(row.following_id)
    for (const row of blocksRes.data || []) exclude.add(row.target_id)

    try {
      const dismissed: string[] = JSON.parse(
        localStorage.getItem(DISMISS_KEY) || "[]"
      )
      for (const id of dismissed) exclude.add(id)
    } catch {}

    const { data } = await supabase
      .from("profiles")
      .select("id, username, avatar_url, bio")
      .not("username", "is", null)
      .limit(100)

    const list = (data || [])
      .filter((p: Suggestion) => !exclude.has(p.id))
      .sort(() => Math.random() - 0.5)
      .slice(0, 10)

    setItems(list)
  }, [myId])

  useEffect(() => {
    load()
  }, [load])

  const follow = async (id: string) => {
    setFollowed((prev) => [...prev, id])
    const { error } = await supabase
      .from("user_follows")
      .insert({ follower_id: myId, following_id: id })

    if (error) {
      setFollowed((prev) => prev.filter((x) => x !== id))
      alert(error.message)
    }
  }

  const dismiss = (id: string) => {
    try {
      const old: string[] = JSON.parse(localStorage.getItem(DISMISS_KEY) || "[]")
      localStorage.setItem(DISMISS_KEY, JSON.stringify([...old, id]))
    } catch {}
    setItems((prev) => prev.filter((p) => p.id !== id))
  }

  if (items.length === 0) return null

  const visible = showAll ? items : items.slice(0, 3)

  return (
    <section className="mt-2 border-t border-gray-100 pb-4 dark:border-gray-900">
      <div className="flex items-center justify-between px-4 py-4">
        <h2 className="font-bold">Accounts to follow</h2>
        {items.length > 3 && (
          <button
            type="button"
            onClick={() => setShowAll((v) => !v)}
            className="text-sm font-semibold text-blue-600"
          >
            {showAll ? "Show less" : "See all"}
          </button>
        )}
      </div>

      {visible.map((p) => {
        const isFollowed = followed.includes(p.id)
        return (
          <div key={p.id} className="flex items-center gap-3 px-4 py-2">
            <div className="h-14 w-14 shrink-0 overflow-hidden rounded-full bg-gray-200 dark:bg-gray-800">
              {p.avatar_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={p.avatar_url} alt="" className="h-full w-full object-cover" />
              ) : (
                <div className="flex h-full w-full items-center justify-center text-xl">
                  👤
                </div>
              )}
            </div>

            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold">{p.username}</p>
              <p className="truncate text-xs text-gray-500">
                {p.bio || "Suggested for you"}
              </p>
            </div>

            <button
              type="button"
              onClick={() => follow(p.id)}
              disabled={isFollowed}
              className={`rounded-lg px-5 py-2 text-sm font-semibold ${
                isFollowed
                  ? "bg-gray-100 text-gray-600 dark:bg-gray-900"
                  : "bg-blue-600 text-white"
              }`}
            >
              {isFollowed ? "Following" : "Follow"}
            </button>

            {!isFollowed && (
              <button
                type="button"
                onClick={() => dismiss(p.id)}
                aria-label="Dismiss"
                className="px-1 text-lg text-gray-400"
              >
                ✕
              </button>
            )}
          </div>
        )
      })}
    </section>
  )
}
