# GCash payment demo — Barnabas Dental

Manual GCash verification flow for capstone demo. **Walang automatic payment gateway** — patient sends GCash, uploads proof, staff verifies sa app.

---

## Admin setup (one time)

1. Log in sa **Admin portal**: `/admin` (hindi `/login` patient).
2. Go to **System Settings** → tab **Payment**.
3. Fill in **required** fields:
   - GCash account name (e.g. `Barnabas Dental Clinic`)
   - GCash mobile number (e.g. `09171234567`)
4. Optional: upload **GCash QR** image (patients can still pay via Send Money kung blurry ang QR).
5. Click **Save payment settings**.

> Kung 403 "Staff access required": log out, sign in ulit sa `/admin` gamit ang admin account.

---

## Patient flow (demo)

1. Patient registers / logs in sa `/login`.
2. **Book Appointment** → pick a time → **Reserve slot (4hrs)**.
3. Go to **Appointments** or **Billing** → **Pay with GCash**.
4. Copy **account name** and **number** (may Copy buttons), send exact amount sa GCash app.
5. Upload receipt screenshot + GCash reference number → **Submit proof**.

---

## Staff verification

1. Receptionist or Admin: `/receptionist` or `/admin` → **Payment Verifications**.
2. Open pending submission → check amount & reference vs real GCash app.
3. **Approve** → bill marked paid; pencil booking becomes **Confirmed** if full balance.
4. **Reject** → patient notified; can resubmit proof.

Walk-in cash: **Billing** → update `amount_paid` — pencil booking also confirms when fully paid.

---

## Quick test checklist

| Step | Expected |
|------|----------|
| Patient sees GCash name + number | After admin saves Payment settings |
| Submit proof | Status pending; patient sees message |
| Staff approve | Bill paid; appointment confirmed (pencil) |
| Patient notification | "Payment approved" in Notifications |

---

## Limitations (sabihin sa panel)

- Manual verification only — hindi real-time GCash API.
- Production media (QR, proofs, avatars): set `CLOUDINARY_URL` on Render (see DEPLOYMENT.md).
