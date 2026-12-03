import type { NextFunction, Request, Response } from 'express';

export interface RateLimiterOptions {
  windowMs?: number;
  maxRequests?: number;
  now?: () => number;
}

export interface RateLimitEntry {
  timestamps: number[];
}

const DEFAULT_WINDOW_MS = 60_000;
const DEFAULT_MAX_REQUESTS = 30;
const MAX_TRACKED_CLIENTS = 5_000;

export function getClientIp(req: Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim().length > 0) {
    return forwarded.split(',')[0].trim().slice(0, 64);
  }
  if (Array.isArray(forwarded) && forwarded.length > 0) {
    return String(forwarded[0]).trim().slice(0, 64);
  }
  return (req.ip || req.socket?.remoteAddress || 'unknown').slice(0, 64);
}

export function createSecurityHeadersMiddleware() {
  return (req: Request, res: Response, next: NextFunction) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('X-DNS-Prefetch-Control', 'off');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    res.setHeader(
      'Content-Security-Policy',
      "base-uri 'self'; object-src 'none'; form-action 'self'; frame-ancestors 'self' https://*.google.com https://aistudio.google.com https://*.googleusercontent.com"
    );
    if (req.path.startsWith('/api/')) {
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
      res.setHeader('Pragma', 'no-cache');
    }
    next();
  };
}

export function isOriginAllowed(origin: string, req: Request, extraOrigins: string[] = []): boolean {
  let parsedOrigin: URL;
  try {
    parsedOrigin = new URL(origin);
  } catch {
    return false;
  }

  if (parsedOrigin.protocol !== 'https:' && parsedOrigin.protocol !== 'http:') {
    return false;
  }

  const hostHeader = typeof req.headers.host === 'string' ? req.headers.host.trim() : '';
  if (hostHeader && parsedOrigin.host === hostHeader) {
    return true;
  }

  const appUrl = (process.env.APP_URL || '').trim();
  if (appUrl && appUrl !== 'MY_APP_URL') {
    try {
      if (new URL(appUrl).origin === parsedOrigin.origin) {
        return true;
      }
    } catch {
      // ignore invalid APP_URL
    }
  }

  if (
    process.env.NODE_ENV !== 'production' &&
    (parsedOrigin.hostname === 'localhost' || parsedOrigin.hostname === '127.0.0.1')
  ) {
    return true;
  }

  return extraOrigins.includes(parsedOrigin.origin);
}

export function createCorsMiddleware(allowedOrigins: string[] = []) {
  return (req: Request, res: Response, next: NextFunction) => {
    const originHeader = req.headers.origin;
    if (!originHeader) {
      return next();
    }

    const origin = Array.isArray(originHeader) ? originHeader[0] : originHeader;
    if (!isOriginAllowed(origin, req, allowedOrigins)) {
      if (req.path.startsWith('/api/') || req.method === 'OPTIONS') {
        return res.status(401).json({
          code: 'CORS_ORIGIN_DENIED',
          error: 'Cross-origin request origin is not authorized.',
        });
      }
      return next();
    }

    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

    if (req.method === 'OPTIONS') {
      return res.status(204).end();
    }
    return next();
  };
}

export function createRateLimiter(options: RateLimiterOptions = {}) {
  const windowMs = Math.max(1_000, options.windowMs ?? DEFAULT_WINDOW_MS);
  const maxRequests = Math.max(1, options.maxRequests ?? DEFAULT_MAX_REQUESTS);
  const nowFn = options.now ?? (() => Date.now());
  const clients = new Map<string, RateLimitEntry>();

  const pruneOldEntries = (cutoff: number) => {
    for (const [ip, entry] of clients.entries()) {
      const recent = entry.timestamps.filter((t) => t > cutoff);
      if (recent.length === 0) {
        clients.delete(ip);
      } else {
        entry.timestamps = recent;
      }
    }
  };

  return (req: Request, res: Response, next: NextFunction) => {
    const now = nowFn();
    const cutoff = now - windowMs;
    const ip = getClientIp(req);

    if (clients.size >= MAX_TRACKED_CLIENTS && !clients.has(ip)) {
      pruneOldEntries(cutoff);
      if (clients.size >= MAX_TRACKED_CLIENTS) {
        const oldestKey = clients.keys().next().value;
        if (oldestKey) clients.delete(oldestKey);
      }
    }

    const existing = clients.get(ip);
    const activeTimestamps = existing
      ? existing.timestamps.filter((t) => t > cutoff)
      : [];

    if (activeTimestamps.length >= maxRequests) {
      const oldestActive = activeTimestamps[0] ?? now;
      const retryAfterSec = Math.max(1, Math.ceil((oldestActive + windowMs - now) / 1000));
      res.setHeader('Retry-After', String(retryAfterSec));
      res.setHeader('X-RateLimit-Limit', String(maxRequests));
      res.setHeader('X-RateLimit-Remaining', '0');
      res.setHeader('X-RateLimit-Reset', String(Math.ceil((oldestActive + windowMs) / 1000)));
      return res.status(429).json({
        code: 'RATE_LIMITED',
        error: `Too many AI requests. Please wait ${retryAfterSec}s before trying again, or continue with local recommendations.`,
      });
    }

    activeTimestamps.push(now);
    clients.set(ip, { timestamps: activeTimestamps });

    res.setHeader('X-RateLimit-Limit', String(maxRequests));
    res.setHeader('X-RateLimit-Remaining', String(Math.max(0, maxRequests - activeTimestamps.length)));
    res.setHeader('X-RateLimit-Reset', String(Math.ceil((now + windowMs) / 1000)));
    return next();
  };
}
