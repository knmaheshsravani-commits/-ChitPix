"use client"

import { useEffect } from "react"
import { useRouter } from "next/navigation"

export function useSwipeNav(leftPath?: string, rightPath?: string) {
  const router = useRouter()

  useEffect(() => {
    let startX = 0
    let startY = 0
    let startTime = 0
    let skip = false

    const onStart = (e: TouchEvent) => {
      const target = e.target as HTMLElement
      skip = !!target.closest("[data-noswipe], .fixed")
      startX = e.touches[0].clientX
      startY = e.touches[0].clientY
      startTime = Date.now()
    }

    const onEnd = (e: TouchEvent) => {
      if (skip) return
      const dx = e.changedTouches[0].clientX - startX
      const dy = e.changedTouches[0].clientY - startY
      const dt = Date.now() - startTime

      if (dt > 600) return
      if (Math.abs(dx) < 80) return
      if (Math.abs(dy) > Math.abs(dx) * 0.6) return

      if (dx < 0 && leftPath) router.push(leftPath)
      if (dx > 0 && rightPath) router.push(rightPath)
    }

    window.addEventListener("touchstart", onStart, { passive: true })
    window.addEventListener("touchend", onEnd, { passive: true })

    return () => {
      window.removeEventListener("touchstart", onStart)
      window.removeEventListener("touchend", onEnd)
    }
  }, [router, leftPath, rightPath])
}
