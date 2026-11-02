from django.conf import settings


def build_password_reset_email(
    *,
    recipient_email,
    recipient_name,
    reset_link,
    initiated_by_admin=False,
    account_invite=False,
):
    """Build subject and bodies for a password-reset or new-account invite email."""
    clinic_name = "Barnabas Dental Clinic"
    display_name = recipient_name or recipient_email

    if account_invite:
        subject = f"Set your {clinic_name} password"
        text_body = f"""Hello {display_name},

{clinic_name} created a patient account for {recipient_email}.

Set your password with this link:
{reset_link}

This link expires in 24 hours. After you set a password, sign in at the patient portal with this email address.

If you were not expecting this, contact the clinic.

— {clinic_name}
"""
        html_body = f"""<!DOCTYPE html>
<html>
<body style="font-family: Arial, sans-serif; line-height: 1.6; color: #1e293b; max-width: 560px; margin: 0 auto; padding: 24px;">
  <h2 style="color: #0284c7; margin-bottom: 8px;">{clinic_name}</h2>
  <p style="margin-top: 0; color: #64748b;">Set your password</p>
  <p>Hello <strong>{display_name}</strong>,</p>
  <p>The clinic created a patient account for <strong>{recipient_email}</strong>.</p>
  <p style="text-align: center; margin: 28px 0;">
    <a href="{reset_link}"
       style="background-color: #0284c7; color: #ffffff; padding: 12px 24px;
              text-decoration: none; border-radius: 8px; font-weight: bold;
              display: inline-block;">
      Set my password
    </a>
  </p>
  <p style="font-size: 13px; color: #64748b;">
    Or copy this link into your browser:<br>
    <a href="{reset_link}" style="color: #0284c7; word-break: break-all;">{reset_link}</a>
  </p>
  <p style="font-size: 13px; color: #64748b;">
    This link expires in 24 hours. Sign in afterward with this email address.
  </p>
</body>
</html>
"""
        return subject, text_body, html_body

    if initiated_by_admin:
        intro = (
            f"A clinic administrator requested a password reset for your {clinic_name} "
            f"patient account ({recipient_email})."
        )
    else:
        intro = (
            f"We received a request to reset the password for your {clinic_name} "
            f"patient account ({recipient_email})."
        )

    subject = f"Confirm your {clinic_name} password reset"

    text_body = f"""Hello {display_name},

{intro}

If YOU requested this change, open the link below to confirm and choose a new password:
{reset_link}

This confirmation link expires in 24 hours. Your current password stays active until you complete the reset.

If you did NOT request a password reset, you can safely ignore this email. No changes will be made to your account.

For your security, never share this link with anyone.

— {clinic_name}
"""

    html_body = f"""<!DOCTYPE html>
<html>
<body style="font-family: Arial, sans-serif; line-height: 1.6; color: #1e293b; max-width: 560px; margin: 0 auto; padding: 24px;">
  <h2 style="color: #0284c7; margin-bottom: 8px;">{clinic_name}</h2>
  <p style="margin-top: 0; color: #64748b;">Password reset confirmation</p>

  <p>Hello <strong>{display_name}</strong>,</p>

  <p>{intro}</p>

  <p><strong>Did you request this?</strong></p>
  <p>If yes, click the button below to confirm and set a new password:</p>

  <p style="text-align: center; margin: 28px 0;">
    <a href="{reset_link}"
       style="background-color: #0284c7; color: #ffffff; padding: 12px 24px;
              text-decoration: none; border-radius: 8px; font-weight: bold;
              display: inline-block;">
      Yes, reset my password
    </a>
  </p>

  <p style="font-size: 13px; color: #64748b;">
    Or copy this link into your browser:<br>
    <a href="{reset_link}" style="color: #0284c7; word-break: break-all;">{reset_link}</a>
  </p>

  <p style="font-size: 13px; color: #64748b;">
    This link expires in 24 hours. Your current password remains unchanged until you finish the reset.
  </p>

  <p style="font-size: 13px; color: #64748b; border-top: 1px solid #e2e8f0; padding-top: 16px; margin-top: 24px;">
    If you did <strong>not</strong> request this, ignore this email — your account will stay as it is.
  </p>
</body>
</html>
"""

    return subject, text_body, html_body


def build_signup_otp_email(*, recipient_email, recipient_name, code):
    """Build subject and bodies for the public signup confirmation code."""
    clinic_name = "Barnabas Dental Clinic"
    display_name = recipient_name or recipient_email
    digits = "".join(ch for ch in str(code or "") if ch.isdigit())

    subject = f"Your {clinic_name} code"

    text_body = f"""Hello {display_name},

Your {clinic_name} confirmation code is: {digits}

This code expires in 10 minutes. Enter it on the sign-up page to finish creating your account.

If you did not create this account, you can ignore this email.

— {clinic_name}
"""

    html_body = f"""<!DOCTYPE html>
<html>
<body style="font-family: Arial, sans-serif; line-height: 1.6; color: #1e293b; max-width: 560px; margin: 0 auto; padding: 24px;">
  <h2 style="color: #0284c7; margin-bottom: 8px;">{clinic_name}</h2>
  <p style="margin-top: 0; color: #64748b;">Confirm your email</p>
  <p>Hello <strong>{display_name}</strong>,</p>
  <p>Use this code to finish creating your patient account:</p>
  <p style="text-align: center; margin: 28px 0; font-size: 36px; letter-spacing: 0.28em; font-weight: 700; color: #0f172a;">
    {digits}
  </p>
  <p style="font-size: 13px; color: #64748b;">This code expires in 10 minutes.</p>
  <p style="font-size: 13px; color: #64748b;">If you did not create this account, you can ignore this email.</p>
</body>
</html>
"""
    return subject, text_body, html_body


def build_email_verification_email(*, recipient_email, recipient_name, verify_link):
    """Build subject and bodies for a new-account email verification message."""
    clinic_name = "Barnabas Dental Clinic"
    display_name = recipient_name or recipient_email

    subject = f"Verify your {clinic_name} patient account"

    text_body = f"""Hello {display_name},

Thank you for registering at {clinic_name}.

You can optionally confirm your email address with this link:
{verify_link}

This link expires in 24 hours. You can sign in and book appointments without confirming.

If you did not create this account, you can ignore this email.

— {clinic_name}
"""

    html_body = f"""<!DOCTYPE html>
<html>
<body style="font-family: Arial, sans-serif; line-height: 1.6; color: #1e293b; max-width: 560px; margin: 0 auto; padding: 24px;">
  <h2 style="color: #0284c7; margin-bottom: 8px;">{clinic_name}</h2>
  <p style="margin-top: 0; color: #64748b;">Confirm your email (optional)</p>

  <p>Hello <strong>{display_name}</strong>,</p>

  <p>Thank you for registering. You can optionally confirm your email address:</p>

  <p style="text-align: center; margin: 28px 0;">
    <a href="{verify_link}"
       style="background-color: #0284c7; color: #ffffff; padding: 12px 24px;
              text-decoration: none; border-radius: 8px; font-weight: bold;
              display: inline-block;">
      Confirm my email
    </a>
  </p>

  <p style="font-size: 13px; color: #64748b;">
    Or copy this link into your browser:<br>
    <a href="{verify_link}" style="color: #0284c7; word-break: break-all;">{verify_link}</a>
  </p>

  <p style="font-size: 13px; color: #64748b;">
    This link expires in 24 hours. You can sign in and book appointments without confirming.
  </p>
</body>
</html>
"""

    return subject, text_body, html_body
