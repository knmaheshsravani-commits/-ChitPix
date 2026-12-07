"use client"

import { useState } from "react"
import { supabase } from "../../lib/supabase"

type Props = {
  message: any
  mine: boolean
  myId: string
  chats: any[]
  onClose: () => void
  onReply: (message: any) => void
  onEdit: (message: any) => void
  onDelete: (message: any) => void
  onReact: (emoji: string) => void
}

const QUICK_EMOJIS = ["❤️", "😂", "🔥", "👍", "😮", "🙏"]

export default function MessageActionSheet({
  message,
  mine,
  myId,
  chats,
  onClose,
  onReply,
  onEdit,
  onDelete,
  onReact,
}: Props) {
  const [view, setView] = useState<"menu" | "forward">("menu")
  const [sent, setSent] = useState<string[]>([])
  const [search, setSearch] = useState("")
  const [info, setInfo] = useState("")

  const deleted = !!message.deleted_at

  const copyText = async () => {
    try {
      await navigator.clipboard.writeText(message.content || "")
      setInfo("Copied")
      setTimeout(onClose, 600)
    } catch {
      setInfo("Copy avvaledu")
    }
  }

  const report = async () => {
    const { error } = await supabase.from("app_reports").insert({
      user_id: myId,
      category: "Message report",
      message: `Reported message ${message.id} (conversation ${message.conversation_id})`,
    })
    setInfo(error ? error.message : "Report pampaboyindi")
    if (!error) setTimeout(onClose, 800)
  }

  const forwardTo = async (chat: any) => {
    if (sent.includes(chat.conversation_id)) return
    setSent((prev) => [...prev, chat.conversation_id])

    const { error } = await supabase.from("messages").insert({
      conversation_id: chat.conversation_id,
      sender_id: myId,
      content: message.content,
      message_type: message.message_type,
      media_url: message.media_url,
      metadata: { ...(message.metadata || {}), forwarded: true },
    })

    if (error) {
      setSent((prev) => prev.filter((id) => id !== chat.conversation_id))
      setInfo(error.message)
      return
    }

    await supabase
      .from("conversations")
      .update({ updated_at: new Date().toISOString() })
      .eq("id", chat.conversation_id)
  }

  const chatName = (c: any) => c.group_name || c.user?.username || "User"
  const chatAvatar = (c: any) => c.group_avatar_url || c.user?.avatar_url || ""

  const filteredChats = chats.filter((c) =>
    chatName(c).toLowerCase().includes(search.toLowerCase())
  )

  const Row = ({
    label,
    onClick,
    danger,
  }: {
    label: string
    onClick: () => void
    danger?: boolean
  }) => (
    <button
      type="button"
      onClick={onClick}
      className={`w-full border-b border-gray-100 px-5 py-4 text-left text-[15px] dark:border-gray-900 ${
        danger ? "text-red-600" : ""
      }`}
    >
      {label}
    </button>
  )

  return (
    <div
      className="fixed inset-0 z-[400] flex items-end justify-center bg-black/50"
      onClick={onClose}
    >
      <div
        className="max-h-[80vh] w-full max-w-[500px] overflow-y-auto rounded-t-3xl bg-white pb-6 dark:bg-gray-950"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto my-3 h-1 w-10 rounded-full bg-gray-300" />

        {info && (
          <p className="px-5 pb-2 text-center text-sm text-green-600">{info}</p>
        )}

        {view === "menu" ? (
          <>
            {!deleted && (
              <div className="flex justify-around px-4 pb-3">
                {QUICK_EMOJIS.map((emoji) => (
                  <button
                    type="button"
                    key={emoji}
                    onClick={() => {
                      onReact(emoji)
                      onClose()
                    }}
                    className="text-3xl active:scale-125"
                  >
                    {emoji}
                  </button>
                ))}
              </div>
            )}

            {!deleted && (
              <>
                <Row
                  label="Reply"
                  onClick={() => {
                    onReply(message)
                    onClose()
                  }}
                />

                {message.content && <Row label="Copy" onClick={copyText} />}

                <Row label="Forward" onClick={() => setView("forward")} />

                {mine && message.message_type === "text" && (
                  <Row
                    label="Edit"
                    onClick={() => {
                      onEdit(message)
                      onClose()
                    }}
                  />
                )}

                {mine ? (
                  <Row
                    label="Unsend"
                    danger
                    onClick={() => {
                      onDelete(message)
                      onClose()
                    }}
                  />
                ) : (
                  <Row label="Report" danger onClick={report} />
                )}
              </>
            )}

            <Row label="Cancel" onClick={onClose} />
          </>
        ) : (
          <div>
            <div className="flex items-center gap-3 px-5 pb-3">
              <button type="button" onClick={() => setView("menu")} className="text-xl">
                ←
              </button>
              <h3 className="font-bold">Forward to</h3>
            </div>

            <div className="px-5 pb-3">
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search"
                className="w-full rounded-full bg-gray-100 px-4 py-3 text-sm outline-none dark:bg-gray-900"
              />
            </div>

            {filteredChats.map((c) => {
              const done = sent.includes(c.conversation_id)
              return (
                <div key={c.conversation_id} className="flex items-center gap-3 px-5 py-2">
                  <div className="h-11 w-11 shrink-0 overflow-hidden rounded-full bg-gray-200 dark:bg-gray-800">
                    {chatAvatar(c) ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={chatAvatar(c)} alt="" className="h-full w-full object-cover" />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center">
                        {c.conversation_type === "group" ? "👥" : "👤"}
                      </div>
                    )}
                  </div>
                  <p className="min-w-0 flex-1 truncate font-medium">{chatName(c)}</p>
                  <button
                    type="button"
                    onClick={() => forwardTo(c)}
                    disabled={done}
                    className={`rounded-lg px-4 py-2 text-sm font-semibold ${
                      done
                        ? "bg-gray-100 text-gray-500 dark:bg-gray-900"
                        : "bg-blue-600 text-white"
                    }`}
                  >
                    {done ? "Sent" : "Send"}
                  </button>
                </div>
              )
            })}

            {filteredChats.length === 0 && (
              <p className="py-8 text-center text-sm text-gray-500">No chats</p>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
