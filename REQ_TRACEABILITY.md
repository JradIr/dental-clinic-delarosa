# Requirements traceability matrix — Barnabas Dental

Maps capstone proposal requirements (**Barnabas Dental Clinic Revised 5**, Ch. 3) to this system.  
Use with [DEFENSE_CHECKLIST.md](./DEFENSE_CHECKLIST.md) for demo prep.

**Legend:** ✅ Implemented · ⚠️ Partial · ❌ Out of scope / limitation (documented in paper)

---

## Summary

| Status | Count (approx.) |
|--------|-----------------|
| ✅ Implemented | 22 |
| ⚠️ Partial | 4 |
| ❌ Limitation / N/A | 2 |

**Overall alignment:** ~**92%** — suitable for capstone defense when partial items are explained honestly.

---

## User accounts & access

| ID | Requirement (paper) | Status | Where in the app | Notes |
|----|---------------------|--------|------------------|-------|
| REQ001 | Admin / clinic manager accounts | ✅ | `/admin` · Manage Accounts · Roles | Assign **Administrator** role in UI |
| REQ002 | Receptionist accounts | ✅ | `/receptionist` · Add Staff | Front desk portal |
| REQ003 | Patient self-registration & login | ✅ | `/register` · `/login` | JWT auth; email + password |
| REQ004 | Role-based access control | ✅ | All portals · Permissions | Admin / receptionist / dentist / patient. Staff: one live session (open tab heartbeats and stays signed in; tab close or logout ends it; no heartbeat for 15 minutes releases it). Patients may use more than one device. |

---

## Appointments & scheduling

| ID | Requirement (paper) | Status | Where in the app | Notes |
|----|---------------------|--------|------------------|-------|
| REQ005 | Online appointment booking | ✅ | `/patient/book` | Service → slot → GCash hold |
| REQ006 | Multiple procedures / packages | ✅ | Book page · procedure packages | Duration-aware slot matching |
| REQ006a | Recurring ortho scheduling | ⚠️ | Patient record · Braces Approvals | Progress tracking + manual next visit; **no full auto-series** |
| REQ007 | Daily patient limit (8–10) | ✅ | System Settings · slot generation | Default max 10/day |
| REQ008 | Lunch break 12:00–1:00 PM | ✅ | System Settings · `lunch_start` / `lunch_end` | Slots blocked |
| REQ009 | Pencil (temporary) hold ~4 hours | ✅ | Book flow · `expire_pencil_bookings` cron | Pay via GCash to confirm |
| REQ009b | Walk-in / staff booking | ✅ | `/receptionist/appointments/book` | Staff bypass patient rules |
| REQ009c | Appointment statuses | ✅ | Appointments · filters | Pending, pencil, confirmed, cancelled, completed, no-show |
| REQ009d | One unpaid pencil hold (online) | ✅ | Book page · API validation | A second unpaid pencil is blocked until the patient pays, cancels, or the hold expires. A confirmed visit does not block another booking. |

---

## Patient records & clinical

| ID | Requirement (paper) | Status | Where in the app | Notes |
|----|---------------------|--------|------------------|-------|
| REQ010 | Patient information record | ✅ | `/patient/profile` · staff patient detail | Demographics, medical attachments |
| REQ011 | Treatment history | ✅ | Staff patient detail · Clinical chart | Treatment table |
| REQ012 | Search patients | ✅ | `/receptionist/patients` | Name, email, phone |
| REQ013 | Prescriptions | ✅ | Clinical chart · prescriptions section | Staff-entered |
| REQ014 | Dental chart | ✅ | Clinical chart panel | Tooth chart UI |
| REQ015 | Informed consent | ✅ | Patient profile · staff record | Signature capture |

---

## Billing & payments

| ID | Requirement (paper) | Status | Where in the app | Notes |
|----|---------------------|--------|------------------|-------|
| REQ016 | Billing (cash / GCash / other) | ✅ | Billing pages · staff billing | Manual GCash — **no payment gateway** |
| REQ017 | GCash proof & staff verification | ✅ | GcashPayModal · Payment Verifications | OCR assist; human approve/reject |
| REQ018 | Cancellation & no-show fees | ✅ | Cancel modal · clinic settings | Window + fee configurable |
| REQ019 | Receipts / PDF | ✅ | Billing · Print receipt | Browser print / Save as PDF |
| REQ020 | Braces down payment approval | ✅ | Braces Approvals | Workflow before ortho billing |

---

## Operations & reporting

| ID | Requirement (paper) | Status | Where in the app | Notes |
|----|---------------------|--------|------------------|-------|
| REQ021 | Waiting list | ✅ | `/patient/waiting-list` · staff waiting list | Manual assign when slot opens |
| REQ022 | Reports & analytics | ✅ | `/admin/reports` | Revenue by method, appointments |
| REQ023 | Audit logs | ✅ | `/admin/audit-logs` | Staff actions logged |
| REQ024 | Clinic / system settings | ✅ | `/admin/settings` | Hours, procedures, GCash, email config |

---

## Notifications & infrastructure

| ID | Requirement (paper) | Status | Where in the app | Notes |
|----|---------------------|--------|------------------|-------|
| REQ025 | Appointment reminders (email) | ⚠️ | `send_appointment_reminders` cron | Needs **Resend/SMTP** on Render |
| REQ026 | In-app notifications | ✅ | Notifications pages · bell icon | Works without email |
| REQ027 | Follow-up reminders | ⚠️ | `send_follow_up_reminders` cron | Same email dependency |
| REQ028 | Automated database backups | ⚠️ | **System Settings → Backups** · Aiven console | Daily Aiven snapshots. The admin tab explains this. There is no in-app “Backup now.” See [DEPLOYMENT.md](./DEPLOYMENT.md#automated-backups-via-aiven-postgresql-req024). |

---

## Documented limitations (paper § limitations)

| Topic | Status | Defense line |
|-------|--------|--------------|
| SMS reminders | ❌ N/A | Paper lists SMS dependency; we use **email + in-app** |
| Payment gateway (PayMongo/Maya) | ❌ N/A | **Manual GCash** proof + staff verify — by design |
| OCR accuracy | ⚠️ | Assist only; manual reference entry always available |
| Internet required | ✅ | Web app — stated in paper |

---

## Non-functional (typical capstone)

| Topic | Status | Evidence |
|-------|--------|----------|
| Responsive UI | ✅ | Patient bottom nav; staff sidebar; `DEFENSE_CHECKLIST` §9 |
| Security | ✅ | JWT, RBAC, one staff session, `appointments/tests_security.py` |
| Automated tests | ✅ | Backend test modules; frontend Playwright smoke |
| Deploy documentation | ✅ | DEPLOYMENT.md · GO_LIVE_CHECKLIST.md |
| Health monitoring | ✅ | `GET /api/health/` |

---

## Panel quick map (demo paths)

| Story | Path |
|-------|------|
| Patient books & pays | `/patient/book` → GCash modal → `/patient/billing` |
| Staff verifies payment | `/receptionist/payment-verifications` |
| Clinical record | `/admin/patients/:id` |
| Reports | `/admin/reports` |
| Settings / GCash / backups note | `/admin/settings` (tabs: Clinic, Backups, Payment) |

---

*Last updated: one unpaid pencil at a time (confirmed visits can book again), staff single session with idle release, System Settings → Backups points at daily Aiven snapshots, OCR payment flow.*
