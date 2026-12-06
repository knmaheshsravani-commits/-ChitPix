"use client"

import { useCallback, useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { Check } from "lucide-react"
import { supabase } from "../../lib/supabase"

// Ee labels settings menu lo click chesinappudu ee component chupisthundi
export const EXTRA_SECTIONS = [
  "Tags and mentions",
  "Sharing and reuse",
  "Blocked accounts",
  "Restricted accounts",
  "Content preferences",
  "Like and share counts",
  "Muted accounts",
  "Accessibility",
  "Downloads",
  "Help",
  "About ChitPix",
  "Report a problem",
  "Delete account",
]

// TODO: nee real support email ikkada pettu
const SUPPORT_EMAIL = "support@chitpix.com"
const APP_VERSION = "1.0.0"

type Props = {
  section: string
  userId: string
  userSettings: any
  saveUserSettings: (updated: any) => void | Promise<void>
  setNotice: (message: string) => void
}

// ---------- small UI helpers ----------

function Switch({ on, onClick }: { on: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      onClick={onClick}
      className={`h-7 w-12 shrink-0 rounded-full p-1 ${
        on ? "bg-blue-600" : "bg-gray-300"
      }`}
    >
      <span
        className={`block h-5 w-5 rounded-full bg-white transition-transform ${
          on ? "translate-x-5" : "translate-x-0"
        }`}
      />
    </button>
  )
}

type ToggleItem = { key: string; title: string; desc: string; def: boolean }

function ToggleList({
  items,
  userSettings,
  saveUserSettings,
}: {
  items: ToggleItem[]
  userSettings: any
  saveUserSettings: Props["saveUserSettings"]
}) {
  return (
    <div className="divide-y divide-gray-100">
      {items.map((item) => {
        const on = userSettings[item.key] ?? item.def
        return (
          <div key={item.key} className="flex items-center gap-3 py-4">
            <div className="flex-1">
              <p className="font-semibold">{item.title}</p>
              <p className="text-xs text-gray-500">{item.desc}</p>
            </div>
            <Switch
              on={!!on}
              onClick={() => saveUserSettings({ [item.key]: !on })}
            />
          </div>
        )
      })}
    </div>
  )
}

function OptionList({
  title,
  settingKey,
  options,
  def,
  userSettings,
  saveUserSettings,
}: {
  title: string
  settingKey: string
  options: { value: string; label: string }[]
  def: string
  userSettings: any
  saveUserSettings: Props["saveUserSettings"]
}) {
  const current = userSettings[settingKey] ?? def
  return (
    <div className="mb-2">
      <h3 className="mb-1 font-bold">{title}</h3>
      {options.map((o) => (
        <button
          type="button"
          key={o.value}
          onClick={() => saveUserSettings({ [settingKey]: o.value })}
          className="flex w-full items-center justify-between border-b py-4 text-left text-sm"
        >
          {o.label}
          {current === o.value && (
            <Check size={20} className="text-blue-600" />
          )}
        </button>
      ))}
    </div>
  )
}

// ---------- Blocked / Muted / Restricted ----------

function PeopleList({
  kind,
  title,
  emptyText,
  addLabel,
  userId,
  setNotice,
}: {
  kind: "block" | "mute" | "restrict"
  title: string
  emptyText: string
  addLabel: string
  userId: string
  setNotice: (m: string) => void
}) {
  const [rows, setRows] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [username, setUsername] = useState("")
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    if (!userId) return
    setLoading(true)
    const { data, error } = await supabase
      .from("user_blocks")
      .select("id, target_id")
      .eq("user_id", userId)
      .eq("kind", kind)
      .order("created_at", { ascending: false })

    if (error) {
      setNotice(error.message)
      setLoading(false)
      return
    }

    const ids = (data || []).map((r: any) => r.target_id)
    let profiles: any[] = []
    if (ids.length) {
      const res = await supabase
        .from("profiles")
        .select("id, username, avatar_url")
        .in("id", ids)
      profiles = res.data || []
    }

    setRows(
      (data || []).map((r: any) => ({
        ...r,
        profile: profiles.find((p) => p.id === r.target_id) || null,
      }))
    )
    setLoading(false)
  }, [userId, kind, setNotice])

  useEffect(() => {
    load()
  }, [load])

  const add = async () => {
    const name = username.trim().replace(/^@/, "")
    if (!name || busy) return
    setBusy(true)

    const { data: target } = await supabase
      .from("profiles")
      .select("id, username")
      .ilike("username", name)
      .limit(1)
      .maybeSingle()

    if (!target) {
      setNotice("User dorakaledu. Username check cheyyi.")
      setBusy(false)
      return
    }
    if (target.id === userId) {
      setNotice("Nuvvu ninnu add cheyyalevu.")
      setBusy(false)
      return
    }

    const { error } = await supabase
      .from("user_blocks")
      .upsert(
        { user_id: userId, target_id: target.id, kind },
        { onConflict: "user_id,target_id,kind", ignoreDuplicates: true }
      )

    if (error) setNotice(error.message)
    else {
      setUsername("")
      setNotice(`${target.username} added`)
      await load()
    }
    setBusy(false)
  }

  const remove = async (id: string) => {
    const { error } = await supabase.from("user_blocks").delete().eq("id", id)
    if (error) setNotice(error.message)
    else setRows((prev) => prev.filter((r) => r.id !== id))
  }

  return (
    <div className="p-4">
      <h3 className="font-bold">{title}</h3>

      <div className="mt-3 flex gap-2">
        <input
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          placeholder="Username"
          autoCapitalize="none"
          className="flex-1 rounded-lg bg-gray-100 px-3 py-3 text-sm outline-none"
        />
        <button
          type="button"
          onClick={add}
          disabled={busy || !username.trim()}
          className="rounded-lg bg-blue-600 px-4 text-sm font-semibold text-white disabled:opacity-50"
        >
          {addLabel}
        </button>
      </div>

      <div className="mt-4 divide-y divide-gray-100">
        {loading ? (
          <p className="py-6 text-center text-sm text-gray-500">Loading...</p>
        ) : rows.length === 0 ? (
          <p className="py-6 text-center text-sm text-gray-500">{emptyText}</p>
        ) : (
          rows.map((r) => (
            <div key={r.id} className="flex items-center gap-3 py-3">
              <div className="h-11 w-11 overflow-hidden rounded-full bg-gray-200">
                {r.profile?.avatar_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={r.profile.avatar_url}
                    alt=""
                    className="h-full w-full object-cover"
                  />
                ) : null}
              </div>
              <p className="flex-1 truncate text-sm font-semibold">
                {r.profile?.username || "ChitPix member"}
              </p>
              <button
                type="button"
                onClick={() => remove(r.id)}
                className="rounded-lg bg-gray-100 px-4 py-2 text-sm font-semibold"
              >
                Remove
              </button>
            </div>
          ))
        )}
      </div>
      </div>
  )
}
// ---------- Report a problem ----------

