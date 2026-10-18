# 10-minute defense demo script

Rehearse once on **phone** (patient) + **laptop** (staff). See [DEFENSE_CHECKLIST.md](./DEFENSE_CHECKLIST.md) §9 for device checklist.

---

## Before you start (30 sec)

> “Barnabas Dental is a full-stack clinic system — Django REST API, React frontend, PostgreSQL on Aiven, deployed on Render and Vercel. Patients book online and pay via **manual GCash verification**; staff use role-based portals.”

Show [REQ_TRACEABILITY.md](./REQ_TRACEABILITY.md) if panel asks about requirements.

---

## Timeline

| Time | Device | Action | Say |
|------|--------|--------|-----|
| **0:00** | Laptop | Open `/` (public home) | “Public site for clinic info and login links.” |
| **0:45** | Phone | `/login` → patient account | “Patient portal — mobile-first layout.” |
| **1:30** | Phone | `/patient/book` → pick service + slot → reserve | “Slot is a pencil hold for about 4 hours. Only one unpaid hold at a time; a confirmed visit does not block another booking.” |
| **3:00** | Phone | Pay with GCash → upload receipt | “OCR prefills reference; staff always approve manually.” |
| **4:00** | Laptop | `/receptionist` → Payment Verifications → Approve | “Receptionist verifies proof against amount and reference.” |
| **5:30** | Phone | Appointments → **Confirmed** + notification | “In-app notification; email too when Resend is configured.” |
| **6:30** | Laptop | `/admin/reports` | “Revenue by GCash, cash, and other methods.” |
| **7:30** | Laptop | Open one **patient record** → clinical chart (brief) | “Treatment history, dental chart, consent.” |
| **8:30** | Laptop | `/api/health/` or mention deploy | “Health check: database, Cloudinary, OCR availability.” |
| **9:00** | — | Limitations (if time) | “No payment gateway; SMS out of scope per paper. Backups: Admin → System Settings → Backups — daily on Aiven, no Backup now button.” |
| **9:30** | — | Q&A | — |

---

## Limitations (one sentence each)

1. **GCash** — manual proof upload, not automatic bank debit.  
2. **Email** — implemented; production needs Resend API key on Render.  
3. **Backups** — Admin → **System Settings → Backups**. Snapshots run daily on Aiven. There is no in-app “Backup now.”  
4. **Ortho recurring** — progress tracking exists; full auto-recurrence is future work.  
5. **OCR** — optional assist; staff verification is always required.

---

## If something fails live

| Problem | What to say |
|---------|-------------|
| Render cold start | “Free tier wakes in ~30 seconds — health endpoint confirms when ready.” |
| OCR low confidence | “Patient enters reference manually — designed fallback.” |
| Wrong login URL | “Staff use `/admin`, `/receptionist`, or `/dentist`; patients use `/login`.” |
| “This account is currently in use” | “Staff can only be signed in once. Close the other tab, or wait about 15 minutes with no activity. Patients are not limited this way.” |

---

## Accounts checklist

See DEFENSE_CHECKLIST §1 — admin role assigned, receptionist + patient test users ready, GCash name/number in System Settings.
