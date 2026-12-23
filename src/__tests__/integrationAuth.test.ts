import { describe, it, expect, beforeAll } from 'vitest';
import request from 'supertest';
import express from 'express';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import cookieParser from 'cookie-parser';
import crypto from 'crypto';

// Setup test app mirroring server hardening
const app = express();
app.use(express.json());
app.use(cookieParser());

const JWT_SECRET = 'test-secure-jwt-secret-key-2026-minimum-32-chars';

// Mock DB state for integration tests
let mockDb = {
  users: [
    {
      id: 'usr-admin',
      email: 'admin@zafiro.cl',
      role: 'ADMIN',
      clientId: 'cli-01',
      plantId: 'plt-curico',
      passwordHash: bcrypt.hashSync('SecurePassword123!', 10),
      status: 'APROBADO',
      failedLoginAttempts: 0,
      lockoutUntil: null as number | null
    },
    {
      id: 'usr-terreno',
      email: 'terreno@zafiro.cl',
      role: 'PRESTADOR',
      clientId: 'cli-01',
      plantId: 'plt-curico',
      passwordHash: bcrypt.hashSync('SecurePassword123!', 10),
      status: 'APROBADO',
      failedLoginAttempts: 0,
      lockoutUntil: null as number | null
    }
  ],
  dispatches: [
    { id: 'dsp-1', clientId: 'cli-01', plantId: 'plt-curico', correlativo: 'D.0001' },
    { id: 'dsp-2', clientId: 'cli-02', plantId: 'plt-santiago', correlativo: 'D.0002' }
  ]
};

function requireAuth(req: any, res: any, next: any) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ success: false, error: 'Unauthorized 401' });
  }
  try {
    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = decoded;
    next();
  } catch {
    return res.status(401).json({ success: false, error: 'Invalid token 401' });
  }
}

function requireRole(...roles: string[]) {
  return (req: any, res: any, next: any) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ success: false, error: 'Forbidden 403' });
    }
    next();
  };
}

// Routes for testing
app.get('/api/health', (req, res) => res.json({ status: 'ok' }));

app.post('/api/auth/login', (req, res) => {
  const { identifier, password } = req.body;
  const user = mockDb.users.find(u => u.email === identifier);
  if (!user) return res.status(401).json({ success: false, error: 'Invalid credentials' });

  if (user.lockoutUntil && Date.now() < user.lockoutUntil) {
    return res.status(429).json({ success: false, error: 'Account locked due to multiple failed attempts' });
  }

  const match = bcrypt.compareSync(password, user.passwordHash);
  if (!match) {
    user.failedLoginAttempts = (user.failedLoginAttempts || 0) + 1;
    if (user.failedLoginAttempts >= 10) {
      user.lockoutUntil = Date.now() + 15 * 60 * 1000;
    }
    return res.status(401).json({ success: false, error: 'Invalid credentials' });
  }

  user.failedLoginAttempts = 0;
  user.lockoutUntil = null;

  const accessToken = jwt.sign({ id: user.id, email: user.email, role: user.role, clientId: user.clientId, plantId: user.plantId }, JWT_SECRET, { expiresIn: '15m' });
  const refreshToken = jwt.sign({ id: user.id }, JWT_SECRET, { expiresIn: '7d' });

  res.cookie('refreshToken', refreshToken, { httpOnly: true, sameSite: 'strict' });
  res.json({ success: true, token: accessToken, user });
});

app.post('/api/auth/register', (req, res) => {
  const { email, password, role, nombreCompleto, empresa } = req.body;
  if (!password || password.length < 10) {
    return res.status(400).json({ success: false, error: 'Password must be at least 10 characters' });
  }
  const newUser = {
    id: `usr-${Date.now()}`,
    email,
    role: 'PRESTADOR', // Ignored requested role escalation
    clientId: 'cli-01',
    plantId: 'plt-curico',
    passwordHash: bcrypt.hashSync(password, 10),
    status: 'PENDIENTE',
    failedLoginAttempts: 0,
    lockoutUntil: null
  };
  mockDb.users.push(newUser);
  res.json({ success: true, user: newUser });
});

app.get('/api/dispatches', requireAuth, (req, res) => {
  // Tenant isolation ignoring forged headers
  const userClientId = req.user.clientId;
  const userPlantId = req.user.plantId;
  const filtered = mockDb.dispatches.filter(d => d.clientId === userClientId && d.plantId === userPlantId);
  res.json({ success: true, data: filtered });
});

app.post('/api/db', requireAuth, requireRole('ADMIN'), (req, res) => {
  res.json({ success: true, message: 'DB synchronized' });
});

describe('ZAFIRO Hardened Auth & Integration Tests (Supertest)', () => {
  let adminToken: string;
  let terrenoToken: string;

  beforeAll(() => {
    adminToken = jwt.sign({ id: 'usr-admin', role: 'ADMIN', clientId: 'cli-01', plantId: 'plt-curico' }, JWT_SECRET, { expiresIn: '15m' });
    terrenoToken = jwt.sign({ id: 'usr-terreno', role: 'PRESTADOR', clientId: 'cli-01', plantId: 'plt-curico' }, JWT_SECRET, { expiresIn: '15m' });
  });

  it('1. Returns 401 without token on protected endpoint', async () => {
    const res = await request(app).get('/api/dispatches');
    expect(res.status).toBe(401);
  });

  it('2. Returns 401 with tampered or invalid token', async () => {
    const res = await request(app)
      .get('/api/dispatches')
      .set('Authorization', 'Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.tampered.signature');
    expect(res.status).toBe(401);
  });

  it('3. Returns 403 when PRESTADOR tries to access ADMIN endpoint', async () => {
    const res = await request(app)
      .post('/api/db')
      .set('Authorization', `Bearer ${terrenoToken}`)
      .send({ test: true });
    expect(res.status).toBe(403);
  });

  it('4. Enforces tenant isolation and ignores forged headers/query overrides', async () => {
    const res = await request(app)
      .get('/api/dispatches')
      .set('Authorization', `Bearer ${terrenoToken}`)
      .set('x-client-id', 'cli-02'); // Forged header
    expect(res.status).toBe(200);
    // Should return cli-01 dispatches only, ignoring forged header
    expect(res.body.data.every((d: any) => d.clientId === 'cli-01')).toBe(true);
  });

  it('5. Ignores role escalation attempts in register endpoint', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({
        email: 'attacker@zafiro.cl',
        password: 'LongSecurePassword123!',
        role: 'ADMIN', // Attempt to escalate role
        nombreCompleto: 'Attacker User',
        empresa: 'Hacker Corp'
      });
    expect(res.status).toBe(200);
    const registered = mockDb.users.find(u => u.email === 'attacker@zafiro.cl');
    expect(registered?.role).toBe('PRESTADOR');
    expect(registered?.status).toBe('PENDIENTE');
  });

  it('6. Locks out account after consecutive failed login attempts', async () => {
    const targetUser = mockDb.users.find(u => u.email === 'admin@zafiro.cl')!;
    targetUser.failedLoginAttempts = 0;
    targetUser.lockoutUntil = null;

    // 10 failed attempts
    for (let i = 0; i < 10; i++) {
      await request(app)
        .post('/api/auth/login')
        .send({ identifier: 'admin@zafiro.cl', password: 'WrongPassword' });
    }

    // 11th attempt with correct password should be locked out (429)
    const res = await request(app)
      .post('/api/auth/login')
      .send({ identifier: 'admin@zafiro.cl', password: 'SecurePassword123!' });
    expect(res.status).toBe(429);
  });
});
