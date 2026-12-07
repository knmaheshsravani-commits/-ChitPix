"use client"

import { useCallback, useEffect, useState } from "react"
import { supabase } from "../../lib/supabase"

type NoteUser = {
  id: string
  username: string | null
  avatar_url: string | null
}

type Props = {
  myId: string
  people: NoteUser[]
}

export default function NotesRow({ myId, people }: Props) {
  const [me, setMe] = useState<NoteUser | null>(null)
  const [notes, setNotes] = useState<Record<string, string>>({})
  const [editing, setEditing] = useState(false)
  const [text, setText] = useState("")
  const [busy, setBusy] = useState(false)
  const [viewing, setViewing] = useState<{ user: NoteUser; content: string } | null>(null)

  const peopleKey = people.map((p) => p.id).join(",")

  const load = useCallback(async () => {
    if (!myId) return

    const ids = [myId, ...peopleKey.split(",").filter(Boolean)]
    const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString()

    const { data } = await supabase
      .from("user_notes")
      .select("user_id, content")
      .in("user_id", ids)
      .gte("created_at", since)

    const map: Record<string, string> = {}
    for (const row of data || []) {
      map[row.user_id] = row.content
    }
    setNotes(map)
  }, [myId, peopleKey])

  useEffect(() => {
    load()
  }, [load])

  useEffect(() => {
    if (!myId) return
    supabase
      .from("profiles")
      .select("id, username, avatar_url")
      .eq("id", myId)
      .maybeSingle()
      .then(({ data }) => {
        if (data) setMe(data as NoteUser)
      })
  }, [myId])

  const myNote = notes[myId] || ""

  const openEditor = () => {
    setText(myNote)
    setEditing(true)
  }

  const saveNote = async () => {
    const content = text.trim().slice(0, 60)
    if (!content || busy) return
    setBusy(true)
    const { error } = await supabase.from("user_notes").upsert(
      {
        user_id: myId,
        content,
        created_at: new Date().toISOString(),
      },
      { onConflict: "user_id" }
    )
    setBusy(false)
    if (error) {
      alert(error.message)
      return
    }
    setEditing(false)
    load()
  }

  const deleteNote = async () => {
    if (busy) return
    setBusy(true)
    const { error } = await supabase.from("user_notes").delete().eq("user_id", myId)
    setBusy(false)
    if (error) {
      alert(error.message)
      return
    }
    setEditing(false)
    load()
  }

  const othersWithNotes = people.filter((p) => notes[p.id])

  const Avatar = ({ user }: { user: NoteUser | null }) => (
    <div className="h-16 w-16 overflow-hidden rounded-full bg-gray-200 dark:bg-gray-800">
      {user?.avatar_url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={user.avatar_url} alt="" className="h-full w-full object-cover" />
      ) : (
        <div className="flex h-full w-full items-center justify-center text-xl">👤</div>
      )}
    </div>
  )

  return (
    <>
      <div className="flex gap-4 overflow-x-auto px-4 pb-1 pt-3">
        {/* MY NOTE */}
        <button
          type="button"
          onClick={openEditor}
          className="flex w-[72px] shrink-0 flex-col items-center"
        >
          <div className="mb-1 flex h-9 w-full items-end justify-center">
            <span className="max-w-full truncate rounded-2xl bg-gray-100 px-2 py-1 text-[11px] text-gray-600 shadow-sm dark:bg-gray-900 dark:text-gray-300">
              {myNote || "Note..."}
            </span>
          </div>
          <Avatar user={me} />
          <span className="mt-1 text-xs text-gray-500">Your note</span>
        </button>

        {/* OTHERS */}
        {othersWithNotes.map((p) => (
          <button
            type="button"
            key={p.id}
            onClick={() => setViewing({ user: p, content: notes[p.id] })}
            className="flex w-[72px] shrink-0 flex-col items-center"
          >
            <div className="mb-1 flex h-9 w-full items-end justify-center">
              <span className="max-w-full truncate rounded-2xl bg-gray-100 px-2 py-1 text-[11px] text-gray-800 shadow-sm dark:bg-gray-900 dark:text-gray-200">
                {notes[p.id]}
              </span>
            </div>
            <Avatar user={p} />
            <span className="mt-1 max-w-full truncate text-xs text-gray-500">
              {p.username || "User"}
            </span>
          </button>
        ))}
      </div>

      {/* EDIT MODAL */}
      {editing && (
        <div className="fixed inset-0 z-[300] flex items-end justify-center bg-black/60 sm:items-center">
          <div className="w-full max-w-[420px] rounded-t-3xl bg-white p-5 dark:bg-gray-950 sm:rounded-3xl">
            <div className="flex items-center justify-between">
              <button type="button" onClick={() => setEditing(false)} className="text-sm">
                Cancel
              </button>
              <h3 className="font-bold">New note</h3>
              <button
                type="button"
                onClick={saveNote}
                disabled={busy || !text.trim()}
                className="text-sm font-bold text-blue-600 disabled:opacity-40"
              >
                Share
              </button>
            </div>

            <textarea
              value={text}
              onChange={(e) => setText(e.target.value.slice(0, 60))}
              rows={3}
              autoFocus
              placeholder="Share a thought..."
              className="mt-4 w-full resize-none rounded-xl bg-gray-100 p-3 text-sm outline-none dark:bg-gray-900"
            />
            <p className="mt-1 text-right text-xs text-gray-400">{text.length}/60</p>
            <p className="mt-1 text-xs text-gray-500">
              Nee note 24 gantalu matrame kanipisthundi.
            </p>

            {myNote && (
              <button
                type="button"
                onClick={deleteNote}
                disabled={busy}
                className="mt-4 w-full rounded-xl bg-red-50 py-3 text-sm font-semibold text-red-600"
              >
                Delete note
              </button>
            )}
          </div>
        </div>
      )}

      {/* VIEW MODAL */}
      {viewing && (
        <div
          className="fixed inset-0 z-[300] flex items-center justify-center bg-black/60 p-5"
          onClick={() => setViewing(null)}
        >
          <div className="w-full max-w-[320px] rounded-3xl bg-white p-6 text-center dark:bg-gray-950">
            <div className="mx-auto w-fit">
              <Avatar user={viewing.user} />
            </div>
            <p className="mt-3 font-bold">{viewing.user.username || "User"}</p>
            <p className="mt-3 rounded-2xl bg-gray-100 p-3 text-sm dark:bg-gray-900">
              {viewing.content}
            </p>
          </div>
        </div>
      )}
    </>
  )
}