function ReportProblem({
  userId,
  setNotice,
}: {
  userId: string
  setNotice: (m: string) => void
}) {
  const [category, setCategory] = useState("Bug")
  const [message, setMessage] = useState("")
  const [busy, setBusy] = useState(false)

  const submit = async () => {
    if (!message.trim() || busy || !userId) return
    setBusy(true)
    const { error } = await supabase
      .from("app_reports")
      .insert({ user_id: userId, category, message: message.trim() })
    if (error) setNotice(error.message)
    else {
      setMessage("")
      setNotice("Report pampaboyindi. Thanks!")
    }
    setBusy(false)
  }

  return (
    <div className="p-4">
      <h3 className="font-bold">Report a problem</h3>
      <p className="mt-1 text-sm text-gray-500">
        Em problem vachindo cheppu, memu chustham.
      </p>

      <div className="mt-4 flex flex-wrap gap-2">
        {["Bug", "Abuse or spam", "Account", "Other"].map((c) => (
          <button
            type="button"
            key={c}
            onClick={() => setCategory(c)}
            className={`rounded-full px-4 py-2 text-sm ${
              category === c ? "bg-blue-600 text-white" : "bg-gray-100"
            }`}
          >
            {c}
          </button>
        ))}
      </div>

      <textarea
        value={message}
        onChange={(e) => setMessage(e.target.value)}
        rows={6}
        maxLength={1000}
        placeholder="Describe the problem..."
        className="mt-4 w-full rounded-lg bg-gray-100 p-3 text-sm outline-none"
      />

      <button
        type="button"
        onClick={submit}
        disabled={busy || !message.trim()}
        className="mt-3 w-full rounded-lg bg-blue-600 py-3 text-sm font-semibold text-white disabled:opacity-50"
      >
        {busy ? "Sending..." : "Send report"}
      </button>
    </div>
  )
}

