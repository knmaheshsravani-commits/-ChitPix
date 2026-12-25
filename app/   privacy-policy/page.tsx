import Link from "next/link"

export default function PrivacyPolicyPage() {
  return (
    <main className="mx-auto min-h-screen max-w-[600px] bg-white px-5 py-6 text-[#262626]">
      <Link href="/" className="text-sm font-semibold text-[#0095F6]">
        Back
      </Link>

      <h1 className="mt-4 text-2xl font-bold">Privacy Policy</h1>
      <p className="mt-1 text-xs text-gray-500">Last updated: December 2026</p>

      <div className="mt-6 space-y-5 text-sm leading-6">
        <section>
          <h2 className="font-bold">1. Information we collect</h2>
          <p>
            Account details (email, username, name), profile details (photo, bio,
            link), content you post (photos, videos, captions, comments), and
            basic usage data needed to run the app.
          </p>
        </section>

        <section>
          <h2 className="font-bold">2. How we use information</h2>
          <p>
            To provide and improve ChitPix, show your content to others as per
            your privacy settings, send notifications you have enabled, and keep
            the app safe.
          </p>
        </section>

        <section>
          <h2 className="font-bold">3. Sharing</h2>
          <p>
            Public content is visible to everyone. We do not sell your personal
            data. We share data only with service providers needed to run ChitPix
            (hosting, database, storage) or when required by law.
          </p>
        </section>

        <section>
          <h2 className="font-bold">4. Your controls</h2>
          <p>
            You can edit your profile, change privacy settings, block or restrict
            accounts, mute content, and delete your account from Settings and
            privacy. Deleting your account removes your profile and content.
          </p>
        </section>

        <section>
          <h2 className="font-bold">5. Children</h2>
          <p>ChitPix is intended for users aged 13 and above.</p>
        </section>

        <section>
          <h2 className="font-bold">6. Contact</h2>
          <p>Questions ki: support@chitpix.com</p>
        </section>
      </div>
    </main>
  )
}
