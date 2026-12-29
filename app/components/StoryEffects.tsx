"use client"

import { useEffect, useState } from "react"
import { Heart } from "lucide-react"

export function HeartBurst({ trigger }: { trigger: number }) {
  const [show, setShow] = useState(false)

  useEffect(() => {
    if (!trigger) return
    setShow(true)
    const timer = setTimeout(() => setShow(false), 900)
    return () => clearTimeout(timer)
  }, [trigger])

  if (!show) return null

  return (
    <div className="pointer-events-none absolute inset-0 z-[90] flex items-center justify-center">
      <Heart
        size={120}
        className="animate-ping fill-red-500 text-red-500 drop-shadow-2xl"
      />
    </div>
  )
}

export function FloatingReactions({
  items,
}: {
  items: { id: number; emoji: string }[]
}) {
  return (
    <div className="pointer-events-none absolute bottom-28 right-6 z-[95]">
      {items.map((item) => (
        <span
          key={item.id}
          className="absolute right-0 bottom-0 animate-bounce text-4xl"
          style={{ right: `${(Math.floor(item.id) % 5) * 10}px` }}
        >
          {item.emoji}
        </span>
      ))}
    </div>
  )
}
