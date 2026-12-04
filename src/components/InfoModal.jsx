import { CONTACT_EMAIL } from '../config/brand';
import Modal from './Modal';

export const INFO_SECTIONS = [
  {
    id: 'how-to-play',
    label: 'How to Play',
    title: 'How to Play',
    paragraphs: [
      'Each game runs 5 rounds. On each round, study the full-bleed color field before the timer reaches zero — 5 seconds in Easy and Daily, or 2 seconds in Hard.',
      'Once the countdown ends, mix your match using the three vertical channels: Hue (spectrum position), Saturation (color richness), and Brightness (lightness).',
      'Solo plays random targets anytime. Daily deals everyone worldwide the same 5 seeded swatches per UTC day (one attempt per day). Multiplayer creates a 6-character seeded room to compare runs with friends.',
    ],
  },
  {
    id: 'scoring',
    label: 'Scoring',
    title: 'Scoring',
    paragraphs: [
      'Each guess is converted from HSB to sRGB and CIELAB (D65) and scored by perceptual color difference (CIEDE2000) with standard weights (kL = kC = kH = 1).',
      'Delta E maps through a smooth monotone curve from 0.0 to 10.0: ΔE ≤ 1.0 = 10.0, 2.3 ≈ 9.5 (one just-noticeable difference), 5.0 = 8.5, 10.0 = 7.0, 20.0 = 4.5, 35.0 = 1.3, and ≥ 48.0 = 0.0. Any ΔE above 1.0 is capped at 9.9. Round scores are rounded once to 1 decimal and summed for a 50.0 maximum.',
      'Letter grades over 50.0: S (44.5+), A (42.5–44.4), B (41.0–42.4), C (30.0–40.9), and D (below 30.0).',
    ],
  },
  {
    id: 'terms',
    label: 'Terms',
    title: 'Terms',
    paragraphs: [
      'This game is provided free of charge for casual play with no account registration required.',
      'Daily mode enforces one attempt per UTC day: reloading or leaving mid-round forfeits the active round with 0 points so leaderboard scores stay consistent.',
      'Multiplayer rooms expire 24 hours after creation. Keep nicknames concise (2–16 plain-text characters). The service is provided as-is without uptime warranties.',
    ],
  },
  {
    id: 'privacy',
    label: 'Privacy',
    title: 'Privacy',
    paragraphs: [
      'No signup, email address, password, or third-party ad tracking is used.',
      'When online features are active, the app signs in via Firebase Anonymous Authentication (an anonymous session UID) strictly to link your chosen nickname and leaderboard/room submissions.',
      'Your nickname, Daily leaderboard submissions, and Multiplayer room scores are stored in Google Cloud Firestore. Your device also stores your Solo history, Daily session state, theme choice, and nickname locally in localStorage.',
    ],
  },
];

export default function InfoModal({
  activeSection,
  onSelectSection,
  onClose,
  contactEmail = CONTACT_EMAIL,
}) {
  const current =
    INFO_SECTIONS.find((s) => s.label === activeSection) || INFO_SECTIONS[0];
  const trimmedEmail = typeof contactEmail === 'string' ? contactEmail.trim() : '';
  const showContact =
    trimmedEmail.length > 0 && (current.id === 'terms' || current.id === 'privacy');

  return (
    <Modal
      isOpen={Boolean(activeSection)}
      onClose={onClose}
      titleId="info-modal-title"
      title={current.title}
      closeLabel="Close information dialog"
      maxWidthClass="max-w-lg"
    >
      <div className="flex flex-wrap gap-1.5">
        {INFO_SECTIONS.map((section) => {
          const active = section.id === current.id;
          return (
            <button
              key={section.id}
              type="button"
              onClick={() => onSelectSection?.(section.label)}
              className={`min-h-[44px] rounded-[4px] border px-3 py-1.5 text-[length:var(--text-xs)] font-medium transition-colors duration-150 cursor-pointer ${
                active
                  ? 'border-[var(--ink)] bg-[var(--ink)] font-bold text-[var(--bg)]'
                  : 'border-[var(--line)] bg-[var(--bg)] text-[var(--muted)] hover:border-[var(--ink)] hover:text-[var(--ink)]'
              }`}
            >
              {section.label}
            </button>
          );
        })}
      </div>

      <article className="mt-5 max-w-[65ch] space-y-3 text-[length:var(--text-sm)] leading-relaxed text-[var(--ink)]">
        {current.paragraphs.map((p, idx) => (
          <p key={idx}>{p}</p>
        ))}
        {showContact && (
          <p>
            Contact:{' '}
            <a
              href={`mailto:${trimmedEmail}`}
              className="underline decoration-[var(--line)] underline-offset-4 hover:decoration-[var(--ink)]"
            >
              {trimmedEmail}
            </a>
          </p>
        )}
      </article>

      <div className="mt-6 flex justify-end">
        <button
          type="button"
          onClick={onClose}
          className="min-h-[44px] rounded-[4px] border border-[var(--ink)] bg-[var(--accent)] px-5 py-2 text-[length:var(--text-xs)] font-bold text-[var(--accent-ink)] transition-opacity duration-150 hover:opacity-90 cursor-pointer"
        >
          Close
        </button>
      </div>
    </Modal>
  );
}
