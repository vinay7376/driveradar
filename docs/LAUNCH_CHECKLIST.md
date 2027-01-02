# DriveRadar — Phase 6 Beta Launch & Growth Playbook

Everything on the engineering side is **live and verified** on `https://driveradar-nine.vercel.app/`. Follow this checklist to complete owner account sign-offs and launch to your first 50 beta students.

---

## 1. Security & Live Auth Sign-Off (5 min)

- [ ] Open **Google Cloud Console → Google Auth Platform → Clients → DriveRadar Web**.
- [ ] Delete/rotate the old Client Secret (previously pasted in chat) and generate a new secret.
- [ ] Paste the new Client Secret into **Supabase Dashboard → `driveradar-mumbai` → Authentication → Providers → Google** and click **Save**.
- [ ] Add your test Gmail account under **Audience → Test users** (or click **Publish App** for public login).
- [ ] Test end-to-end on `https://driveradar-nine.vercel.app/login`:
  1. Click **Continue with Google** → verify redirect back to `/`.
  2. Open **Master Profile → Private Cloud Resume Vault** → upload a small `.pdf` resume.
  3. Refresh the page and verify the signed download link works.

---

## 2. Hands-Free Daily Job Alerts (Optional, 5 min)

Already wired in code (`POST /api/alerts/send` + `.github/workflows/daily-alerts.yml`, runs daily at **8:45 AM IST**):

- [ ] Add `CRON_SECRET` (any strong random string) to **both**:
  - **Vercel Project → Settings → Environment Variables** (`Production`)
  - **GitHub Repo → Settings → Secrets and variables → Actions**
- [ ] Choose one or both channels in **Vercel Environment Variables**:
  - **Telegram Channel:** `TELEGRAM_BOT_TOKEN` + `TELEGRAM_CHAT_ID` (e.g. `@your_channel`)
  - **Email Digest:** `RESEND_API_KEY` + `ALERT_TO_EMAIL` (+ optional `RESEND_FROM_EMAIL`)
- [ ] Trigger **GitHub → Actions → Daily Job Alerts → Run workflow** once to confirm HTTP 200 delivery.

---

## 3. Chrome Web Store Release (MV3 Extension)

- [ ] Run locally from repo root:
  ```bash
  pnpm extension:pack
  ```
- [ ] Upload `dist/driveradar-extension-mv3.zip` to the **Chrome Web Store Developer Dashboard**.
- [ ] Suggested short description:
  > *1-click autofill for Greenhouse, Lever, Ashby, Workday & Google Forms from your DriveRadar Master Profile. Never bypasses CAPTCHAs or auto-submits.*
- [ ] Privacy URL: `https://driveradar-nine.vercel.app/privacy`

---

## 4. First 50 Beta Students — Distribution Loop

### Daily WhatsApp / Telegram Routine (2 min/day)
1. Open `https://driveradar-nine.vercel.app/` → click **`Alerts / Digest`**.
2. Filter: `All Cities` (or target city like `Bengaluru` / `Remote`), `Last 24h`, channel **`WhatsApp`**.
3. Click **Copy Digest** or **Share on WhatsApp** and post in college/placement groups.

### Ready-to-Post College Launch Message
```text
Built DriveRadar — a free India-first job radar & AI resume tailor for B.Tech / CS freshers 🚀

What's live right now:
• 62 verified company ATS boards (no ghost jobs, no BPO traps)
• Real interactive India hiring map (Bengaluru, Noida/NCR, Pune, Hyderabad, Remote)
• Truthful AI Resume Tailor with side-by-side diff + ATS PDF export
• Hiring Email Analyzer (extracts OA/interview deadlines & reply drafts)
• 1-click Chrome autofill extension (beta)

Try it free (no signup needed to browse): https://driveradar-nine.vercel.app/
Browse companies: https://driveradar-nine.vercel.app/companies
```
