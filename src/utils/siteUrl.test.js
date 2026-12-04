// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it } from 'vitest';
import InfoModal, { INFO_SECTIONS } from '../components/InfoModal.jsx';
import { BRAND_NAME, CONTACT_EMAIL } from '../config/brand.js';
import { getShareUrl, normalizeSiteUrl } from './siteUrl.js';

describe('siteUrl & static info pages', () => {
  it('normalizes VITE_SITE_URL and falls back to window.location.origin when unset', () => {
    expect(normalizeSiteUrl('https://rehued.pages.dev/')).toBe('https://rehued.pages.dev');
    expect(normalizeSiteUrl('  https://preview.rehued.pages.dev/// ')).toBe(
      'https://preview.rehued.pages.dev'
    );
    expect(getShareUrl('https://custom.rehued.example/')).toBe('https://custom.rehued.example');
    expect(getShareUrl('')).toBe(window.location.origin);
    expect(getShareUrl(undefined)).toBe(window.location.origin);
  });

  it('includes perceptual color difference (CIEDE2000) in Scoring copy and covers How to Play, Terms, Privacy', () => {
    const byId = Object.fromEntries(INFO_SECTIONS.map((s) => [s.id, s.paragraphs.join(' ')]));
    expect(byId['how-to-play']).toContain('5 rounds');
    expect(byId.scoring).toContain('perceptual color difference (CIEDE2000)');
    expect(byId.terms).toContain('24 hours');
    expect(byId.privacy).toContain('No signup');
    expect(byId.privacy).toContain('Firebase Anonymous Authentication');
    expect(byId.privacy).toContain('Firestore');
    expect(byId.privacy).toContain('localStorage');
  });

  it('exports BRAND_NAME = "Rehued" and omits mailto link when CONTACT_EMAIL is empty, rendering it when set', async () => {
    expect(BRAND_NAME).toBe('Rehued');
    expect(CONTACT_EMAIL).toBe('');

    const host = document.createElement('div');
    document.body.appendChild(host);
    const root = createRoot(host);
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;

    for (const label of ['Terms', 'Privacy']) {
      await act(async () => {
        root.render(
          createElement(InfoModal, {
            activeSection: label,
            onSelectSection: () => {},
            onClose: () => {},
            contactEmail: '',
          })
        );
      });
      expect(host.querySelector('a[href^="mailto:"]')).toBeNull();
      expect(host.textContent).not.toContain('Contact:');

      await act(async () => {
        root.render(
          createElement(InfoModal, {
            activeSection: label,
            onSelectSection: () => {},
            onClose: () => {},
            contactEmail: 'hello@example.com',
          })
        );
      });
      const link = host.querySelector('a[href="mailto:hello@example.com"]');
      expect(link).not.toBeNull();
      expect(link.textContent).toBe('hello@example.com');
    }

    await act(async () => root.unmount());
    host.remove();
  });
});
