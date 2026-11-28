import type { VercelRequest, VercelResponse } from '@vercel/node';
import { getServerConfig } from '../_lib/config.js';
import { createSessionToken, normalizeRole, setSessionCookie } from '../_lib/auth.js';

interface LoginBody {
  username?: string;
  password?: string;
  rememberMe?: boolean;
}

interface GasLoginResponse {
  success?: boolean;
  message?: string;
  user?: {
    username?: string;
    name?: string;
    role?: string;
    loginTime?: string;
  };
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ success: false, message: 'Method not allowed.' });
  }

  try {
    const body = (typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {}) as LoginBody;
    const username = (body.username || '').trim();
    const password = (body.password || '').trim();
    const rememberMe = body.rememberMe !== false;

    if (!username || !password) {
      return res.status(400).json({ success: false, message: 'Username dan password tidak boleh kosong.' });
    }

    const cfg = getServerConfig();

    // Development-only bypass (strictly blocked in production / Vercel)
    if (!cfg.isProduction && process.env.DEV_BYPASS_LOGIN === 'true') {
      const role = username.toLowerCase() === 'admin' ? 'Admin' : 'User';
      const user = {
        username,
        name: role === 'Admin' ? 'Local Admin (Dev)' : 'Local Staff (Dev)',
        role: role as 'Admin' | 'User',
        loginTime: new Date().toISOString(),
      };
      const { token, maxAgeSeconds } = createSessionToken(user, rememberMe);
      setSessionCookie(res, token, maxAgeSeconds, rememberMe);
      return res.status(200).json({ success: true, message: 'Login berhasil (dev mode).', user });
    }

    if (!cfg.gasWebAppUrl) {
      return res.status(503).json({
        success: false,
        message: 'Server login (GAS_WEBAPP_URL) belum dikonfigurasi oleh administrator.',
      });
    }

    // Forward credentials to Google Apps Script via HTTP POST (never GET query params)
    const gasRes = await fetch(cfg.gasWebAppUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      redirect: 'follow',
      body: JSON.stringify({
        action: 'login',
        username,
        password,
      }),
    });

    if (!gasRes.ok) {
      return res.status(502).json({
        success: false,
        message: `Server autentikasi tidak merespons dengan benar (${gasRes.status}).`,
      });
    }

    const gasData = (await gasRes.json()) as GasLoginResponse;
    if (!gasData.success || !gasData.user) {
      return res.status(401).json({
        success: false,
        message: gasData.message || 'Username atau password salah.',
      });
    }

    const sessionUser = {
      username: gasData.user.username || username,
      name: gasData.user.name || username,
      role: normalizeRole(gasData.user.role),
      loginTime: gasData.user.loginTime || new Date().toISOString(),
    };

    const { token, maxAgeSeconds } = createSessionToken(sessionUser, rememberMe);
    setSessionCookie(res, token, maxAgeSeconds, rememberMe);

    return res.status(200).json({
      success: true,
      message: gasData.message || 'Login berhasil!',
      user: sessionUser,
    });
  } catch (error) {
    console.error('Login API error:', error);
    return res.status(500).json({
      success: false,
      message: 'Terjadi kesalahan pada server saat memverifikasi login.',
    });
  }
}
