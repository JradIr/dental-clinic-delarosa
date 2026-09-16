/**
 * Cross-device feedback mail helpers.
 * Always use the clinic inbox as `to` so Gmail / Apple Mail / Outlook / Samsung Email match.
 */

const MAILTO_BODY_MAX = 1200;

export function buildFeedbackMailLinks({ to, name, fromEmail, message }) {
  const recipient = String(to || '').trim();
  const subject = `Clinic feedback from ${String(name || '').trim()}`;
  const body = [
    String(message || '').trim(),
    '',
    `From: ${String(name || '').trim()}`,
    `Email: ${String(fromEmail || '').trim()}`,
  ].join('\n');

  const bodyForMailto =
    body.length > MAILTO_BODY_MAX ? `${body.slice(0, MAILTO_BODY_MAX - 1)}…` : body;

  const enc = encodeURIComponent;
  return {
    to: recipient,
    subject,
    body,
    mailto: `mailto:${recipient}?subject=${enc(subject)}&body=${enc(bodyForMailto)}`,
    gmail: `https://mail.google.com/mail/?view=cm&fs=1&to=${enc(recipient)}&su=${enc(subject)}&body=${enc(body)}`,
    outlook: `https://outlook.live.com/mail/0/deeplink/compose?to=${enc(recipient)}&subject=${enc(subject)}&body=${enc(body)}`,
  };
}

export function openFeedbackMail(links) {
  if (!links?.mailto) return;

  // Phones: location.assign hands off to Gmail / Apple Mail / Samsung Email most reliably.
  // Desktop: same assign keeps the SPA on the page in most browsers when a client is registered.
  try {
    window.location.assign(links.mailto);
  } catch {
    const anchor = document.createElement('a');
    anchor.href = links.mailto;
    anchor.rel = 'noopener';
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
  }
}
