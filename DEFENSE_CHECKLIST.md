# Defense checklist — Barnabas Dental

Use this before capstone demo / panel defense.

**Requirements map:** [REQ_TRACEABILITY.md](./REQ_TRACEABILITY.md) · **Timed demo:** [DEMO_SCRIPT.md](./DEMO_SCRIPT.md)

---

## 0. Capstone 9.0 pack (quick wins)

- [ ] [REQ_TRACEABILITY.md](./REQ_TRACEABILITY.md) printed or open during Q&A
- [ ] Rehearse [DEMO_SCRIPT.md](./DEMO_SCRIPT.md) once (phone + laptop)
- [ ] Live deploy health: `GET /api/health/` → `"status":"ok"`, `"database":"ok"`, `"ocr":{"available":true}`
- [ ] `CLOUDINARY_URL` on Render (GCash proofs persist)
- [ ] `RESEND_API_KEY` + `DEFAULT_FROM_EMAIL` on Render (email reminders — REQ025)
- [ ] Backend tests: `python manage.py test users appointments billing clinical reports config`
- [ ] Frontend smoke: `cd frontend && npm run test:e2e:install && npm run test:e2e` (public pages)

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

Staff (admin, receptionist, dentist) can be signed in **once**. An open tab stays signed in. Closing the browser tab or logging out ends that session. A second login while the tab is still open shows **“This account is currently in use.”** If the tab is gone and the logout ping was missed, a new login works after **15 minutes** without a heartbeat. Patients may stay signed in on more than one device.

---

## 3. Environment (production)

- [ ] Render: `DATABASE_URL`, `SECRET_KEY`, `ALLOWED_HOSTS`, `CORS_ALLOWED_ORIGINS`, `FRONTEND_URL`
- [ ] Vercel: `VITE_API_URL=/api` (proxied to Render; browser must not call onrender.com)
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

> Patient booking: **Reserve slot** (one unpaid pencil at a time, about 4 hours) → pay via GCash → staff **Payment Verifications** → slot confirmed. A confirmed visit does not block another booking.

---

## 7. Honest limitations for panel

- GCash is **manual proof + staff verify**, not PayMongo/Maya integration
- Receipt **OCR prefills** reference/amount; staff always approve or reject manually
- "Book Now (Pay)" is **staff-only** (walk-in desk). Online patients reserve a slot, then pay via GCash proof.
- Email reminders need **Resend** on Render (`RESEND_API_KEY` + `DEFAULT_FROM_EMAIL`), not Gmail SMTP
- **Backups** (paper REQ024 / matrix REQ028): Admin → **System Settings → Backups**. Snapshots run daily on Aiven. There is no in-app “Backup now.” Retention and restore stay in the Aiven console.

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
| Automated backups | Admin → System Settings → **Backups** (explains daily Aiven snapshots; no Backup now button) |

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
| “This account is currently in use” | Staff session still open. Close the other tab or log out. An open tab stays signed in. If that tab is already gone, wait about 15 minutes. Does not apply to patients. |
| API slow / timeout | Render cold start; wait ~30s or upgrade plan |
| `/api/health/` fails | Check `DATABASE_URL` and Aiven connectivity |
| Pencil expired | Re-book or extend via new booking |

---

## 9. Responsive demo dry run (~10 min, device checklist)

Run this **once** before defense. Use **real devices** if possible; otherwise Chrome DevTools device toolbar.

### Setup (2 min)

- [ ] Backend running (`python manage.py runserver` or production URL)
- [ ] Frontend running (`npm run dev` or Vercel URL)
- [ ] Patient + receptionist accounts ready (see §1)
- [ ] GCash settings saved (see §4)
- [ ] Hard refresh each device after deploy (`Ctrl+Shift+R`)

| Device | How to simulate | Primary role |
|--------|-----------------|--------------|
| **Phone** | iPhone SE (375×667) or any phone | Patient |
| **Tablet** | iPad (768×1024) or DevTools “iPad Mini” | Patient + light staff |
| **Laptop** | 1366×768 window (not maximized) | Receptionist / Admin |

---

### Phone — patient portal (~4 min)

**Goal:** Prove mobile-first UX (bottom nav, touch targets, GCash sheet).

