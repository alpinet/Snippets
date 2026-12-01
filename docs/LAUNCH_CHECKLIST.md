# Launch checklist

Everything that has to be true before Snippets goes on the App Store. Step-by-step instructions for the
accounts, backend and store forms are in [STORE_RELEASE.md](STORE_RELEASE.md); this is the list to tick off.

**Who:** 🧑 = only you can do it (accounts, money, decisions, legal) · 🤖 = code work Claude can do · 🧪 = needs a real device or build.

---

## 1. Decisions to make first
These block other steps, so settle them early.

- [ ] 🧑 **Bundle ID.** Replace the placeholder `com.snippets.app` in `app.config.ts` with one you own (e.g. `com.yourname.snippets`). It can't change after release.
- [ ] 🧑 **Store name.** "Snippets" is almost certainly taken on the App Store. Pick a store name with a fallback ("Snippets: Weekly Moments"…). The home-screen name can stay "Snippets".
- [ ] 🧑 **Seller name.** Publish as yourself or as a company (LLC). The seller name shows on the store page, and a company account needs a D-U-N-S number, which takes days to weeks.
- [ ] 🧑 **Domain** for the website: privacy policy, terms, support, and invite/profile links.
- [ ] 🧑 **Price.** Free at launch? (No in-app purchases are built.)
- [ ] 🧑 **EU distribution.** Apple requires a Digital Services Act "trader" declaration to sell in the EU. Traders must publish an address, phone and email on the store page. Decide whether you're a trader, or leave the EU out at first.

## 2. Accounts and costs
- [ ] 🧑 Apple Developer Program: $99/year.
- [ ] 🧑 Expo / EAS account: free tier is enough to start.
- [ ] 🧑 Supabase project. **Use the Pro plan ($25/mo) for launch.** Free projects pause after a week of inactivity and have no daily backups, which isn't safe for people's journals.
- [ ] 🧑 Domain and static hosting: Netlify, Cloudflare Pages or Vercel, all free.
- [ ] 🧑 Sentry for crash reports: free tier.
- [ ] 🧑 Support inbox `snippetsapp.support@gmail.com`: make sure someone checks it daily.
- [ ] 🧑 Google Play Console ($25), only if you launch on Android too. New personal accounts need a 14-day closed test with 12+ testers first.

## 3. Backend (Supabase)
- [ ] 🧑🤖 Create the project and run `supabase db push`. **The SQL migrations have never been run against a real Postgres database**; they've only been exercised through the in-app demo backend. Expect to fix something here.
- [ ] 🧑 Enable `pg_net` and `pg_cron`, and schedule the Sunday reminder job.
- [ ] 🧑 Deploy the `delete-account`, `apple-auth` and `health` functions, with their secrets (see OPERATIONS.md).
- [ ] 🧑 Auth providers: Sign in with Apple (Services ID, key), Google (OAuth client), and email with "Confirm email" on. Add the `auth-callback` redirect URLs.
- [ ] 🧑 Storage buckets exist and are private.
- [ ] 🤖🧪 **Row-level security test with two real accounts.** A stranger can't read your moments, a friend can't see a week before keeping their own, blocked people vanish, and "Just for me" moments never leave your account.
- [ ] 🧑 Email alert when a report is filed (database webhook on `reports`). Apple expects reports to be handled within 24 hours.
- [ ] 🧑 Test restoring a backup once, before you need it.

