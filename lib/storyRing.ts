"use client"

import { useEffect, useState } from "react"

// Active stories ulla users set (own + following, server RLS filter cheyyadam valla)
let cache: Set<string> | null = null
let inflight: Promise<Set<string>> | null = null
const listeners = new Set<(s: Set<string>) => void>()

function loadRingUsers(): Promise<Set<string>> {
  if (inflight) return inflight

  inflight = fetch("/api/stories", { cache: "no-store" })
    .then((res) => (res.ok ? res.json() : []))
    .then((data: any) => {
      const ids = new Set<string>()
      if (Array.isArray(data)) {
        data.forEach((s: any) => {
          if (s?.user_id) ids.add(String(s.user_id))
        })
      }
      cache = ids
      listeners.forEach((fn) => fn(ids))
      return ids
    })
    .catch(() => new Set<string>())
    .finally(() => {
      inflight = null
    })

  return inflight
}

export function useStoryRingUsers(): Set<string> {
  const [ids, setIds] = useState<Set<string>>(cache ?? new Set())

  useEffect(() => {
    listeners.add(setIds)
    if (!cache) void loadRingUsers()
    return () => {
      listeners.delete(setIds)
    }
  }, [])

  return ids
}

// Story upload/delete tarvata call cheyyi
export function refreshStoryRing() {
  cache = null
  void loadRingUsers()
}
