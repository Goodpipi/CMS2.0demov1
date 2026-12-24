import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';

const sessionCookie = '__Secure-cms-poster';
const sessionLifetime = 2 * 60 * 60 * 1000;
const maxSessions = 64;

function trustedOrigin(value) {
  if (!value) return null;
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' || url.username || url.password ||
        url.pathname !== '/' || url.search || url.hash) return null;
    return url;
  } catch {
    return null;
  }
}

function rateLimit(maxRequests, windowMs, now) {
  let window = -1;
  let count = 0;
  return () => {
    const current = Math.floor(now() / windowMs);
    if (current !== window) {
      window = current;
      count = 0;
    }
    if (count >= maxRequests) return false;
    count++;
    return true;
  };
}

const digest = value => createHash('sha256').update(value).digest();

export function createPosterAccess(env, now = Date.now) {
  const onRender = env.RENDER === 'true';
  if (!onRender && env.POSTER_PUBLIC_ORIGIN === undefined) return null;

  const origin = trustedOrigin(env.POSTER_PUBLIC_ORIGIN ?? env.RENDER_EXTERNAL_URL);
  const code = env.POSTER_ACCESS_CODE;
  const expectedCode = origin && typeof code === 'string' && code.length >= 20 && code.length <= 256
    ? digest(code)
    : null;
  const enabled = Boolean(expectedCode && env.DASHSCOPE_API_KEY?.trim());
  const sessions = new Map();
  const allowUnlock = rateLimit(8, 60_000, now);
  const allowGeneration = rateLimit(5, 60_000, now);
  const allowHourlyGeneration = rateLimit(24, 60 * 60 * 1000, now);
  const allowChat = rateLimit(20, 60_000, now);
  const allowUpload = rateLimit(20, 60_000, now);

  function authorized(req) {
    const token = req.get('cookie')?.match(/(?:^|;\s*)__Secure-cms-poster=([a-f0-9]{64})(?:;|$)/)?.[1];
    if (!token) return false;
    const expiresAt = sessions.get(token);
    if (expiresAt > now()) return true;
    sessions.delete(token);
    return false;
  }

  function unlock(candidate, res) {
    if (!allowUnlock()) return 429;
    if (!expectedCode || typeof candidate !== 'string' || candidate.length > 256 ||
        !timingSafeEqual(digest(candidate), expectedCode)) {
      return 401;
    }

    const timestamp = now();
    for (const [token, expiresAt] of sessions) {
      if (expiresAt <= timestamp) sessions.delete(token);
    }
    if (sessions.size >= maxSessions) sessions.delete(sessions.keys().next().value);
    const token = randomBytes(32).toString('hex');
    sessions.set(token, timestamp + sessionLifetime);
    res.cookie(sessionCookie, token, {
      path: '/api',
      maxAge: sessionLifetime,
      secure: true,
      httpOnly: true,
      sameSite: 'strict',
    });
    return 200;
  }

  return {
    origin,
    enabled,
    authorized,
    unlock,
    allowGeneration: () => allowGeneration() && allowHourlyGeneration(),
    allowChat,
    allowUpload,
  };
}