// ---------- Help ----------

function Help() {
  const faqs = [
    ["Password ela marchali?", "Settings → Security → Change or reset password."],
    ["Okarini ela block cheyyali?", "Settings → Blocked accounts lo username ichi Block nokku."],
    ["Account ela delete cheyyali?", "Settings → Delete account. Idi permanent."],
    ["Call work avvatledu", "Mic / camera permission ichava check cheyyi, internet check cheyyi."],
  ]
  return (
    <div className="p-4">
      <h3 className="font-bold">Help</h3>
      <div className="mt-3 divide-y divide-gray-100">
        {faqs.map(([q, a]) => (
          <details key={q} className="py-3">
            <summary className="cursor-pointer text-sm font-semibold">{q}</summary>
            <p className="mt-2 text-sm text-gray-600">{a}</p>
          </details>
        ))}
      </div>
      <a
        href={`mailto:${SUPPORT_EMAIL}`}
        className="mt-5 block w-full rounded-lg bg-gray-100 py-3 text-center text-sm font-semibold"
      >
        Contact support
      </a>
    </div>
  )
}

// ---------- About ----------

function About() {
  const router = useRouter()
  const links: [string, string][] = [
    ["Privacy Policy", "/privacy-policy"],
    ["Terms of Service", "/terms"],
    ["Account deletion info", "/delete-account"],
  ]
  return (
    <div className="p-4">
      <h3 className="font-bold">ChitPix</h3>
      <p className="mt-1 text-sm text-gray-500">Version {APP_VERSION}</p>
      <div className="mt-4 divide-y divide-gray-100">
        {links.map(([label, href]) => (
          <button
            type="button"
            key={href}
            onClick={() => router.push(href)}
            className="w-full py-4 text-left text-sm font-medium"
          >
            {label}
          </button>
        ))}
        <a
          href={`mailto:${SUPPORT_EMAIL}`}
          className="block py-4 text-sm font-medium"
        >
          {SUPPORT_EMAIL}
        </a>
      </div>
    </div>
  )
}

// ---------- Delete account ----------

function DeleteAccount({ setNotice }: { setNotice: (m: string) => void }) {
  const router = useRouter()
  const [text, setText] = useState("")
  const [busy, setBusy] = useState(false)

  const remove = async () => {
    if (text !== "DELETE" || busy) return
    setBusy(true)
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession()
      if (!session?.access_token) throw new Error("Please login again.")

      const res = await fetch("/api/account/delete", {
        method: "POST",
        headers: { Authorization: `Bearer ${session.access_token}` },
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error || "Delete avvaledu.")

      await supabase.auth.signOut()
      router.push("/login")
    } catch (err: any) {
      setNotice(err?.message || "Delete avvaledu.")
      setBusy(false)
    }
  }

  return (
    <div className="p-4">
      <h3 className="font-bold text-red-600">Delete account</h3>
      <p className="mt-2 text-sm text-gray-600">
        Nee account, posts, reels, messages, followers anni permanent ga
        delete avthayi. Malli recover cheyyalem.
      </p>

      <p className="mt-5 text-sm">
        Confirm cheyyadaniki <b>DELETE</b> ani type cheyyi:
      </p>
      <input
        value={text}
        onChange={(e) => setText(e.target.value)}
        autoCapitalize="characters"
        className="mt-2 w-full rounded-lg bg-gray-100 px-3 py-3 text-sm outline-none"
      />

      <button
        type="button"
        onClick={remove}
        disabled={text !== "DELETE" || busy}
        className="mt-4 w-full rounded-lg bg-red-600 py-3 text-sm font-semibold text-white disabled:opacity-40"
      >
        {busy ? "Deleting..." : "Delete my account"}
      </button>
    </div>
  )
}

