import { describe, expect, it } from 'vitest';
import {
  ROOM_CODE_ALPHABET,
  ROOM_TTL_MS,
  extractRoomCodeFromHash,
  generateRoomCode,
  isRoomExpired,
  isValidRoomCode,
} from './roomCode.js';
import { sanitizePlayerName, validatePlayerName } from './playerName.js';

describe('roomCode & playerName helpers', () => {
  it('generates 6-char room codes with no 0, O, 1, or I', () => {
    for (let i = 0; i < 200; i += 1) {
      const code = generateRoomCode();
      expect(code).toHaveLength(6);
      expect(code).not.toMatch(/[0O1I]/);
      expect(isValidRoomCode(code)).toBe(true);
      for (const ch of code) {
        expect(ROOM_CODE_ALPHABET).toContain(ch);
      }
    }

    expect(isValidRoomCode('AB0DEF')).toBe(false);
    expect(isValidRoomCode('ABODEF')).toBe(false);
    expect(isValidRoomCode('AB1DEF')).toBe(false);
    expect(isValidRoomCode('ABIDEF')).toBe(false);
    expect(isValidRoomCode('ABCDE')).toBe(false);
  });

  it('checks 24h room expiration and parses #/room/<code> hashes', () => {
    const now = 1_700_000_000_000;
    expect(isRoomExpired(now - 1000, now)).toBe(false);
    expect(isRoomExpired(now - ROOM_TTL_MS, now)).toBe(false);
    expect(isRoomExpired(now - ROOM_TTL_MS - 1, now)).toBe(true);

    expect(extractRoomCodeFromHash('#/room/ab23cd')).toBe('AB23CD');
    expect(extractRoomCodeFromHash('#/room/ab01cd')).toBeNull();
    expect(extractRoomCodeFromHash('#/calibrate')).toBeNull();
  });

  it('sanitizes and validates player names (2-16 chars, trimmed, no HTML)', () => {
    expect(sanitizePlayerName('  <b>Alex</b>  ')).toBe('Alex');
    expect(validatePlayerName('  <b>Alex</b>  ')).toEqual({
      valid: true,
      clean: 'Alex',
      error: null,
    });
    expect(validatePlayerName(' A ').valid).toBe(false);
    expect(validatePlayerName('<script>').valid).toBe(false);
    expect(validatePlayerName('12345678901234567').valid).toBe(false);
  });
});
