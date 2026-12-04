// Unambiguous 32-char alphabet: excludes 0, O, 1, I
export const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const ROOM_CODE_LENGTH = 6;
export const ROOM_TTL_MS = 24 * 60 * 60 * 1000;

export function generateRoomCode(rng = Math.random) {
  let code = '';
  for (let i = 0; i < ROOM_CODE_LENGTH; i += 1) {
    const idx = Math.floor(rng() * ROOM_CODE_ALPHABET.length);
    code += ROOM_CODE_ALPHABET[idx];
  }
  return code;
}

export function normalizeRoomCode(raw) {
  if (typeof raw !== 'string') return '';
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, '');
}

export function isValidRoomCode(raw) {
  const code = normalizeRoomCode(raw);
  if (code.length !== ROOM_CODE_LENGTH) return false;
  for (let i = 0; i < code.length; i += 1) {
    if (!ROOM_CODE_ALPHABET.includes(code[i])) return false;
  }
  return true;
}

export function isRoomExpired(createdAtMs, nowMs = Date.now()) {
  if (typeof createdAtMs !== 'number' || !Number.isFinite(createdAtMs)) {
    return true;
  }
  return nowMs - createdAtMs > ROOM_TTL_MS;
}

export function extractRoomCodeFromHash(hash) {
  if (typeof hash !== 'string') return null;
  const match = hash.match(/^#\/room\/([a-zA-Z0-9]+)\/?$/);
  if (!match) return null;
  const normalized = normalizeRoomCode(match[1]);
  return isValidRoomCode(normalized) ? normalized : null;
}
