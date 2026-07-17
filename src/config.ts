import * as dotenv from 'dotenv';
import * as path from 'path';

dotenv.config();

// Where each user's session is stored (one json file per user).
export const STORAGE_DIR = path.resolve(__dirname, '..', 'storage');

// Shared timeouts (ms)
export const TIMEOUTS = {
  test: 120_000,      // whole test budget, must be larger than navigation
  login: 120_000,     // how long we wait for login, long enough to type an OTP/captcha by hand
  navigation: 30_000, // opening / changing pages
  action: 10_000,     // click, fill, wait for one element
  short: 5_000,       // quick check whether an element is there
};

const BASE_URL = 'https://www.linkedin.com';
export const LOGIN_URL = `${BASE_URL}/login`;
export const JOBS_URL = `${BASE_URL}/jobs`;
export const FEED_URL = `${BASE_URL}/feed/`;

/**
 * Search results URL with the Easy Apply filter already applied (f_AL=true is LinkedIn's
 * Easy Apply filter). We use the URL instead of typing into the search box: the old search box
 * is gone, LinkedIn replaced it with a free-text field, so results are not deterministic.
 * See REPORT.md 3.5.
 */
export function buildEasyApplySearchUrl(keyword: string, location: string): string {
  const params = new URLSearchParams({ keywords: keyword, location, f_AL: 'true' });
  return `${BASE_URL}/jobs/search/?${params.toString()}`;
}

export const HEADLESS = process.env.HEADLESS !== 'false';

export const SEARCH_KEYWORD = process.env.SEARCH_KEYWORD || 'QA Engineer';
export const SEARCH_LOCATION = process.env.SEARCH_LOCATION || 'Vietnam';

// User for this run, defaults to user1.
export const ACTIVE_USER = process.env.TEST_USER || 'user1';

interface UserCredential {
  id: string;
  email: string;
  password: string;
}

// Every user available for testing. To add one: add an entry here plus the matching env vars.
const USERS: Record<string, UserCredential> = {
  user1: {
    id: 'user1',
    email: process.env.LINKEDIN_EMAIL_USER1 || '',
    password: process.env.LINKEDIN_PASSWORD_USER1 || '',
  },
  user2: {
    id: 'user2',
    email: process.env.LINKEDIN_EMAIL_USER2 || '',
    password: process.env.LINKEDIN_PASSWORD_USER2 || '',
  },
};

export function getStoragePath(userId: string): string {
  return path.join(STORAGE_DIR, `${userId}.json`);
}

export function getUser(userId: string): UserCredential {
  const user = USERS[userId];
  if (!user || !user.email || !user.password) {
    throw new Error(
      `No credentials found for user "${userId}". Check your .env file (LINKEDIN_EMAIL_${userId.toUpperCase()} / LINKEDIN_PASSWORD_${userId.toUpperCase()}).`
    );
  }
  return user;
}
