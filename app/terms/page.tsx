import Link from "next/link"

export default function TermsPage() {
  return (
    <main className="mx-auto min-h-screen max-w-[600px] bg-white px-5 py-6 text-[#262626]">
      <Link href="/" className="text-sm font-semibold text-[#0095F6]">
        Back
      </Link>

      <h1 className="mt-4 text-2xl font-bold">Terms of Service</h1>
      <p className="mt-1 text-xs text-gray-500">Last updated: December 2026</p>

      <div className="mt-6 space-y-5 text-sm leading-6">
        <section>
          <h2 className="font-bold">1. Using ChitPix</h2>
          <p>
            You must be 13 or older and provide accurate account information. You
            are responsible for activity on your account.
          </p>
        </section>

        <section>
          <h2 className="font-bold">2. Your content</h2>
          <p>
            You own what you post. By posting, you give ChitPix permission to
            host and display it inside the app.
          </p>
        </section>

        <section>
          <h2 className="font-bold">3. Prohibited conduct</h2>
          <p>
            No harassment, hate speech, nudity or sexual content involving minors,
            violence, spam, impersonation, or illegal content.
          </p>
        </section>

        <section>
          <h2 className="font-bold">4. Reporting and blocking</h2>
          <p>
            You can report posts, reels, comments, and accounts, and block users
            at any time. We review reports and may remove content or accounts that
            break these terms.
          </p>
        </section>

        <section>
          <h2 className="font-bold">5. Termination</h2>
          <p>
            You can delete your account anytime from Settings and privacy. We may
            suspend accounts that violate these terms.
          </p>
        </section>

        <section>
          <h2 className="font-bold">6. Disclaimer</h2>
          <p>
            ChitPix is provided as is. We are not liable for user content or
            interactions between users.
          </p>
        </section>

        <section>
          <h2 className="font-bold">7. Contact</h2>
          <p>support@chitpix.com</p>
        </section>
      </div>
    </main>
  )
}
