"use client"

type AvatarRingProps = {
  src?: string | null
  alt?: string
  size?: number
  hasStory?: boolean
  className?: string
}

export default function AvatarRing({
  src,
  alt = "",
  size = 44,
  hasStory = false,
  className = "",
}: AvatarRingProps) {
  const imgSrc = src || "/icon-192.png"

  if (!hasStory) {
    return (
      <img
        src={imgSrc}
        alt={alt}
        style={{ width: size, height: size }}
        className={`shrink-0 rounded-full object-cover ${className}`}
      />
    )
  }

  return (
    <div
      style={{ width: size + 4, height: size + 4 }}
      className={`flex shrink-0 items-center justify-center rounded-full bg-gradient-to-tr from-[#f58529] via-[#dd2a7b] to-[#8134af] p-[2px] ${className}`}
    >
      <img
        src={imgSrc}
        alt={alt}
        style={{ width: size, height: size }}
        className="rounded-full border-2 border-white object-cover"
      />
    </div>
  )
}
