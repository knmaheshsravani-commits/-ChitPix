"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import StoryComposer from "../../components/StoryComposer"
import { supabase } from "../../../lib/supabase"
export default function StoryCreatePage() {
  const router = useRouter()
  const [isSaving, setIsSaving] = useState(false)
  const [errorMessage, setErrorMessage] = useState("")

  const uploadToR2 = async (file: File): Promise<string> => {
    const response = await fetch("/api/r2-presign", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        fileName: file.name,
        contentType: file.type,
      }),
    })

    if (!response.ok) {
      throw new Error("Could not create upload link.")
    }

    const data = await response.json()

    if (!data.uploadUrl) {
      throw new Error("Upload URL is missing.")
    }

    const uploadResponse = await fetch(data.uploadUrl, {
      method: "PUT",
      headers: { "Content-Type": file.type },
      body: file,
    })

    if (!uploadResponse.ok) {
      throw new Error("Media upload to storage failed.")
    }

    return data.publicUrl
  }

        const handlePublish = async (file: File, audience: string) => {
    setIsSaving(true)
    setErrorMessage("")

    try {
      const {
        data: { user },
      } = await supabase.auth.getUser()

      if (!user) {
        throw new Error("Please login first.")
      }

      const mediaUrl = await uploadToR2(file)
      const isVideo = file.type.startsWith("video")

      const response = await fetch("/api/stories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          user_id: user.id,
          image_url: isVideo ? "" : mediaUrl,
          video_url: isVideo ? mediaUrl : "",
          caption: "",
          audience,
        }),
      })

      if (!response.ok) {
        const data = await response.json().catch(() => ({}))
        throw new Error(data?.error || "Story save failed.")
      }

      router.push("/")
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "Story upload failed."
      )
      setIsSaving(false)
    }
    }

  return (
    <>
      <StoryComposer
        onClose={() => router.back()}
        onPublish={handlePublish}
      />

      {isSaving && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/70 text-white">
          <p className="text-sm font-semibold">Sharing your story...</p>
        </div>
      )}

      {errorMessage && (
        <div className="fixed bottom-6 left-1/2 z-[200] -translate-x-1/2 rounded-lg bg-red-600 px-4 py-2 text-sm text-white">
          {errorMessage}
        </div>
      )}
    </>
  )
}