// ---------- Main ----------

export default function SettingsExtras({
  section,
  userId,
  userSettings,
  saveUserSettings,
  setNotice,
}: Props) {
  const common = { userSettings, saveUserSettings }

  switch (section) {
    case "Blocked accounts":
      return (
        <PeopleList
          kind="block"
          title="Blocked accounts"
          emptyText="Evarini block cheyaledu."
          addLabel="Block"
          userId={userId}
          setNotice={setNotice}
        />
      )
    case "Restricted accounts":
      return (
        <PeopleList
          kind="restrict"
          title="Restricted accounts"
          emptyText="Evarini restrict cheyaledu."
          addLabel="Restrict"
          userId={userId}
          setNotice={setNotice}
        />
      )
    case "Muted accounts":
      return (
        <PeopleList
          kind="mute"
          title="Muted accounts"
          emptyText="Evarini mute cheyaledu."
          addLabel="Mute"
          userId={userId}
          setNotice={setNotice}
        />
      )

    case "Tags and mentions":
      return (
        <div className="p-4">
          <OptionList
            title="Who can tag or mention you"
            settingKey="allowTagsFrom"
            def="everyone"
            options={[
              { value: "everyone", label: "Everyone" },
              { value: "following", label: "People you follow" },
              { value: "none", label: "No one" },
            ]}
            {...common}
          />
        </div>
      )

    case "Sharing and reuse":
      return (
        <div className="p-4">
          <ToggleList
            items={[
              { key: "allowPostShares", title: "Allow sharing of my posts", desc: "Others can share your posts in messages.", def: true },
              { key: "allowReelReuse", title: "Allow reuse of my reels", desc: "Others can use your reels in their content.", def: true },
            ]}
            {...common}
          />
        </div>
      )

    case "Content preferences":
      return (
        <div className="p-4">
          <OptionList
            title="Sensitive content"
            settingKey="sensitiveContent"
            def="standard"
            options={[
              { value: "limit", label: "Limit (see less)" },
              { value: "standard", label: "Standard" },
            ]}
            {...common}
          />
          <ToggleList
            items={[
              { key: "autoplayVideos", title: "Autoplay videos", desc: "Reels and videos play automatically.", def: true },
            ]}
            {...common}
          />
        </div>
      )

    case "Like and share counts":
      return (
        <div className="p-4">
          <ToggleList
            items={[
              { key: "hideLikeCounts", title: "Hide like counts", desc: "Like counts hide avthayi nee posts meeda.", def: false },
            ]}
            {...common}
          />
        </div>
      )

    case "Accessibility":
      return (
        <div className="p-4">
          <ToggleList
            items={[
              { key: "reduceMotion", title: "Reduce motion", desc: "Animations thaggisthundi.", def: false },
              { key: "largeText", title: "Larger text", desc: "Text size peruguthundi.", def: false },
            ]}
            {...common}
          />
        </div>
      )

    case "Downloads":
      return (
        <div className="p-4">
          <ToggleList
            items={[
              { key: "allowDownloads", title: "Allow downloads", desc: "Others nee posts download cheyochu.", def: true },
              { key: "saveOriginalPhotos", title: "Save original photos", desc: "Upload chesina photos original quality lo save.", def: false },
            ]}
            {...common}
          />
        </div>
      )

    case "Help":
      return <Help />
    case "About ChitPix":
      return <About />
    case "Report a problem":
      return <ReportProblem userId={userId} setNotice={setNotice} />
    case "Delete account":
      return <DeleteAccount setNotice={setNotice} />
    default:
      return null
  }
            }
