# Go-live checklist — Barnabas Dental

Use this when deploying **API (Render) + frontend (Vercel) + DB (Aiven)**.

**Repo for deploy:** `dentalClinicDash` → `https://github.com/juneabayabay/Dental-Clinic.git`  
**Local branch:** `main` @ latest (working tree clean when this was written)

---

## Current audit snapshot

| Check | Result |
|-------|--------|
| Frontend `npm run build` | ✅ Passed |
| Django `manage.py check` | ✅ No issues |
| Pending model/migration drift | ✅ Fixed locally — new files `0010_deploy_align_choices` / `0003_deploy_align_choices` (commit + push before next Render deploy) |
| Live API health | ❌ **Degraded** — see below |
| Live admin login page | ✅ `200` |

### Live API right now (`barnabas-api.onrender.com`)

```json
{
  "status": "degraded",
  "database": "error",
  "media_storage": "local",
  "debug": false,
  "database_error": "unavailable"
}
```

**Why Render deploys show “Exited with status 1”:**  
The old build ran `migrate` during **build**. Aiven is unreachable, so migrate exits `1` and the whole deploy fails. Vercel can still be **Ready** because the frontend does not need the DB at build time.

**Fix order:**

1. In **Aiven** — confirm Postgres is Running (not powered off / suspended).
2. In **Render → barnabas-api → Environment** — set a valid `DATABASE_URL`:
   - Paste Aiven **Service URI**
   - Must include `?sslmode=require` (equals `=`, not hyphen `-`)
3. Set `CLOUDINARY_URL` (uploads).
4. Set `CORS_ALLOWED_ORIGINS` / `FRONTEND_URL` to your Vercel URL (no trailing slash).
5. **Manual Deploy** after pushing the updated `render.yaml` (migrate moved to pre-deploy; build only installs + collectstatic).

Do **not** treat the site as production-ready until health is:

```json
{ "status": "ok", "database": "ok", "media_storage": "cloudinary", "debug": false }
```


---

## 1. Aiven (database) — do first

- [ ] PostgreSQL service is **running**
- [ ] Copy **Service URI** and ensure it ends with `?sslmode=require` (equals sign, not hyphen)
- [ ] Enable **automated backups** (Backups tab)
- [ ] If the password was ever exposed: **rotate** it, then update Render

---

## 2. Render (API) — web service `barnabas-api`

Set these in the dashboard (**before** deploy if first time):

| Variable | Value shape |
|----------|-------------|
| `DATABASE_URL` | Aiven URI + `?sslmode=require` |
| `ALLOWED_HOSTS` | `barnabas-api.onrender.com` (no `https://`) |
| `CORS_ALLOWED_ORIGINS` | `https://YOUR-APP.vercel.app` (no trailing slash) |
| `FRONTEND_URL` | Same as CORS origin |
| `CSRF_TRUSTED_ORIGINS` | Same as CORS (recommended) |
| `SECRET_KEY` | Keep the generated value; **reuse on all crons** |
| `CLOUDINARY_URL` | `cloudinary://…` (required for lasting GCash proofs / avatars) |
| `RESEND_API_KEY` | Recommended for email on Render |
| `DEFAULT_FROM_EMAIL` | e.g. `Barnabas Dental Clinic <onboarding@resend.dev>` |

Already set by `render.yaml`: `DEBUG=False`, `DB_SSL_REQUIRE=True`, migrate + collectstatic on build.

- [ ] Env vars filled
- [ ] Manual Deploy / Blueprint sync succeeded
- [ ] Build logs show migrate OK

### Cron jobs (same repo blueprint)

For each cron (`expire-pencil`, `appointment-reminders`, `follow-up-reminders`):

- [ ] Same `DATABASE_URL` as web
- [ ] Same `SECRET_KEY` as web
- [ ] Reminder crons: email / Resend vars set

---

## 3. Vercel (frontend)

- [ ] Project **Root Directory** = `frontend`
- [ ] Env: `VITE_API_URL=https://barnabas-api.onrender.com/api` (**must include `/api`**)
- [ ] Redeploy after any `VITE_*` change (baked at build time)
- [ ] Confirm `vercel.json` rewrite is present (SPA)

---

## 4. First admin + clinic setup

If no staff user yet (Render Shell often missing on free tier):

```powershell
cd d:\barnabas-dental-system\DentalSystem\backend
# Temporarily in .env (do not commit):
# DEBUG=False
# DATABASE_URL=<aiven uri>?sslmode=require
# DB_SSL_REQUIRE=True
# USE_REMOTE_DB=True
python manage.py createsuperuser
```

Then in Django admin / app:

- [ ] Assign **Administrator** clinic role to the admin user
- [ ] Create receptionist (and dentist if needed) test accounts
- [ ] **System Settings → Payment**: GCash name + number (+ QR via Cloudinary)
- [ ] Confirm clinic hours / procedures look right

Unset remote `DATABASE_URL` / `USE_REMOTE_DB` when back to local Postgres.

---

## 5. Smoke test (after deploy)

1. [ ] `GET https://barnabas-api.onrender.com/api/health/` → `"status":"ok"`, `"database":"ok"`, prefer `"media_storage":"cloudinary"`
2. [ ] Open Vercel site → homepage loads
3. [ ] Browser Network: API calls go to `barnabas-api.onrender.com/api/...` (not `api.example.com`)
4. [ ] Patient register / login
5. [ ] Book → GCash proof upload → staff **Payment Verifications** approve
6. [ ] Staff login portals: `/admin`, `/receptionist`, `/dentist` (not patient `/login` for staff)

PowerShell health check:

```powershell
curl.exe -s --max-time 60 "https://barnabas-api.onrender.com/api/health/"
curl.exe -s -o NUL -w "admin:%{http_code}`n" --max-time 60 "https://barnabas-api.onrender.com/admin/login/"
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

---

## Deploy order (short)

1. Aiven running + URI ready  
2. Render env vars → deploy API  
3. Cron env synced  
4. Vercel `VITE_API_URL` → deploy frontend  
5. Admin user + GCash settings  
6. Smoke tests above  

Full reference: [DEPLOYMENT.md](./DEPLOYMENT.md) · [DEFENSE_CHECKLIST.md](./DEFENSE_CHECKLIST.md)
