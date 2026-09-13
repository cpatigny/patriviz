/**
 * @fileoverview Branded withdrawal acknowledgment rendered once at acceptance.
 * Table layout, inline styles and pixel dimensions support email clients that
 * do not implement the application's CSS, web fonts or relative units reliably.
 * No external resources or tracking pixels are required to read the receipt.
 */
import type { WithdrawalReceipt } from '@/lib/types/withdrawal';

type Declaration = Pick<
  WithdrawalReceipt,
  | 'id'
  | 'contractReference'
  | 'name'
  | 'email'
  | 'concludedAt'
  | 'submittedAt'
  | 'deadlineAt'
>;

/**
 * Renders immutable declaration evidence, never a live refund/payment status.
 * Persist this HTML with the declaration and reuse it unchanged for retries.
 *
 * @param declaration Server-resolved identity, contract and acceptance dates.
 * @returns Self-contained French HTML with every interpolated value escaped.
 */
export function renderWithdrawalReceiptHtml(declaration: Declaration): string {
  const date = (value: Date) =>
    escapeHtml(
      new Intl.DateTimeFormat('fr-FR', {
        timeZone: 'Europe/Paris',
        dateStyle: 'long',
        timeStyle: 'medium',
      }).format(value),
    );

  return `<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light dark">
<meta name="supported-color-schemes" content="light dark">
<title>Votre accusé de réception — Patriviz</title>
<style>
  @media only screen and (max-width: 480px) {
    .outer { padding: 16px 8px !important; }
    .content { padding: 28px 24px !important; }
    h1 { font-size: 26px !important; }
  }
  @media (prefers-color-scheme: dark) {
    body, .outer { background-color: #0a151b !important; }
    .surface { background-color: #101e24 !important; color: #f1f5f3 !important; }
    .muted { color: #b3c3ca !important; }
    .rule { border-color: #35464d !important; }
    .confirmed { color: #7de3b9 !important; }
    a { color: #7de3b9 !important; }
  }
</style>
</head>
<body style="margin:0;padding:0;background-color:#f3f5f4;color:#172b34;font-family:Arial,Helvetica,sans-serif;">
<div style="display:none;max-height:0;overflow:hidden;mso-hide:all;">Votre demande est enregistrée. Conservez cet e-mail comme justificatif.</div>
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;">
<tr><td class="outer" align="center" style="padding:32px 16px;background-color:#f3f5f4;">
<!--[if mso]><table role="presentation" width="608" cellspacing="0" cellpadding="0"><tr><td><![endif]-->
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:608px;border-collapse:collapse;text-align:left;">
<tr><td style="padding:24px 32px;background-color:#0a151b;color:#ffffff;font-size:22px;font-weight:700;">Patriviz<span style="color:#55dca4;">.</span></td></tr>
<tr><td class="surface content" style="padding:36px 32px;background-color:#ffffff;color:#172b34;">
<h1 style="margin:0 0 24px;font-size:30px;line-height:1.2;font-weight:700;">Votre rétractation est enregistrée</h1>
<p style="margin:0 0 12px;font-size:16px;line-height:1.6;overflow-wrap:anywhere;">Bonjour ${escapeHtml(declaration.name)},</p>
<p style="margin:0 0 24px;font-size:16px;line-height:1.6;">Nous avons bien reçu votre demande de rétractation de votre abonnement Patriviz. Cet e-mail constitue votre accusé de réception&nbsp;: conservez-le comme justificatif.</p>
<p class="confirmed" style="margin:0 0 28px;color:#126344;font-size:16px;line-height:1.6;"><strong>Demande reçue le ${date(declaration.submittedAt)}</strong><br><span class="muted" style="color:#52646c;font-size:13px;">Heure de Paris</span></p>
<h2 style="margin:0 0 10px;font-size:18px;line-height:1.4;">Ce qui se passe maintenant</h2>
<p style="margin:0 0 12px;font-size:15px;line-height:1.65;">Votre accès payant est retiré et vos données sont conservées.</p>
<p style="margin:0 0 28px;font-size:15px;line-height:1.65;">Le traitement du remboursement éventuel est suivi séparément dans vos paramètres de facturation. <strong>Cet accusé de réception ne confirme pas un remboursement.</strong></p>
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" class="rule" style="border-collapse:collapse;border-top:1px solid #dbe3e0;">
<tr><td style="padding:24px 0 8px;font-size:18px;font-weight:700;">Votre abonnement concerné</td></tr>
${detailRow('Souscrit le', date(declaration.concludedAt))}
${detailRow('Date limite de rétractation', date(declaration.deadlineAt))}
${detailRow('Adresse de réception', escapeHtml(declaration.email))}
</table>
<p class="muted" style="margin:8px 0 28px;color:#52646c;font-size:12px;line-height:1.5;">Toutes les dates sont indiquées à l’heure de Paris.</p>
<h2 style="margin:0 0 10px;font-size:18px;line-height:1.4;">Votre déclaration</h2>
<p style="margin:0;font-size:15px;line-height:1.65;">«&nbsp;Je vous notifie ma rétractation du contrat d’abonnement Patriviz identifié ci-dessous.&nbsp;»</p>
</td></tr>
<tr><td class="surface content rule" style="padding:24px 32px;background-color:#ffffff;color:#172b34;border-top:1px solid #dbe3e0;">
<p class="muted" style="margin:0 0 12px;color:#52646c;font-size:12px;line-height:1.6;word-break:break-all;">Référence de la demande<br><strong>${escapeHtml(declaration.id)}</strong></p>
<p class="muted" style="margin:0;color:#52646c;font-size:12px;line-height:1.6;word-break:break-all;">Référence du contrat<br><strong>${escapeHtml(declaration.contractReference)}</strong></p>
</td></tr>
</table>
<!--[if mso]></td></tr></table><![endif]-->
</td></tr></table>
</body></html>`;
}

/** Builds a wrapping label/value row from fixed labels and already escaped values. */
function detailRow(label: string, safeValue: string): string {
  return `<tr><td style="padding:10px 0;font-size:15px;line-height:1.5;overflow-wrap:anywhere;word-break:break-word;"><span class="muted" style="color:#52646c;font-size:13px;">${label}</span><br>${safeValue}</td></tr>`;
}

/** Encodes identity and reference values strictly as text, never HTML markup. */
function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}
