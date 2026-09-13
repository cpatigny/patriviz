/** @jest-environment node */
import { describe, expect, it } from '@jest/globals';
import { JSDOM } from 'jsdom';
import { renderWithdrawalReceiptHtml } from './withdrawal-email-template';

const declaration = {
  id: 'wd_example_123',
  contractReference: 'sub_example_123',
  name: 'Camille Exemple',
  email: 'camille@example.test',
  concludedAt: new Date('2026-09-12T19:34:11Z'),
  submittedAt: new Date('2026-09-12T19:37:07Z'),
  deadlineAt: new Date('2026-09-28T21:59:59.999Z'),
};

describe('withdrawal receipt HTML', () => {
  it('shows the immutable declaration with readable Paris dates and no payment confirmation', () => {
    const document = new JSDOM(renderWithdrawalReceiptHtml(declaration)).window
      .document;
    expect(document.documentElement.lang).toBe('fr');
    expect(document.querySelector('h1')?.textContent).toBe(
      'Votre rétractation est enregistrée',
    );
    const text = document.body.textContent;
    for (const value of [
      declaration.id,
      declaration.contractReference,
      declaration.name,
      declaration.email,
      '12 septembre 2026 à 21:37:07',
      '12 septembre 2026 à 21:34:11',
      '28 septembre 2026 à 23:59:59',
      'Heure de Paris',
      'Je vous notifie ma rétractation',
      'ne confirme pas un remboursement',
      'vos données sont conservées',
    ]) {
      expect(text).toContain(value);
    }
    expect(text).not.toContain('2026-09-12T19:37:07');
    expect(document.querySelectorAll('script, iframe, form, img')).toHaveLength(
      0,
    );
  });

  it('escapes every interpolated value instead of accepting markup or tracking resources', () => {
    const malicious =
      '<img src="https://attacker.test/pixel" onerror="alert(1)"> & \' "';
    const document = new JSDOM(
      renderWithdrawalReceiptHtml({
        ...declaration,
        id: malicious,
        contractReference: malicious,
        name: malicious,
        email: malicious,
      }),
    ).window.document;
    expect(document.querySelectorAll('img, script, [onerror]')).toHaveLength(0);
    expect(document.body.textContent?.split(malicious)).toHaveLength(5);
  });

  it('uses the Paris offset for winter declarations too', () => {
    const html = renderWithdrawalReceiptHtml({
      ...declaration,
      submittedAt: new Date('2026-12-01T10:02:03Z'),
    });
    expect(html).toContain('1 décembre 2026 à 11:02:03');
  });
});
