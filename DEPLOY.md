# Deploying Rehued

## Platform: Cloudflare Pages (`*.pages.dev`)

### Build & Hosting Config
- **Framework preset**: Vite (React)
- **Build command**: `npm run build` (automatically runs `prebuild`: `node scripts/check-env.mjs` before `vite build`)
- **Build output directory**: `dist`
- **Root directory**: `/` (repository root)
- **Node version**: `20` or newer (`NODE_VERSION=20`)
- **Pages SPA & Headers**:
  - `wrangler.toml` (`name = "rehued"`, `pages_build_output_dir = "dist"`)
  - `public/_redirects` (`/* /index.html 200` SPA fallback)
  - `public/_headers` (long-lived `immutable` cache on `/assets/*`, `max-age=0, must-revalidate` on `/`, `/index.html`, `/sw.js`, and `/manifest.webmanifest`)

### Environment Variables (from `.env.example`)
Configure these in **Cloudflare Pages -> Settings -> Environment variables** (Production and, if needed, Preview):

| Variable | Required | Description |
| --- | --- | --- |
| `VITE_FIREBASE_API_KEY` | Yes for `npm run build` | Firebase Web API key |
| `VITE_FIREBASE_AUTH_DOMAIN` | Yes for `npm run build` | Firebase Auth domain (`<project>.firebaseapp.com`) |
| `VITE_FIREBASE_PROJECT_ID` | Yes for `npm run build` | Firebase project ID |
| `VITE_FIREBASE_STORAGE_BUCKET` | Yes for `npm run build` | Firebase storage bucket |
| `VITE_FIREBASE_MESSAGING_SENDER_ID` | Yes for `npm run build` | Firebase messaging sender ID |
| `VITE_FIREBASE_APP_ID` | Yes for `npm run build` | Firebase Web App ID |
| `VITE_SITE_URL` | After first deploy | Your assigned `https://<project>.pages.dev` URL (no trailing slash). When unset at build time, `<link rel="canonical">`, `og:url`, `sitemap.xml`, and the `robots.txt` `Sitemap:` line are omitted instead of inventing a domain; in-app share links fall back to `window.location.origin`. |

> [!NOTE]
> `npm run build` runs `check:env` first (`prebuild`) and fails if any `VITE_FIREBASE_*` variable listed in `.env.example` is missing. During local offline development without Firebase keys, `npm run dev` (and runtime code) runs in local-only offline mode automatically.

### Exact Deploy Steps (`*.pages.dev`)

1. **Create GitHub repository & verify locally**
   ```bash
   npm ci
   npm run check:env
   npm test
   npm run build
   ```
   (Ensure `.env.local` has your `VITE_FIREBASE_*` values for local builds — it is ignored by `.gitignore` and never committed.)

2. **Connect GitHub repo to Cloudflare Pages (first deploy)**
   - Go to **Cloudflare Dashboard -> Workers & Pages -> Create -> Pages -> Connect to Git**.
   - Select your GitHub repository.
   - Set **Build command** to `npm run build` and **Build output directory** to `dist`.
   - Add `NODE_VERSION` = `20` and all 6 `VITE_FIREBASE_*` variables under **Environment variables**. Leave `VITE_SITE_URL` empty on this first deploy if you do not know your `.pages.dev` subdomain yet.
   - Click **Save and Deploy**.

3. **Manual Step 1 after first deploy: set `VITE_SITE_URL` & redeploy**
   - Copy your assigned address after the first deploy succeeds (e.g. `https://rehued.pages.dev`).
   - Add `VITE_SITE_URL` = `https://<your-project>.pages.dev` (no trailing slash) in **Cloudflare Pages -> Settings -> Environment variables**.
   - Trigger a redeploy (**Deployments -> Retry deployment** or push a new commit) so canonical `<link>`, `og:url`, `robots.txt` `Sitemap:`, and `sitemap.xml` match your real URL.

4. **Manual Step 2: configure Firebase & Authorized domains**
   - In the Firebase Console, enable **Authentication -> Sign-in method -> Anonymous**.
   - Create **Firestore Database** in production mode.
   - Deploy security rules using Firebase CLI:
     ```bash
     firebase deploy --only firestore:rules
     ```
   - Open the Firebase Console Rules Playground and manually run through every valid and invalid test case in `firestore.rules.md` (no emulator test run was executed automatically here).
   - Under **Authentication -> Settings -> Authorized domains**, add `<your-project>.pages.dev` (plus any custom domain or Preview subdomain) so Anonymous Auth works on your deployed URL.

5. **Optional Wrangler CLI deploy**
   ```bash
   npx wrangler pages deploy dist --project-name=rehued
   ```
