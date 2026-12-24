import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

const sessionCookie = '__Secure-cms-poster';
const browserCookie = '__Secure-cms-poster-browser';
const sessionLifetime = 2 * 60 * 60 * 1000;
const cookieOptions = {
  path: '/api',
  maxAge: sessionLifetime,
  secure: true,
  httpOnly: true,
  sameSite: 'strict',
};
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
  const publicAccess = env.POSTER_PUBLIC_ACCESS === '1';
  const enabled = Boolean(origin && (publicAccess || expectedCode) && env.DASHSCOPE_API_KEY?.trim());
  const browserSecret = publicAccess ? randomBytes(32) : null;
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

  // The token identifies a browser's temporary files. It needs no login or server-side session table.
  function browserSession(req, res) {
    if (!browserSecret) return null;
    const match = req.get('cookie')?.match(
      /(?:^|;\s*)__Secure-cms-poster-browser=([a-f0-9]{40})\.(\d{1,15})\.([a-f0-9]{64})(?:;|$)/,
    );
    const sign = payload => createHmac('sha256', browserSecret).update(payload).digest();
    if (match) {
      const [,id,expiry,signature] = match;
      const expiresAt = Number(expiry);
      if (expiresAt > now() && timingSafeEqual(sign(id + '.' + expiry), Buffer.from(signature,'hex'))) {
        return {id,expiresAt};
      }
    }
    if (!res) return null;

    const id = randomBytes(20).toString('hex');
    const expiresAt = now() + sessionLifetime;
    const payload = id + '.' + expiresAt;
    res.cookie(browserCookie, payload + '.' + sign(payload).toString('hex'), cookieOptions);
    return {id,expiresAt};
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
    res.cookie(sessionCookie, token, cookieOptions);
    return 200;
  }

  return {
    origin,
    enabled,
    publicAccess,
    browserSession,
    authorized,
    unlock,
    allowGeneration: () => allowGeneration() && allowHourlyGeneration(),
    allowChat,
    allowUpload,
  };
}
