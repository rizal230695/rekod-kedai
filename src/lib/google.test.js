import { describe, it, expect } from 'vitest';
import { adaSkopDrive, skopTidakCukup } from './google.js';

const DRIVE = 'https://www.googleapis.com/auth/drive.file';

describe('adaSkopDrive', () => {
  it('terima token yang ada skop drive.file', () => {
    expect(adaSkopDrive(`email openid ${DRIVE} https://www.googleapis.com/auth/userinfo.email`)).toBe(true);
  });

  it('tolak token bila petak Drive tidak ditanda', () => {
    expect(adaSkopDrive('email openid https://www.googleapis.com/auth/userinfo.email')).toBe(false);
  });

  it('tolak skop kosong atau tiada', () => {
    expect(adaSkopDrive('')).toBe(false);
    expect(adaSkopDrive(undefined)).toBe(false);
  });

  it('tidak keliru dengan skop Drive lain yang lebih panjang', () => {
    expect(adaSkopDrive('https://www.googleapis.com/auth/drive.file.extra')).toBe(false);
  });
});

describe('skopTidakCukup', () => {
  it('kenal ralat 403 skop tidak cukup daripada Drive dan Sheets', () => {
    expect(skopTidakCukup({
      error: {
        code: 403,
        message: 'Request had insufficient authentication scopes.',
        status: 'PERMISSION_DENIED',
        details: [{ '@type': 'type.googleapis.com/google.rpc.ErrorInfo', reason: 'ACCESS_TOKEN_SCOPE_INSUFFICIENT' }]
      }
    })).toBe(true);
    expect(skopTidakCukup({
      error: { code: 403, message: 'Insufficient Permission', errors: [{ reason: 'insufficientPermissions' }] }
    })).toBe(true);
  });

  it('abaikan ralat 403 lain, contohnya kuota', () => {
    expect(skopTidakCukup({
      error: { code: 403, message: 'User rate limit exceeded.', errors: [{ reason: 'userRateLimitExceeded' }] }
    })).toBe(false);
    expect(skopTidakCukup(null)).toBe(false);
  });
});