## 4. App work still to do
- [ ] 🤖 **Merge this work.** The `audit-fixes` branch has 36 local commits that aren't pushed or merged anywhere. Push it and open a pull request into `prelaunch`/`main`.
- [ ] 🤖 **Profile links on the website.** Invite links (`/invite/…`) have a web landing page, but profile links (`/u/…`) don't yet. Add the page, the redirect and the universal-link path, and set `EXPO_PUBLIC_PROFILE_BASE_URL`. Until both base URLs are set, links only work for people who already have the app, and Messenger won't accept them.
- [ ] 🤖 **Export compliance.** Set `usesNonExemptEncryption: false` in `app.config.ts`, so App Store Connect stops asking at every upload.
- [ ] 🤖 **Privacy labels for crash reports.** Sentry sends crash data, so add "Crash Data" (app functionality, not linked to identity) to `ios.privacyManifests` and to the App Store privacy answers. The privacy policy already mentions it.
- [ ] 🤖 **Keep demo data out of release builds.** "My photos" (`assets/demo-mine`) is bundled when present on the build machine. EAS cloud builds come from git, so they're safe, but a local build would include your private photos. Add a guard so release builds never bundle that folder.
- [ ] 🤖 **Stale docs.** The pre-submission list in STORE_RELEASE.md still mentions the PDF export, which is now hidden. Either bring the export back or remove that code.
- [ ] 🤖 **Website legal pages.** Run `node site/build.mjs` to regenerate them from the new `docs/privacy-policy.md` and `docs/terms.md`, and put the support email in `site/support.html`.
- [ ] 🤖🧪 **Accessibility pass.** VoiceOver labels on the new screens (envelope, ring board, share popup), larger text sizes, and contrast on the pastel tiles.
- [ ] 🤖🧪 **Performance with a real library.** A year of full-size photos and a few videos: Lookback scroll, Calendar and the recap images.
- [ ] 🧑 **Decide on the locked tiles in Friends.** They're plain colours now. Real blurred previews would need the server to send low-res covers of locked weeks, which is a privacy trade-off.

## 5. Legal and policies
- [ ] 🧑 **Have the privacy policy and terms reviewed.** They're written in plain language and match how the app works, but they're not lawyer-reviewed. Add a governing-law / company line once you know the seller entity.
- [ ] 🧑 Host them at `https://<domain>/privacy` and `/terms`. App Store Connect requires a privacy policy URL.
- [ ] 🧑 A support URL that works (the `site/support.html` page).

## 6. App Store Connect listing
- [ ] 🧑 **Name and subtitle.** The subtitle has a 30-character limit, e.g. "A few moments from your week".
- [ ] 🧑🤖 **Description, keywords and promotional text.** Claude can draft these.
- [ ] 🧑🤖 **Screenshots.** You need the largest iPhone size Apple currently asks for. The demo data with your photos is a good source, and Claude can capture them from the simulator. iPad isn't needed (`supportsTablet: false`).
- [ ] 🧑 Category: Social Networking or Lifestyle.
- [ ] 🧑 **Age rating questionnaire.** User-generated content shared with friends, no public content.
- [ ] 🧑 **App Privacy answers**, matching the privacy manifest: email, name, photos/videos, other user content, product interaction and crash data. All of it is for app functionality and none is used for tracking.
- [ ] 🧑 Privacy policy URL, support URL, copyright line.
- [ ] 🧑🤖 **Review notes and demo account.** Run `supabase/seed/create-reviewer.mjs` the week you submit. Explain that sharing opens on Sundays and that friends' weeks unlock once you keep yours.

## 7. Testing on real phones (TestFlight)
- [ ] 🧪 **TestFlight with 5–10 friends for at least two Sundays,** so a full keep → unlock → react cycle happens for real.
- [ ] 🧪 Sign in with Apple, Google and email; email change and password change (new screens); sign out and back in.
- [ ] 🧪 **Delete account.** Everything is gone, and the app disappears from Settings → Apple ID → Sign in with Apple.
- [ ] 🧪 Push notifications: nudge, reply, "friend shared", and the Sunday 6 pm reminder.
- [ ] 🧪 **Sharing.** Invite and profile links through Messages, WhatsApp, Messenger and WeChat. Links open the app when it's installed and the web page when it isn't.
- [ ] 🧪 Photos and video on cellular, airplane mode mid-upload, and a phone with low storage.
- [ ] 🧪 **Safety.** Report a moment, block someone, see them in Blocked people, then unblock.
- [ ] 🧪 Share the monthly story cards to Instagram Stories and Messages.
- [ ] 🧪 Smallest supported iPhone (SE size) and the largest; text size turned up.

## 8. Launch week
- [ ] 🧑 Submit with **phased release** on, so it reaches users gradually over 7 days and can be paused.
- [ ] 🧑 Watch Sentry and the `reports` table daily, and reply to support emails.
- [ ] 🧑 Plan the first Sunday: the reminder goes out, so be around to fix things.
