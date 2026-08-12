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
- [ ] **OCR on production**: `GET /api/health/` → `"ocr": { "available": true }` (Docker web service includes Tesseract)
- [ ] Optional email: `RESEND_API_KEY` + `DEFAULT_FROM_EMAIL` (or Gmail SMTP for local)

---

## 4. GCash demo prep

- [ ] Admin → **System Settings → Payment**: GCash name + number saved (+ QR image optional)
- [ ] Know path: **Payment Verifications** (`/admin/payment-verifications` or `/receptionist/payment-verifications`)
- [ ] Read [DEMO_GCASH.md](./DEMO_GCASH.md)

### GCash + OCR demo flow

1. **Patient** → Billing or appointment → **Pay with GCash** → upload real GCash receipt screenshot
2. Confirm **reference number** prefilled (or enter manually if OCR confidence is low)
3. Submit proof → patient sees entry under **GCash payment attempts** on Billing page
4. **Receptionist** → **Payment Verifications** → **View proof**
   - Check receipt image vs amount and reference
   - If **Amount mismatch** banner appears, verify receipt before approving
5. **Approve** → patient notification + pencil booking becomes **Confirmed** (if fully paid)
6. **Reject** (optional backup demo): requires staff comment → unpaid appointment cancelled → patient sees rejection reason in payment history

### OCR fallback script (if panel asks)

> "OCR is an assist, not auto-approval. If scanning is unavailable, the patient enters the reference manually and staff still verify the screenshot."

Check health: `curl https://your-api.onrender.com/api/health/` → `ocr.available`

---

## 5. Migrations & deploy

```bash
cd backend
python manage.py migrate
python manage.py test users appointments billing clinical reports config
```

**Health check (after deploy):** `GET https://your-api.onrender.com/api/health/` should return `"status": "ok"`, `"database": "ok"`, and `"ocr": { "available": true }`. If `media_storage` is `"local"` on Render, set `CLOUDINARY_URL` for persistent uploads.

```bash
cd frontend
npm run build
```

---

## 6. Demo script (~8–10 min)

1. **Public home** (`/`) — clinic intro
2. **Patient register/login** — show email verification banner if unverified
3. **Patient profile** — GCash phone tip + upload medical file (optional)
4. **Book appointment** — reserve slot → Pay with GCash modal
5. **Pay with GCash** — upload receipt → OCR prefills ref → submit proof → show **payment attempts** on Billing
6. **Admin/Receptionist** — Payment Verifications → view proof → approve (mention mismatch warning if applicable)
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
- Receipt **OCR prefills** reference/amount; staff always approve or reject manually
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
| OCR returns 503 / `ocr.available: false` | Redeploy web service (Docker image includes Tesseract); check `/api/health/` |
| Amount mismatch on staff screen | Expected when patient amount ≠ receipt OCR — verify image before approve |
| API 401 | Log out, log in again |
| API slow / timeout | Render cold start; wait ~30s or upgrade plan |
| `/api/health/` fails | Check `DATABASE_URL` and Aiven connectivity |
| Pencil expired | Re-book or extend via new booking |