| Step | Route / action | Pass if… |
|------|----------------|----------|
| 1 | `/login` → patient login | Form fits screen; no horizontal scroll |
| 2 | `/patient/dashboard` | **Bottom nav** visible (Home, Book, Appts, Billing, More) |
| 3 | Tap **More** | Bottom sheet opens; links tappable; closes on backdrop |
| 4 | `/patient/book` | Procedure list scrolls; slot picker usable with thumb |
| 5 | Reserve slot → **Pay with GCash** | Modal slides from **bottom** (not tiny centered box) |
| 6 | `/patient/appointments` | Appointment card buttons **full-width** on phone |
| 7 | `/patient/billing` | **Cards** (not wide table) on narrow width |
| 8 | `/patient/notifications` | List readable; badge count in header |

**Say if asked:** *“Patient portal uses bottom navigation and touch-friendly buttons on mobile; staff views use a collapsible sidebar.”*

**Red flags to fix before defense:**

- Content hidden behind bottom nav → scroll main area
- Horizontal scrollbar on dashboard → note page name for fix
- GCash modal cut off → test on smallest phone width

---

### Tablet — hybrid (~2 min)

**Goal:** Show layout adapts between phone and desktop patterns.

| Step | Width | Pass if… |
|------|-------|----------|
| 1 | 768px portrait | Patient: top nav **or** bottom nav (both OK); content not cramped |
| 2 | `/patient/calendar` | Month grid tappable; day detail readable |
| 3 | `/receptionist` login → dashboard | Sidebar **collapsed** (hamburger); tap menu → sidebar slides in |
| 4 | `/receptionist/appointments` | Table **or** cards; filters wrap without overlap |

**Skip on tablet unless asked:** Admin reports charts (works but best on laptop).

---

### Laptop — staff portal (~4 min)

**Goal:** Full workflow on desktop; sidebar always visible.

| Step | Route / action | Pass if… |
|------|----------------|----------|
| 1 | `/receptionist` login | Sidebar **fixed left**; no hamburger needed at ≥768px |
| 2 | **Payment Verifications** | Table with columns; **View proof** modal fits viewport |
| 3 | Approve payment | Success message; no layout jump |
| 4 | `/admin/reports` | Stat cards in grid (2–4 columns); chart visible |
| 5 | `/admin/patients` → open one record | Tabs scroll horizontally if needed; clinical sections load |
| 6 | Resize window to **~900px** | Sidebar becomes hamburger; content still usable |

**Say if asked:** *“Lists switch to card layout on small screens; desktop keeps full tables for staff efficiency.”*

---

### 10-minute defense timing (suggested)

| Time | Device | What to show |
|------|--------|--------------|
| 0:00–0:45 | Laptop browser | Public home `/` — intro, Book CTA |
| 0:45–3:30 | **Phone** (or narrow window) | Patient: login → book → GCash upload → billing history |
| 3:30–6:00 | **Laptop** | Receptionist: Payment Verifications → approve |
| 6:00–7:30 | **Phone** | Patient: confirmed status + notification |
| 7:30–9:00 | **Laptop** | Admin: Reports (GCash revenue) OR patient clinical record (brief) |
| 9:00–10:00 | Either | Limitations + Q&A (§7) |

**Tip:** Do **not** resize mid-flow during the live demo — switch devices between “patient story” and “staff story” so transitions look intentional.

---

### Quick responsive pass/fail

| Check | Phone | Tablet | Laptop |
|-------|-------|--------|--------|
| No accidental horizontal page scroll | ☐ | ☐ | ☐ |
| Primary nav reachable without zoom | ☐ | ☐ | ☐ |
| GCash / modals fully visible | ☐ | ☐ | ☐ |
| Tables OR cards (not broken layout) | ☐ | ☐ | ☐ |
| Logout works from header | ☐ | ☐ | ☐ |

**Known acceptable gaps** (don’t panic if panel finds these):

- **Permissions** page: horizontal scroll table only (admin-only, rarely shown)
- **Clinical treatment table** on phone: scrollable table (dentist usually on desktop)
- **No page transition animations** — SPA is instant; that’s normal

---

### If panel asks “Is it responsive?”

One sentence:

> “Yes — the patient portal is mobile-first with bottom navigation and safe-area support; staff portals use a responsive sidebar and card layouts on small screens, with full tables on desktop for reception and admin work.”
