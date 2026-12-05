import { S3Client, ListObjectsV2Command, GetObjectCommand } from "@aws-sdk/client-s3"
import { NextResponse } from "next/server"

export const dynamic = 'force-dynamic'

const R2 = new S3Client({
  region: 'auto',
  endpoint: `https://${process.env.R2_ACCOUNT_ID || process.env.R2_ACCOUNT_ID_1}.r2.cloudflarestorage.com`,
  credentials: {
    accessKeyId: process.env.R2_ACCESS_KEY_ID || process.env.R2_ACCESS_KEY_1 || process.env.R2_ACCESS_KEY!,
    secretAccessKey: process.env.R2_SECRET_ACCESS_KEY || process.env.R2_SECRET_KEY_1 || process.env.R2_SECRET_ACCESS_KEY!
  }
})

const BUCKET = process.env.R2_BUCKET_NAME || process.env.R2_BUCKET || process.env.R2_BUCKET_1 || 'chitpix'

// FIX 1: correct public host
const PUB_URL = (
  process.env.NEXT_PUBLIC_R2_PUBLIC_URL ||
  process.env.R2_PUBLIC_URL ||
  "https://pub-62904f82f9ea4d4ebf8da6283b4e5e65.r2.dev"
).replace(/\/$/, "")

// FIX 2: wrong/old hosts -> correct public URL
const normalizeUrl = (u: any) => {
  if (!u || typeof u !== "string") return u

  if (/^https?:\/\/pub-[a-z0-9]+\.r2\.dev/i.test(u)) {
    return u.replace(/^https?:\/\/pub-[a-z0-9]+\.r2\.dev/i, PUB_URL)
  }

  if (u.includes(".r2.cloudflarestorage.com/")) {
    const path = u
      .split(".r2.cloudflarestorage.com/")[1]
      .replace(new RegExp(`^${BUCKET}/`), "")
    return `${PUB_URL}/${path}`
  }

  return u
}

export async function GET() {
  try {
    let posts: any[] = []

    // 1. data/posts.json
    try {
      const res = await R2.send(new GetObjectCommand({ Bucket: BUCKET, Key: "data/posts.json" }))
      const text = await res.Body?.transformToString()
      if (text) posts = JSON.parse(text)
    } catch {}

    // 2. List real R2 files
    const listRes = await R2.send(new ListObjectsV2Command({
      Bucket: BUCKET,
      Prefix: "posts/",
      MaxKeys: 500
    }))

    const r2Files = (listRes.Contents || [])
      .filter(f => f.Key && !f.Key.endsWith('/') && !f.Key.includes('posts.json'))
      .filter(f => f.Key!.match(/\.(jpg|jpeg|png|webp|mp4|mov)$/i))
      .filter(f => {
        const k = f.Key!.toLowerCase()
        if (k.includes('blouse')) return false
        if (k.includes('backside')) return false
        if (k.includes('pinterest')) return false
        return true
      })
      .map(f => {
        const exists = posts.find((p: any) =>
          p.imageUrl?.includes(f.Key!) || p.image_url?.includes(f.Key!)
        )
        if (exists) return null

        const key = f.Key!
        const isReel = /\.(mp4|mov)$/i.test(key) // FIX 3: .mov too

        return {
          id: key,
          imageUrl: `${PUB_URL}/${key}`,
          image_url: `${PUB_URL}/${key}`,
          url: `${PUB_URL}/${key}`,
          r2Url: `${PUB_URL}/${key}`,
          caption: `ChitPix 2026 🔥 #chitpix`,
          username: "knmahesh",
          likes: 0,   // FIX 4: no random likes
          views: 0,
          type: isReel ? 'reel' : 'post',
          p_type: isReel ? 'reel' : 'post',
          category: "For You",
          created_at: f.LastModified?.toISOString() || new Date().toISOString(),
          size: f.Size
        }
      })
      .filter(Boolean)

    // Merge json + R2 files
    const merged = [
      ...posts.filter((p: any) => {
        const cap = (p.caption || '').toLowerCase()
        if (cap.includes('blouse')) return false
        if (cap.includes('backside')) return false
        return p.type !== 'story' && !p.image_url?.includes('/stories/')
      }),
      ...r2Files
    ]

    merged.sort((a: any, b: any) =>
      new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    )

    // FIX 5: normalize all media URLs
    const clean = merged.map((p: any) => ({
      ...p,
      image_url: normalizeUrl(p.image_url),
      imageUrl: normalizeUrl(p.imageUrl),
      url: normalizeUrl(p.url),
      image: normalizeUrl(p.image),
      video: normalizeUrl(p.video),
      video_url: normalizeUrl(p.video_url),
      r2Url: normalizeUrl(p.r2Url),
    }))

    return NextResponse.json(clean, {
      headers: { 'Cache-Control': 'no-store, no-cache, must-revalidate' }
    })

  } catch (e: any) {
    console.error("R2 Error", e)
    return NextResponse.json([], { status: 200 })
  }
}
