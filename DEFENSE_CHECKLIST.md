# Defense checklist — Barnabas Dental

Use this before capstone demo / panel defense.

---

## 1. Accounts & roles

- [ ] Admin user exists with **Administrator** role (`admin` slug) assigned in **Manage Accounts → User roles**
- [ ] Receptionist test account (`receptionist` role)
- [ ] Patient test account (email verified)
- [ ] Optional: Dentist account with dentist profile

> `createsuperuser` works for Django admin but **staff UI** needs clinic role (Administrator) unless `is_superuser`.

---

## 2. Login portals (common mistake)

| Role | URL | Wrong URL |
|------|-----|-----------|
| Patient | `/login` | `/admin` |
| Admin | `/admin` | `/login` |
| Receptionist | `/receptionist` | `/login` |
| Dentist | `/dentist` | `/login` |

---

## 3. Environment (production)

- [ ] Render: `DATABASE_URL`, `SECRET_KEY`, `ALLOWED_HOSTS`, `CORS_ALLOWED_ORIGINS`, `FRONTEND_URL`
- [ ] Vercel: `VITE_API_URL=https://your-api.onrender.com/api`
- [ ] **Media persistence**: `CLOUDINARY_URL` on Render (avatars, GCash QR, payment proofs)
- [ ] Optional email: `EMAIL_HOST_USER`, `EMAIL_HOST_PASSWORD` for reminders

---

## 4. GCash demo prep

- [ ] Admin → **System Settings → Payment**: GCash name + number saved
- [ ] Know path: **Payment Verifications** (`/admin/payment-verifications` or `/receptionist/payment-verifications`)
- [ ] Read [DEMO_GCASH.md](./DEMO_GCASH.md)

---

## 5. Migrations & deploy

```bash
cd backend
python manage.py migrate
python manage.py test users appointments billing clinical reports config
```

**Health check (after deploy):** `GET https://your-api.onrender.com/api/health/` should return `"status": "ok"` and `"database": "ok"`. If `media_storage` is `"local"` on Render, set `CLOUDINARY_URL` for persistent uploads.

```bash
cd frontend
npm run build
```

---

## 6. Demo script (~8–10 min)

1. **Public home** (`/`) — clinic intro
2. **Patient register/login** — show email verification banner if unverified
3. **Patient profile** — GCash phone tip + upload medical file (optional)
4. **Book appointment** — reserve slot → Pay with GCash modal (or show modal)
5. **Pay with GCash** — copy name/number, upload proof (or show modal)
6. **Admin/Receptionist** — Payment Verifications → approve
7. **Patient** — confirmed appointment + notification
8. **Admin Reports** — income by GCash / Cash / Other
9. **Staff patient record** — **Clinical chart** (profile, patient info record, treatment table, dental chart, informed consent, attachments)
10. **Patient profile** — Patient information record + informed consent signature
11. **Receptionist schedule** — today's appointments
11. **Admin settings** — clinic hours, procedures (brief)
12. **Patient billing** — paid balance; **Print receipt** → Save as PDF
13. **Optional**: walk-in book, waiting list

> Patient booking: **Reserve slot** → pay via GCash → staff **Payment Verifications** → slot confirmed.

---

## 7. Honest limitations for panel

- GCash is **manual proof + staff verify**, not PayMongo/Maya integration
- "Book Now (Pay)" is **staff-only** (walk-in desk). Online patients reserve a slot, then pay via GCash proof.
- Email reminders need SMTP configured
- **REQ024 backups** are configured in the **Aiven** console (automated daily), not as an in-app button

---

## 7b. PDF term → app label (glossary)

| Capstone paper wording | In this system |
|------------------------|----------------|
| Pencil / temporary booking | Status **Pencil (temporary)** (`pencil_booked`) — hold until GCash is verified (~4 hrs) |
| Pending | Used for some staff/ortho flows; online patient book usually starts as pencil |
| Lunch break 12:00–1:00 | Blocked in slot generation (`lunch_start` / `lunch_end`) |
| Daily limit 8–10 patients | Setting **max daily patients** (default 10) |
| Waiting list recommendation | Patient join waitlist; staff manually assign when a slot opens |
| GCash payment | Manual proof upload + staff Payment Verifications |
| Automated backups | Aiven PostgreSQL Backups tab |

---

## 8. If something breaks live

| Symptom | Fix |
|---------|-----|
| 403 Staff access | Wrong portal login; use `/admin` |
| Payment settings empty | Admin save name + number |
| Images missing after deploy | Set `CLOUDINARY_URL` |
| API 401 | Log out, log in again |
| API slow / timeout | Render cold start; wait ~30s or upgrade plan |
| `/api/health/` fails | Check `DATABASE_URL` and Aiven connectivity |
| Pencil expired | Re-book or extend via new booking |
