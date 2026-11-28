import crypto from 'node:crypto';
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { getServerConfig } from './config.js';

export interface SessionUser {
  username: string;
  name: string;
  role: 'Admin' | 'User';
  loginTime: string;
}

interface SessionPayload extends SessionUser {
  iat: number;
  exp: number;
}

const COOKIE_NAME = 'mb_session';

function base64UrlEncode(input: string | Buffer): string {
  return Buffer.from(input)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
}

function base64UrlDecode(input: string): string {
  const padded = input.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  return Buffer.from(padded + '='.repeat(padLen), 'base64').toString('utf8');
}

function sign(data: string, secret: string): string {
  return base64UrlEncode(crypto.createHmac('sha256', secret).update(data).digest());
}

export function normalizeRole(rawRole: unknown): 'Admin' | 'User' {
  const value = String(rawRole || '').trim().toLowerCase();
  return value === 'admin' || value === 'administrator' ? 'Admin' : 'User';
}

export function createSessionToken(user: SessionUser, rememberMe: boolean): { token: string; maxAgeSeconds: number } {
  const { authSecret } = getServerConfig();
  const maxAgeSeconds = rememberMe ? 60 * 60 * 24 * 7 : 60 * 60 * 12; // 7d or 12h
  const now = Math.floor(Date.now() / 1000);

  const payload: SessionPayload = {
    username: user.username,
    name: user.name,
    role: normalizeRole(user.role),
    loginTime: user.loginTime || new Date().toISOString(),
    iat: now,
    exp: now + maxAgeSeconds,
  };

  const encoded = base64UrlEncode(JSON.stringify(payload));
  const signature = sign(encoded, authSecret);
  return { token: `${encoded}.${signature}`, maxAgeSeconds };
}

export function verifySessionToken(token: string): SessionUser | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 2) return null;

    const [encoded, providedSig] = parts;
    const { authSecret } = getServerConfig();
    const expectedSig = sign(encoded, authSecret);

    const a = Buffer.from(providedSig, 'utf8');
    const b = Buffer.from(expectedSig, 'utf8');
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      return null;
    }

    const payload = JSON.parse(base64UrlDecode(encoded)) as SessionPayload;
    if (!payload.exp || payload.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }

    return {
      username: payload.username,
      name: payload.name,
      role: normalizeRole(payload.role),
      loginTime: payload.loginTime,
    };
  } catch {
    return null;
  }
}

function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const cookies: Record<string, string> = {};
  if (!cookieHeader) return cookies;
  for (const part of cookieHeader.split(';')) {
    const eqIndex = part.indexOf('=');
    if (eqIndex === -1) continue;
    const key = part.slice(0, eqIndex).trim();
    const val = part.slice(eqIndex + 1).trim();
    if (key) cookies[key] = decodeURIComponent(val);
  }
  return cookies;
}

export function setSessionCookie(res: VercelResponse, token: string, maxAgeSeconds: number, rememberMe: boolean): void {
  const { isProduction } = getServerConfig();
  const attributes = [
    `${COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
  ];
  if (rememberMe) {
    attributes.push(`Max-Age=${maxAgeSeconds}`);
  }
  if (isProduction) {
    attributes.push('Secure');
  }
  res.setHeader('Set-Cookie', attributes.join('; '));
}

export function clearSessionCookie(res: VercelResponse): void {
  const { isProduction } = getServerConfig();
  const attributes = [
    `${COOKIE_NAME}=`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    'Max-Age=0',
  ];
  if (isProduction) {
    attributes.push('Secure');
  }
  res.setHeader('Set-Cookie', attributes.join('; '));
}

export function getSessionUser(req: VercelRequest): SessionUser | null {
  const cookies = parseCookies(req.headers.cookie);
  const token = cookies[COOKIE_NAME];
  if (!token) return null;
  return verifySessionToken(token);
}

export function requireAuth(req: VercelRequest, res: VercelResponse): SessionUser | null {
  const user = getSessionUser(req);
  if (!user) {
    res.status(401).json({ success: false, message: 'Sesi tidak valid atau telah berakhir. Silakan login kembali.' });
    return null;
  }
  return user;
}

export function requireAdmin(req: VercelRequest, res: VercelResponse): SessionUser | null {
  const user = requireAuth(req, res);
  if (!user) return null;
  if (user.role !== 'Admin') {
    res.status(403).json({ success: false, message: 'Akses ditolak. Fitur ini hanya tersedia untuk Administrator.' });
    return null;
  }
  return user;
}
