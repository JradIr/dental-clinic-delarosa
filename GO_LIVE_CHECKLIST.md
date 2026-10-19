# Go-live checklist — Barnabas Dental

Use this when deploying **API (Render) + frontend (Vercel) + DB (Aiven)**.

**Repo for deploy:** `https://github.com/JradIr/dental-clinic-delarosa.git`  
**Canonical live API:** `https://dental-clinic-delarosa.onrender.com`  
**Do not use** `barnabas-api.onrender.com` for the frontend until its health shows `"database":"ok"`.

---

## Current audit snapshot

| Check | Result |
|-------|--------|
| Canonical API `dental-clinic-delarosa` | ✅ `"status":"ok"`, `"database":"ok"`, Cloudinary |
| Alternate API `barnabas-api` | ❌ 503 / unavailable — **do not point Vercel at it** |
| Frontend must use | `VITE_API_URL=/api` (Vercel proxies to dental-clinic-delarosa) |

### Canonical API health (`dental-clinic-delarosa.onrender.com`)

```json
{
  "status": "ok",
  "database": "ok",
  "media_storage": "cloudinary",
  "ocr": { "available": true },
  "debug": false
}
```

`barnabas-api` may still exist on Render, but treat it as offline until health matches the JSON above. One API only for the live site.

---

## 1. Aiven (database) — do first

- [ ] PostgreSQL service is **running**
- [ ] Copy **Service URI** and ensure it ends with `?sslmode=require` (equals sign, not hyphen)
- [ ] Enable **automated backups** (Backups tab)
- [ ] If the password was ever exposed: **rotate** it, then update Render

---

## 2. Render (API) — web service `dental-clinic-delarosa`

Use the **existing** service named `dental-clinic-delarosa` (the one that already reports database ok).

| Variable | Value shape |
|----------|-------------|
| `DATABASE_URL` | Aiven URI + `?sslmode=require` |
| `ALLOWED_HOSTS` | `dental-clinic-delarosa.onrender.com` (no `https://`) |
| `CORS_ALLOWED_ORIGINS` | `https://YOUR-APP.vercel.app` (no trailing slash) |
| `FRONTEND_URL` | `https://www.barnabasdental.com` (no trailing slash) |
| `CSRF_TRUSTED_ORIGINS` | Same as CORS (recommended) |
| `SECRET_KEY` | Keep the generated value; **reuse on all crons** |
| `CLOUDINARY_URL` | `cloudinary://…` (required for lasting GCash proofs / avatars) |
| `RESEND_API_KEY` | Recommended for email on Render |
| `DEFAULT_FROM_EMAIL` | `Barnabas Dental Clinic <noreply@barnabasdental.com>` |

- [ ] Env vars filled on **dental-clinic-delarosa**
- [ ] Manual Deploy succeeded when you change backend code
- [ ] Ignore `barnabas-api` for go-live until it is healthy

### Cron jobs (same repo blueprint)

For each cron (`expire-pencil`, `appointment-reminders`, `follow-up-reminders`):

- [ ] Same `DATABASE_URL` as the **dental-clinic-delarosa** web service
- [ ] Same `SECRET_KEY` as web
- [ ] Reminder crons: same `RESEND_API_KEY` and `DEFAULT_FROM_EMAIL` as the web service (not Gmail SMTP)

---

## 3. Vercel (frontend)

- [ ] Project **Root Directory** = `frontend`
- [ ] Env: `VITE_API_URL=/api` (same-origin; **not** `https://….onrender.com/api`)
- [ ] Remove any old onrender `VITE_API_URL` from the Vercel dashboard, then Redeploy
- [ ] `vercel.json` proxies `/api` → `dental-clinic-delarosa.onrender.com` + SPA rewrite
- [ ] Render `CORS_ALLOWED_ORIGINS` includes `https://barnabasdental.com` (and `www` if used)
- [ ] Browser Network: API calls go to `barnabasdental.com/api/...` only

---

## 4. First admin + clinic setup

If no staff user yet (Render Shell often missing on free tier):

```powershell
cd backend
# Temporarily in .env (do not commit):
# DEBUG=False
# DATABASE_URL=<aiven uri>?sslmode=require
# DB_SSL_REQUIRE=True
python manage.py createsuperuser
```

Run this from the `Dental-Clinic` repo (`backend/`), not from a parent folder. Render’s deploy already runs `migrate`, including `users.0022` (`last_active_at`) for the staff idle-session check.

Then in Django admin / app:

- [ ] Assign **Administrator** clinic role to the admin user
- [ ] Create receptionist (and dentist if needed) test accounts
- [ ] **System Settings → Payment**: GCash name + number (+ QR via Cloudinary)
- [ ] Confirm clinic hours / procedures look right

Unset remote `DATABASE_URL` when back to local Postgres.

---

## 5. Smoke test (after deploy)

1. [ ] `GET https://dental-clinic-delarosa.onrender.com/api/health/` → `"status":"ok"`, `"database":"ok"`, prefer `"media_storage":"cloudinary"`
2. [ ] Open Vercel site → homepage loads
3. [ ] Browser Network: API calls go to `barnabasdental.com/api/...` (not `onrender.com`)
4. [ ] Patient register / login
5. [ ] Book → GCash proof upload → staff **Payment Verifications** approve
6. [ ] Staff login portals: `/admin`, `/receptionist`, `/dentist` (not patient `/login` for staff)
7. [ ] Admin → **System Settings → Backups** explains daily Aiven snapshots (no “Backup now” button)
8. [ ] Second staff login on an open account shows “This account is currently in use”; closing the other tab or logging out allows sign-in. An open tab stays signed in. If the other tab is already gone, a new login works after about 15 minutes with no heartbeat. Patient login is not limited to one device.

PowerShell health check:

```powershell
curl.exe -s --max-time 60 "https://dental-clinic-delarosa.onrender.com/api/health/"
curl.exe -s -o NUL -w "admin:%{http_code}`n" --max-time 60 "https://dental-clinic-delarosa.onrender.com/admin/login/"
```

---

## 6. Common failures

| Symptom | Fix |
|---------|-----|
| Build fails on migrate | `DATABASE_URL` missing/typo (`sslmode=require`) |
| CORS errors | Origin must **exactly** match Vercel URL |
| Frontend hits wrong host | Fix `VITE_API_URL` + redeploy |
| Uploads disappear after redeploy | Set `CLOUDINARY_URL` |
| First request very slow | Free Render cold start — wait & retry |
| Staff UI forbidden | Need clinic **role**, not only `createsuperuser` |
| Staff login: “currently in use” | Account is still open. Close the other staff tab or log out. An open tab stays signed in. If that tab is already gone, wait about 15 minutes with no heartbeat. Needs migration `0022_user_last_active_at` (runs on Render deploy). |

---

## Deploy order (short)

1. Aiven running + URI ready  
2. Render env vars → deploy API  
3. Cron env synced  
4. Vercel `VITE_API_URL` → deploy frontend  
5. Admin user + GCash settings  
6. Smoke tests above  

Full reference: [DEPLOYMENT.md](./DEPLOYMENT.md) · [DEFENSE_CHECKLIST.md](./DEFENSE_CHECKLIST.md)
