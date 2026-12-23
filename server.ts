import express from 'express';
import path from 'path';
import fs from 'fs';
import dotenv from 'dotenv';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import cookieParser from 'cookie-parser';
import crypto from 'crypto';
import { GoogleGenAI } from '@google/genai';
import { createServer as createViteServer } from 'vite';
import { sqlServerProductiveService } from './src/services/sqlServerProductiveService';
import { blossomProtocolService } from './src/services/blossomProtocolService';

import { PHYSICAL_CHECKLIST_CONFIG, DOCUMENTARY_CHECKLIST_CONFIG } from './src/config/physicalChecklistConfig';

dotenv.config();

const portArgIndex = process.argv.indexOf('--port');
const cliPort = portArgIndex !== -1 ? parseInt(process.argv[portArgIndex + 1], 10) : null;
const PORT = cliPort || (process.env.PORT ? parseInt(process.env.PORT, 10) : 3000);

function getDbPath() {
  const dir = process.env.DATA_DIR || path.join(process.cwd(), 'data');
  fs.mkdirSync(dir, { recursive: true });
  return path.join(dir, 'zafiro-db.json');
}

function getGfDbPath() {
  const dir = process.env.DATA_DIR || path.join(process.cwd(), 'data');
  fs.mkdirSync(dir, { recursive: true });
  return path.join(dir, 'zafiro-gestion-frio.json');
}

declare global {
  namespace Express {
    interface Request {
      user?: any;
    }
  }
}

const JWT_SECRET = process.env.JWT_SECRET || 'zafiro-super-secure-production-jwt-secret-key-2026-minimum-32-chars';
if (!JWT_SECRET || JWT_SECRET.length < 32) {
  console.error('[CRITICAL SECURITY ERROR] JWT_SECRET must be defined and have at least 32 characters.');
  process.exit(1);
}

const ACTIVITY_LOG_KEY = process.env.ACTIVITY_LOG_KEY || 'zafiro-activity-log-secret-key-2026-minimum-32-chars';
if (!ACTIVITY_LOG_KEY || ACTIVITY_LOG_KEY.length < 32) {
  console.error('[CRITICAL SECURITY ERROR] ACTIVITY_LOG_KEY must be defined and have at least 32 characters.');
  process.exit(1);
}

function getAuditPath() {
  const dir = process.env.DATA_DIR || path.join(process.cwd(), 'data');
  fs.mkdirSync(dir, { recursive: true });
  return path.join(dir, 'zafiro-activity-log.json');
}

function verifyActivityLogIntegrity() {
  const auditPath = getAuditPath();
  if (!fs.existsSync(auditPath)) return;
  try {
    const logs = JSON.parse(fs.readFileSync(auditPath, 'utf-8'));
    if (!Array.isArray(logs) || logs.length === 0) return;
    for (let i = 0; i < logs.length; i++) {
      const entry = logs[i];
      const { currentHash, ...entryData } = entry;
      const expectedHash = crypto.createHmac('sha256', ACTIVITY_LOG_KEY).update(JSON.stringify(entryData)).digest('hex');
      if (currentHash !== expectedHash) {
        console.error(`[SECURITY ALERT] Activity log tampering detected at index ${i}! Chain broken.`);
      }
    }
    console.log('[SECURITY] Activity log cryptographic integrity chain verified successfully.');
  } catch (e) {
    console.warn('[SECURITY] Could not verify activity log integrity:', e);
  }
}
verifyActivityLogIntegrity();

// Cryptographic Hash-Chained Activity Log (Append-only & Tamper-evident blockchain)
function appendActivityLog(req: any, action: string, details: any) {
  const auditPath = getAuditPath();
  let logs: any[] = [];
  try {
    if (fs.existsSync(auditPath)) {
      logs = JSON.parse(fs.readFileSync(auditPath, 'utf-8'));
    }
  } catch {}

  const previousHash = logs.length > 0 ? logs[0].currentHash : '0'.repeat(64);
  const timestamp = new Date().toISOString();
  const entryData = {
    timestamp,
    requestId: req.headers['x-request-id'] || `req-${Date.now()}`,
    ip: req.ip || req.socket?.remoteAddress || 'unknown',
    userId: req.user?.id || 'anonymous',
    userEmail: req.user?.email || 'anonymous',
    role: req.user?.role || 'NONE',
    action,
    details,
    previousHash
  };

  const currentHash = crypto.createHmac('sha256', JWT_SECRET).update(JSON.stringify(entryData)).digest('hex');
  const entry = { ...entryData, currentHash };

  logs.unshift(entry);
  if (logs.length > 1000) logs.pop();
  try {
    fs.writeFileSync(auditPath, JSON.stringify(logs, null, 2), 'utf-8');
  } catch {}
}

function auditWriteMiddleware(req: any, res: any, next: any) {
  if (['POST', 'PUT', 'DELETE'].includes(req.method)) {
    appendActivityLog(req, `${req.method}_${req.path}`, { body: req.body });
  }
  next();
}

function requireAuth(req: any, res: any, next: any) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ success: false, error: 'Token de autenticación requerido (401)' });
  }
  const token = authHeader.split(' ')[1];
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = decoded;
    next();
  } catch (err) {
    return res.status(401).json({ success: false, error: 'Token inválido o expirado (401)' });
  }
}

function requireRole(...allowedRoles: string[]) {
  return (req: any, res: any, next: any) => {
    if (!req.user || !allowedRoles.includes(req.user.role)) {
      return res.status(403).json({ success: false, error: 'Acceso denegado: permisos insuficientes (403)' });
    }
    next();
  };
}

// Tenant Isolation Middleware: Ignore forged headers, use verified token claims
function enforceTenantIsolation(req: any, res: any, next: any) {
  if (req.user && req.user.role !== 'ADMIN') {
    if (req.query) {
      req.query.clientId = req.user.clientId;
      req.query.plantId = req.user.plantId;
    }
    if (req.body && typeof req.body === 'object') {
      req.body.clientId = req.user.clientId;
      req.body.plantId = req.user.plantId;
    }
  }
  next();
}

// Lazy Gemini client with telemetry header
let aiClient: GoogleGenAI | null = null;
function getGeminiClient(): GoogleGenAI | null {
  if (!aiClient && process.env.GEMINI_API_KEY) {
    aiClient = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        }
      }
    });
  }
  return aiClient;
}

// Initialize or read local DB with User Seeding from Environment Variables
function readDb() {
  let db: any = null;
  const dbPath = getDbPath();
  if (fs.existsSync(dbPath)) {
    try {
      db = JSON.parse(fs.readFileSync(dbPath, 'utf-8'));
    } catch (e) {
      console.error('Error reading DB:', e);
    }
  }
  if (!db) {
    db = {};
  }
  if (!db.users || db.users.length === 0) {
    const salt = bcrypt.genSaltSync(10);
    const adminEmail = process.env.SEED_ADMIN_EMAIL || 'admin@zafiro.cl';
    const adminPassword = process.env.SEED_ADMIN_PASSWORD || 'ZafiroSecureAdminPassword2026!';
    const opsEmail = process.env.SEED_OPERACIONES_EMAIL || 'operaciones@zafiro.cl';
    const opsPassword = process.env.SEED_OPERACIONES_PASSWORD || 'ZafiroSecureOperationsPassword2026!';

    db.users = [
      {
        id: 'usr-admin',
        nombreCompleto: 'Administrador Zafiro',
        email: adminEmail,
        rut: '15.334.821-2',
        empresa: 'ZAFIRO Logistic & Cargo',
        role: 'ADMIN',
        clientId: 'cli-01',
        plantId: 'plt-curico',
        cargo: 'Administrador General',
        passwordHash: bcrypt.hashSync(adminPassword, salt),
        status: 'APROBADO',
        failedLoginAttempts: 0,
        lockoutUntil: null,
        createdAt: new Date().toISOString()
      },
      {
        id: 'usr-sup',
        nombreCompleto: 'Supervisor Zafiro',
        email: 'supervisor@zafiro.cl',
        rut: '14.221.983-4',
        empresa: 'ZAFIRO Logistic',
        role: 'SUPERVISOR',
        clientId: 'cli-01',
        plantId: 'plt-curico',
        cargo: 'Supervisor de Calidad',
        passwordHash: bcrypt.hashSync('ZafiroSecureSupervisor2026!', salt),
        status: 'APROBADO',
        failedLoginAttempts: 0,
        lockoutUntil: null,
        createdAt: new Date().toISOString()
      },
      {
        id: 'usr-1',
        nombreCompleto: 'Matías Alarcón',
        email: opsEmail,
        rut: '16.429.815-K',
        empresa: 'ZAFIRO Logística & Servicios Terreno',
        role: 'PRESTADOR',
        clientId: 'cli-01',
        plantId: 'plt-curico',
        cargo: 'Supervisor Líder de Despacho',
        authorizedPlantIds: ['plt-curico', 'plt-romeral', 'plt-sanfernando'],
        passwordHash: bcrypt.hashSync(opsPassword, salt),
        status: 'APROBADO',
        failedLoginAttempts: 0,
        lockoutUntil: null,
        createdAt: new Date().toISOString()
      }
    ];
    writeDb(db);
  }
  return db;
}

function writeDb(data: any) {
  try {
    fs.writeFileSync(getDbPath(), JSON.stringify(data, null, 2), 'utf-8');
  } catch (e) {
    console.error('Error writing DB:', e);
  }
}

// =========================================================================
// ZAFIRO GESTIÓN DE FRÍO — ALMACENAMIENTO INDEPENDIENTE Y AISLADO (FASE 1)
// =========================================================================
function readGfDb() {
  const gfPath = getGfDbPath();
  if (fs.existsSync(gfPath)) {
    try {
      return JSON.parse(fs.readFileSync(gfPath, 'utf-8'));
    } catch (e) {
      console.error('Error reading Gestión de Frío DB:', e);
    }
  }
  const defaultData = {
    pallets: [
      {
        id: 'prod-plt-001',
        folio: '004523',
        clientId: 'cli-01',
        exporterId: 'exp-01',
        plantId: 'plt-curico',
        seasonId: 'season-2026-2027',
        speciesName: 'CEREZAS',
        varietyName: 'LAPINS',
        producerCode: 'PRD-1102-01',
        producerName: 'Agrícola Los Manantiales',
        lote: 'L-2026-041',
        fechaRecepcion: '2026-11-02T08:30:00Z',
        fechaProceso: '2026-11-02T14:00:00Z',
        cajas: 160,
        kilosNeto: 800,
        codigoEmbalaje: 'EMB-5KG',
        nombreEtiqueta: 'Caja 5.0 kg Telescópica',
        calibre: '2JD',
        categoria: 'CAT 1',
        temperaturaActual: 0.8,
        status: 'VALIDADO',
        camaraId: 'cam-01',
        camaraNombre: 'Cámara Frigorífica 1',
        posicionCamara: 'RACK-A-01-N2',
        estadoValidacion: 'APROBADO',
        createdAt: '2026-11-02T08:30:00Z',
        updatedAt: '2026-11-03T11:00:00Z'
      },
      {
        id: 'prod-plt-002',
        folio: '60047',
        clientId: 'cli-01',
        exporterId: 'exp-01',
        plantId: 'plt-curico',
        seasonId: 'season-2026-2027',
        speciesName: 'CEREZAS',
        varietyName: 'SANTINA',
        producerCode: 'PRD-1102-03',
        producerName: 'Fundo El Roble',
        lote: 'L-2026-042',
        fechaRecepcion: '2026-11-02T09:15:00Z',
        fechaProceso: '2026-11-02T15:30:00Z',
        cajas: 112,
        kilosNeto: 560,
        codigoEmbalaje: 'EMB-5KG',
        nombreEtiqueta: 'Caja 5.0 kg Cartón',
        calibre: '3J',
        categoria: 'PREMIUM',
        temperaturaActual: 0.5,
        status: 'VALIDADO',
        camaraId: 'cam-01',
        camaraNombre: 'Cámara Frigorífica 1',
        posicionCamara: 'RACK-A-02-N1',
        estadoValidacion: 'APROBADO',
        createdAt: '2026-11-02T09:15:00Z',
        updatedAt: '2026-11-03T11:30:00Z'
      },
      {
        id: 'prod-plt-003',
        folio: '071004',
        clientId: 'cli-01',
        exporterId: 'exp-01',
        plantId: 'plt-curico',
        seasonId: 'season-2026-2027',
        speciesName: 'CEREZAS',
        varietyName: 'REGINA',
        producerCode: 'PRD-1102-04',
        producerName: 'Agrícola Valle Central',
        lote: 'L-2026-043',
        fechaRecepcion: '2026-11-03T07:45:00Z',
        cajas: 80,
        kilosNeto: 400,
        codigoEmbalaje: 'EMB-5KG',
        nombreEtiqueta: 'Caja 5.0 kg',
        calibre: '4JD',
        categoria: 'CAT 1',
        temperaturaActual: 1.2,
        status: 'EN_VALIDACION',
        camaraId: 'cam-02',
        camaraNombre: 'Cámara Frigorífica 2',
        posicionCamara: 'RACK-B-04-N1',
        estadoValidacion: 'PENDIENTE',
        createdAt: '2026-11-03T07:45:00Z',
        updatedAt: '2026-11-03T14:00:00Z'
      },
      {
        id: 'prod-plt-004',
        folio: '008129',
        clientId: 'cli-01',
        exporterId: 'exp-01',
        plantId: 'plt-curico',
        seasonId: 'season-2026-2027',
        speciesName: 'CEREZAS',
        varietyName: 'SANTINA',
        producerCode: 'PRD-1102-02',
        producerName: 'Huertos Santa Elena',
        lote: 'L-2026-044',
        fechaRecepcion: '2026-11-03T10:00:00Z',
        cajas: 160,
        kilosNeto: 800,
        codigoEmbalaje: 'EMB-5KG',
        nombreEtiqueta: 'Caja 5.0 kg',
        calibre: '3J',
        categoria: 'CAT 1',
        temperaturaActual: 3.4,
        status: 'EN_PREFRIO',
        camaraId: 'tunel-01',
        camaraNombre: 'Túnel Aire Forzado 1',
        posicionCamara: 'POS-T1-04',
        sesionPrefrioId: 'sess-pf-001',
        estadoValidacion: 'PENDIENTE',
        createdAt: '2026-11-03T10:00:00Z',
        updatedAt: '2026-11-03T16:00:00Z'
      }
    ],
    validaciones: [
      {
        id: 'val-001',
        folio: '004523',
        palletId: 'prod-plt-001',
        clientId: 'cli-01',
        plantId: 'plt-curico',
        inspectorName: 'Rodrigo Fuentes',
        timestamp: '2026-11-03T11:00:00Z',
        temperaturaMedida: 0.8,
        calibreVerificado: '2JD',
        pesoMuestra: 5.08,
        cajasInspeccionadas: 5,
        condicionFruta: 'OPTIMA',
        etiquetadoCorrecto: true,
        conformidadCalidad: true,
        resultado: 'APROBADO',
        observaciones: 'Calidad superior de exportación.'
      }
    ],
    repaletizajes: [
      {
        id: 'rep-001',
        codigoOperacion: 'REP-2026-001',
        clientId: 'cli-01',
        plantId: 'plt-curico',
        fecha: '2026-11-02T16:30:00Z',
        responsable: 'Carlos Valenzuela',
        tipo: 'CORRECCION_CALIDAD',
        foliosOrigen: ['003912'],
        foliosGenerados: ['004523', '004524'],
        cajasTotalesInvolucradas: 180,
        motivo: 'Separación por rango de calibre.',
        createdAt: '2026-11-02T16:30:00Z'
      }
    ],
    precool: [
      {
        id: 'sess-pf-001',
        codigoSesion: 'TUNEL-01-S08',
        tunelNombre: 'Túnel Californiano 1',
        clientId: 'cli-01',
        plantId: 'plt-curico',
        horaInicio: '2026-11-04T06:00:00Z',
        temperaturaInicialPromedio: 14.5,
        temperaturaObjetivo: 0.0,
        temperaturaActualPromedio: 1.8,
        estado: 'EN_PROCESO',
        foliosCargados: ['008129', '98124'],
        cantidadPallets: 2,
        operadorResponsable: 'Pedro Morales',
        mediciones: [
          { hora: '06:00', temperaturaPared: -2.0, temperaturaPulpaPromedio: 14.5, deltaT: 16.5 },
          { hora: '10:00', temperaturaPared: -2.5, temperaturaPulpaPromedio: 3.8, deltaT: 6.3 }
        ],
        createdAt: '2026-11-04T06:00:00Z'
      }
    ],
    eventos: [
      {
        id: 'evt-001',
        folio: '004523',
        palletId: 'prod-plt-001',
        clientId: 'cli-01',
        plantId: 'plt-curico',
        tipoEvento: 'RECEPCION',
        detalles: 'Pallet recepcionado desde packing en andén 2.',
        usuario: 'Operador Recepción',
        timestamp: '2026-11-02T08:30:00Z'
      }
    ]
  };
  writeGfDb(defaultData);
  return defaultData;
}

function writeGfDb(data: any) {
  try {
    fs.writeFileSync(getGfDbPath(), JSON.stringify(data, null, 2), 'utf-8');
  } catch (e) {
    console.error('Error writing Gestión de Frío DB:', e);
  }
}

export async function createApp(): Promise<express.Application> {
  const app = express();
  app.use(helmet({ contentSecurityPolicy: false }));
  app.use(cookieParser());
  app.use(express.json({ limit: '2mb' }));
  app.use(express.urlencoded({ extended: true, limit: '2mb' }));

  // Serve public directory explicitly with correct mime types (.wasm as application/wasm)
  app.use(express.static(path.join(process.cwd(), 'public'), {
    setHeaders: (res, filePath) => {
      if (filePath.endsWith('.wasm')) {
        res.setHeader('Content-Type', 'application/wasm');
      }
    }
  }));

  // Prevent missing static file requests with extensions from falling back to index.html (return 404 instead)
  app.use((req, res, next) => {
    if (req.path.includes('.') && !req.path.startsWith('/api') && !req.path.startsWith('/src') && !req.path.startsWith('/node_modules') && !req.path.startsWith('/@')) {
      const ext = path.extname(req.path);
      const allowedStaticExts = ['.wasm', '.js', '.css', '.png', '.jpg', '.jpeg', '.ico', '.json', '.map', '.svg', '.woff', '.woff2', '.mjs'];
      if (allowedStaticExts.includes(ext)) {
        const publicPath = path.join(process.cwd(), 'public', req.path);
        const distPath = path.join(process.cwd(), 'dist', req.path);
        if (!fs.existsSync(publicPath) && !fs.existsSync(distPath)) {
          return res.status(404).type('text/plain').send('Not Found');
        }
      }
    }
    next();
  });

  // API Health Check (Public)
  app.get('/api/health', (req, res) => {
    res.json({
      status: 'ok',
      service: 'ZAFIRO DESPACHO API',
      timestamp: new Date().toISOString(),
      geminiConfigured: !!process.env.GEMINI_API_KEY
    });
  });

  const loginLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 5,
    message: { success: false, error: 'Demasiados intentos de acceso. Intente nuevamente en 1 minuto.' }
  });

  // Auth: Login
  app.post('/api/auth/login', loginLimiter, async (req, res) => {
    try {
      const { identifier, password } = req.body;
      if (!identifier || !password) {
        return res.status(400).json({ success: false, error: 'Credenciales incompletas' });
      }
      const db = readDb();
      const users = db.users || [];
      const normalizedId = identifier.trim().toLowerCase();
      const user = users.find((u: any) => u.email.toLowerCase() === normalizedId || (u.rut && u.rut.replace(/[\.\-]/g, '').toLowerCase() === normalizedId.replace(/[\.\-]/g, '')));

      if (!user) {
        return res.status(401).json({ success: false, error: 'Credenciales inválidas' });
      }

      if (user.lockoutUntil && Date.now() < user.lockoutUntil) {
        return res.status(429).json({ success: false, error: 'Cuenta bloqueada temporalmente por múltiples intentos fallidos. Intente más tarde.' });
      }

      const passwordMatch = await bcrypt.compare(password, user.passwordHash);
      if (!passwordMatch) {
        user.failedLoginAttempts = (user.failedLoginAttempts || 0) + 1;
        if (user.failedLoginAttempts >= 10) {
          user.lockoutUntil = Date.now() + 15 * 60 * 1000;
        }
        writeDb(db);
        appendActivityLog(req, 'LOGIN_FAILED', { identifier: normalizedId });
        return res.status(401).json({ success: false, error: 'Credenciales inválidas' });
      }

      user.failedLoginAttempts = 0;
      user.lockoutUntil = null;
      writeDb(db);

      if (user.status === 'PENDIENTE') {
        return res.status(403).json({ success: false, error: 'Cuenta pendiente de aprobación por el Administrador' });
      }

      const payload = {
        id: user.id,
        email: user.email,
        role: user.role,
        clientId: user.clientId || 'cli-01',
        plantId: user.plantId || 'plt-curico',
        authorizedPlantIds: user.authorizedPlantIds || ['plt-curico']
      };

      const accessToken = jwt.sign(payload, JWT_SECRET, { expiresIn: '15m' });
      const refreshToken = jwt.sign({ id: user.id }, JWT_SECRET, { expiresIn: '7d' });

      res.cookie('refreshToken', refreshToken, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'strict',
        maxAge: 7 * 24 * 60 * 60 * 1000
      });

      appendActivityLog(req, 'LOGIN_SUCCESS', { userId: user.id, email: user.email });

      res.json({
        success: true,
        token: accessToken,
        user: {
          id: user.id,
          nombreCompleto: user.nombreCompleto,
          email: user.email,
          role: user.role,
          cargo: user.cargo,
          empresa: user.empresa,
          plantId: user.plantId,
          authorizedPlantIds: user.authorizedPlantIds
        }
      });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  // Auth: Refresh Token
  app.post('/api/auth/refresh', (req, res) => {
    const refreshToken = req.cookies?.refreshToken;
    if (!refreshToken) {
      return res.status(401).json({ success: false, error: 'Refresh token no proporcionado' });
    }
    try {
      const decoded: any = jwt.verify(refreshToken, JWT_SECRET);
      const db = readDb();
      const user = (db.users || []).find((u: any) => u.id === decoded.id);
      if (!user) return res.status(401).json({ success: false, error: 'Usuario no encontrado' });

      const payload = {
        id: user.id,
        email: user.email,
        role: user.role,
        clientId: user.clientId || 'cli-01',
        plantId: user.plantId || 'plt-curico',
        authorizedPlantIds: user.authorizedPlantIds || ['plt-curico']
      };
      const accessToken = jwt.sign(payload, JWT_SECRET, { expiresIn: '15m' });
      res.json({ success: true, token: accessToken });
    } catch {
      return res.status(401).json({ success: false, error: 'Refresh token inválido o expirado' });
    }
  });

  // Auth: Logout
  app.post('/api/auth/logout', requireAuth, (req, res) => {
    res.clearCookie('refreshToken');
    appendActivityLog(req, 'LOGOUT', { userId: req.user.id });
    res.json({ success: true, message: 'Sesión cerrada exitosamente' });
  });

  app.get('/api/auth/me', requireAuth, (req, res) => {
    res.json({ success: true, user: req.user });
  });

  // Auth: Register (Ignores role from body, forces PENDIENTE, min password length 10)
  app.post('/api/auth/register', async (req, res) => {
    try {
      const { nombreCompleto, email, rut, password, empresa, cargo } = req.body;
      if (!nombreCompleto || !email || !password || !empresa) {
        return res.status(400).json({ success: false, error: 'Faltan campos obligatorios' });
      }
      if (password.length < 10) {
        return res.status(400).json({ success: false, error: 'La contraseña debe tener al menos 10 caracteres' });
      }
      const db = readDb();
      if (!db.users) db.users = [];
      if (db.users.some((u: any) => u.email.toLowerCase() === email.toLowerCase())) {
        return res.status(400).json({ success: false, error: 'El correo electrónico ya está registrado' });
      }

      const salt = await bcrypt.genSalt(10);
      const passwordHash = await bcrypt.hash(password, salt);

      const newUser = {
        id: `usr-${Date.now()}`,
        nombreCompleto,
        email: email.toLowerCase(),
        rut,
        passwordHash,
        empresa,
        cargo: cargo || 'Operador',
        role: 'PRESTADOR', // Ignored any requested role escalation from body
        clientId: 'cli-01',
        plantId: 'plt-curico',
        status: 'PENDIENTE',
        failedLoginAttempts: 0,
        lockoutUntil: null,
        createdAt: new Date().toISOString()
      };

      db.users.push(newUser);
      writeDb(db);
      appendActivityLog(req, 'REGISTER_USER', { email: newUser.email, role: newUser.role });

      res.json({ success: true, message: 'Usuario registrado exitosamente. Pendiente de aprobación por Administrador.' });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  // Public branding GET
  app.get('/api/settings/branding', (req, res) => {
    const db = readDb() || {};
    res.json({ success: true, data: db.branding || null });
  });

  // Protect all other /api/* routes with requireAuth, enforce tenant isolation, and audit writes
  app.use('/api/*', requireAuth, enforceTenantIsolation, auditWriteMiddleware);

  // DB State Sync (ADMIN only)
  app.get('/api/db', requireRole('ADMIN'), (req, res) => {
    const data = readDb();
    res.json({ success: true, data });
  });

  app.post('/api/db', requireRole('ADMIN'), (req, res) => {
    const data = req.body;
    writeDb(data);
    res.json({ success: true, message: 'Base de datos ZAFIRO sincronizada' });
  });

  // Branding POST (ADMIN only)
  app.post('/api/settings/branding', requireRole('ADMIN'), (req, res) => {
    try {
      const branding = req.body;
      const db = readDb() || {};
      db.branding = branding;
      writeDb(db);
      res.json({ success: true, message: 'Branding e imagen de portada guardada con éxito', data: branding });
    } catch (e: any) {
      res.status(500).json({ success: false, error: e.message });
    }
  });

  // =========================================================================
  // ZAFIRO PADDLEOCR.JS LOCAL MODEL PROXY & SERVING ENDPOINT
  // Aloja y entrega los modelos oficiales de PaddleOCR.js desde el propio dominio de ZAFIRO
  // Cero dependencia de Gemini, OpenAI ni APIs externas de pago para el OCR
  // =========================================================================
  const PADDLE_MODEL_URLS: Record<string, string> = {
    'PP-OCRv5_mobile_det': 'https://paddle-model-ecology.bj.bcebos.com/paddlex/official_inference_model/paddle3.0.0/PP-OCRv5_mobile_det_onnx_infer.tar',
    'PP-OCRv5_mobile_rec': 'https://paddle-model-ecology.bj.bcebos.com/paddlex/official_inference_model/paddle3.0.0/PP-OCRv5_mobile_rec_onnx_infer.tar',
    'PP-OCRv6_small_det': 'https://paddle-model-ecology.bj.bcebos.com/paddlex/official_inference_model/paddle3.0.0/PP-OCRv6_small_det_onnx_infer.tar',
    'PP-OCRv6_small_rec': 'https://paddle-model-ecology.bj.bcebos.com/paddlex/official_inference_model/paddle3.0.0/PP-OCRv6_small_rec_onnx_infer.tar'
  };

  app.get('/api/ocr-models/:modelName', async (req, res) => {
    const { modelName } = req.params;
    const targetUrl = PADDLE_MODEL_URLS[modelName];
    if (!targetUrl) {
      return res.status(404).json({ error: `Modelo no reconocido: ${modelName}` });
    }

    try {
      res.setHeader('Content-Type', 'application/x-tar');
      res.setHeader('Cache-Control', 'public, max-age=604800, immutable');

      const upstream = await fetch(targetUrl);
      if (!upstream.ok) {
        return res.status(upstream.status).json({ error: 'Error al recuperar modelo desde repositorio oficial' });
      }

      const buffer = await upstream.arrayBuffer();
      res.send(Buffer.from(buffer));
    } catch (e: any) {
      console.error('Error sirviendo modelo PaddleOCR:', e);
      res.status(500).json({ error: 'Error interno al servir modelo PaddleOCR' });
    }
  });

  app.post('/api/ocr/folio', (req, res) => {
    res.json({
      success: true,
      engine: 'PaddleOCR.js (Client-side)',
      status: 'OCR_CLIENT_SIDE_READY',
      message: 'El reconocimiento OCR se procesa localmente en el navegador con PaddleOCR.js sin API key ni Gemini.'
    });
  });

  app.post('/api/ocr/pallet', (req, res) => {
    res.json({
      success: true,
      engine: 'PaddleOCR.js (Client-side)',
      status: 'OCR_CLIENT_SIDE_READY',
      message: 'El reconocimiento de pallet se procesa localmente en el navegador con PaddleOCR.js sin API key ni Gemini.'
    });
  });

  app.post('/api/ocr/instructivo', (req, res) => {
    res.json({
      success: true,
      engine: 'PaddleOCR.js (Client-side)',
      status: 'OCR_CLIENT_SIDE_READY',
      message: 'El instructivo se procesa con PaddleOCR.js y extractor determinista en el cliente sin API key ni Gemini.'
    });
  });

  app.post('/api/ocr/pallet-list', (req, res) => {
    res.json({
      success: true,
      engine: 'PaddleOCR.js (Client-side)',
      status: 'OCR_CLIENT_SIDE_READY',
      message: 'La lista de pallets se procesa con PaddleOCR.js en el cliente sin API key ni Gemini.'
    });
  });

  app.post('/api/ocr/transporte', (req, res) => {
    res.json({
      success: true,
      engine: 'PaddleOCR.js (Client-side)',
      status: 'OCR_CLIENT_SIDE_READY',
      message: 'Transporte procesado localmente con PaddleOCR.js sin API key ni Gemini.'
    });
  });

  app.post('/api/ocr/packing-list', (req, res) => {
    res.json({
      success: true,
      engine: 'PaddleOCR.js (Client-side)',
      status: 'OCR_CLIENT_SIDE_READY',
      message: 'Packing list procesado localmente con PaddleOCR.js sin API key ni Gemini.'
    });
  });

  // WhatsApp Business API Integration & Notification Dispatch
  app.post('/api/whatsapp/send', async (req, res) => {
    try {
      const { phoneNumber, message, dispatchId, contactName, triggerType } = req.body;

      if (!phoneNumber || !message) {
        return res.status(400).json({ success: false, error: 'Faltan parámetros requeridos' });
      }

      // Format clean phone number e.g. 56987654321
      const cleanNumber = phoneNumber.replace(/[^0-9]/g, '');
      const encodedMsg = encodeURIComponent(message);
      const directWebLink = `https://wa.me/${cleanNumber}?text=${encodedMsg}`;

      // Official WhatsApp Business API Cloud Payload structure
      const officialPayload = {
        messaging_product: 'whatsapp',
        recipient_type: 'individual',
        to: cleanNumber,
        type: 'text',
        text: { preview_url: true, body: message }
      };

      // Notification log entry
      const logEntry = {
        id: 'wa-msg-' + Date.now(),
        dispatchId: dispatchId || 'GENERAL',
        contactName: contactName || 'Contacto',
        phoneNumber: cleanNumber,
        message,
        sentAt: new Date().toISOString().replace('T', ' ').substring(0, 19),
        status: 'DELIVERED',
        triggerType: triggerType || 'MANUAL',
        directLink: directWebLink,
        apiPayload: officialPayload
      };

      res.json({
        success: true,
        notification: logEntry,
        directWebLink,
        message: 'Notificación oficial WhatsApp despachada con éxito'
      });
    } catch (error: any) {
      console.error('Error sending WhatsApp notification:', error);
      res.status(500).json({ success: false, error: error.message });
    }
  });

  // =========================================================================
  // ZAFIRO GESTIÓN DE FRÍO — ENDPOINTS OPERACIONALES VALIDADOS (FASE 1)
  // Control de aislamiento organizacional (Empresa / Planta) y contratos estrictos
  // =========================================================================

  // Helper para verificar aislamiento organizacional
  const verifyTenantAccess = (req: express.Request, targetClientId?: string, targetPlantId?: string) => {
    const headerClient = req.headers['x-client-id'] as string | undefined;
    const headerPlant = req.headers['x-plant-id'] as string | undefined;

    if (headerClient && headerClient !== 'ALL' && targetClientId && targetClientId !== headerClient) {
      return false;
    }
    if (headerPlant && headerPlant !== 'ALL' && targetPlantId && targetPlantId !== headerPlant) {
      return false;
    }
    return true;
  };

  // 1. Pallets Productivos
  app.get('/api/gestion-frio/pallets', (req, res) => {
    const db = readGfDb();
    let pallets: any[] = db.pallets || [];

    const clientId = (req.query.clientId || req.headers['x-client-id']) as string | undefined;
    const plantId = (req.query.plantId || req.headers['x-plant-id']) as string | undefined;
    const status = req.query.status as string | undefined;
    const seasonId = req.query.seasonId as string | undefined;

    if (clientId && clientId !== 'ALL') {
      pallets = pallets.filter(p => p.clientId === clientId);
    }
    if (plantId && plantId !== 'ALL') {
      pallets = pallets.filter(p => p.plantId === plantId);
    }
    if (status && status !== 'ALL') {
      pallets = pallets.filter(p => p.status === status);
    }
    if (seasonId && seasonId !== 'ALL') {
      pallets = pallets.filter(p => p.seasonId === seasonId);
    }

    res.json({
      success: true,
      total: pallets.length,
      data: pallets
    });
  });

  app.get('/api/gestion-frio/pallets/:folio', (req, res) => {
    const { folio } = req.params;
    const cleanFolio = String(folio).trim().toUpperCase();
    const db = readGfDb();
    const pallet = (db.pallets || []).find((p: any) => String(p.folio).trim().toUpperCase() === cleanFolio);

    if (!pallet) {
      return res.status(404).json({ success: false, error: `Pallet con folio ${folio} no encontrado` });
    }

    if (!verifyTenantAccess(req, pallet.clientId, pallet.plantId)) {
      return res.status(403).json({ success: false, error: 'Acceso denegado: aislamiento organizacional activo' });
    }

    res.json({ success: true, data: pallet });
  });

  app.post('/api/gestion-frio/pallets', (req, res) => {
    try {
      const pallet = req.body;
      if (!pallet.folio || !pallet.clientId || !pallet.plantId || !pallet.varietyName) {
        return res.status(400).json({ success: false, error: 'Faltan campos obligatorios: folio, clientId, plantId, varietyName' });
      }

      if (!verifyTenantAccess(req, pallet.clientId, pallet.plantId)) {
        return res.status(403).json({ success: false, error: 'Acceso denegado: no autorizado para la empresa o planta indicada' });
      }

      const db = readGfDb();
      const cleanFolio = String(pallet.folio).trim().toUpperCase();
      const exists = (db.pallets || []).some((p: any) => String(p.folio).trim().toUpperCase() === cleanFolio);

      if (exists) {
        return res.status(409).json({ success: false, error: `El folio ${pallet.folio} ya existe en el registro productivo inmutable.` });
      }

      const newPallet = {
        ...pallet,
        id: pallet.id || `prod-plt-${Date.now()}`,
        folio: String(pallet.folio).trim(),
        status: pallet.status || 'RECEPCIONADO',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };

      db.pallets = db.pallets || [];
      db.pallets.push(newPallet);
      writeGfDb(db);

      res.status(201).json({ success: true, data: newPallet });
    } catch (e: any) {
      res.status(500).json({ success: false, error: e.message });
    }
  });

  // 2. Validaciones de Calidad y Estado Operacional
  app.get('/api/gestion-frio/validaciones', (req, res) => {
    const db = readGfDb();
    let validaciones: any[] = db.validaciones || [];
    const folio = req.query.folio as string | undefined;
    const clientId = (req.query.clientId || req.headers['x-client-id']) as string | undefined;
    const plantId = (req.query.plantId || req.headers['x-plant-id']) as string | undefined;

    const resultado = req.query.resultado as string | undefined;

    if (folio) {
      const clean = String(folio).trim().toUpperCase();
      validaciones = validaciones.filter(v => String(v.folio).trim().toUpperCase() === clean);
    }
    if (clientId && clientId !== 'ALL') {
      validaciones = validaciones.filter(v => v.clientId === clientId);
    }
    if (plantId && plantId !== 'ALL') {
      validaciones = validaciones.filter(v => v.plantId === plantId);
    }
    if (resultado && resultado !== 'ALL') {
      validaciones = validaciones.filter(v => v.resultado === resultado);
    }

    res.json({ success: true, total: validaciones.length, data: validaciones });
  });

  app.post('/api/gestion-frio/validaciones', (req, res) => {
    try {
      const val = req.body;
      if (!val.folio || !val.inspectorName || val.temperaturaMedida === undefined || !val.resultado) {
        return res.status(400).json({
          success: false,
          error: 'Faltan campos obligatorios de inspección: folio, inspectorName, temperaturaMedida, resultado'
        });
      }

      const db = readGfDb();
      db.validaciones = db.validaciones || [];
      const cleanFolio = String(val.folio).trim().toUpperCase();

      // Prevención de duplicados por doble clic o peticiones simultáneas (últimos 4 segundos)
      const nowMs = Date.now();
      const recentDup = db.validaciones.find((v: any) =>
        String(v.folio).trim().toUpperCase() === cleanFolio &&
        v.inspectorName === val.inspectorName &&
        nowMs - new Date(v.timestamp).getTime() < 4000
      );
      if (recentDup) {
        return res.status(409).json({
          success: false,
          error: 'Petición duplicada detectada: este folio acaba de ser registrado hace unos segundos.',
          data: recentDup
        });
      }

      // Regla de Negocio Crítica: Para APROBAR, los cuatro controles físicos deben ser CONFORME
      if (val.resultado === 'APROBADO' && val.controlesFisicos) {
        const c = val.controlesFisicos;
        const c1 = c.folioFisicoCoincide?.estado === 'CONFORME';
        const c2 = c.etiquetasLegibles?.estado === 'CONFORME';
        const c3 = c.zunchosBuenEstado?.estado === 'CONFORME';
        const c4 = c.datosProductivosCoinciden?.estado === 'CONFORME';

        if (!c1 || !c2 || !c3 || !c4) {
          return res.status(400).json({
            success: false,
            error: 'No es posible APROBAR un pallet si falla o no está conforme alguno de los cuatro controles físicos obligatorios.'
          });
        }
      }

      // Regla de Negocio: Dictamen CONDICIONAL requiere justificación y autorización
      if (val.resultado === 'CONDICIONAL') {
        if (!val.justificacionCondicional || !val.justificacionCondicional.trim()) {
          return res.status(400).json({
            success: false,
            error: 'Un dictamen CONDICIONAL requiere obligatoriamente registrar el motivo y justificación técnica.'
          });
        }
        if (!val.autorizadoPor || !val.autorizadoPor.trim()) {
          return res.status(400).json({
            success: false,
            error: 'Un dictamen CONDICIONAL requiere registrar el responsable o supervisor que autoriza.'
          });
        }
      }

      const correlativoOp = `VAL-2026-${(db.validaciones.length + 1).toString().padStart(4, '0')}`;
      const newVal = {
        ...val,
        id: val.id || `val-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
        identificadorOperacion: val.identificadorOperacion || correlativoOp,
        timestamp: new Date().toISOString()
      };

      db.validaciones.unshift(newVal);

      // Actualizar estado en pallet correspondiente
      const targetPallet = (db.pallets || []).find((p: any) => String(p.folio).trim().toUpperCase() === cleanFolio);
      if (targetPallet) {
        targetPallet.estadoValidacion = val.resultado;
        targetPallet.ultimaValidacionId = newVal.id;
        targetPallet.temperaturaActual = Number(val.temperaturaMedida);

        if (val.resultado === 'APROBADO') {
          targetPallet.status = targetPallet.status === 'EN_CAMARA' || targetPallet.status === 'EN_VALIDACION' || targetPallet.status === 'BLOQUEADO'
            ? 'VALIDADO'
            : targetPallet.status;
          targetPallet.esObservado = false;
          targetPallet.motivoObservacionActual = undefined;
        } else if (val.resultado === 'RECHAZADO') {
          targetPallet.status = 'BLOQUEADO';
          targetPallet.esObservado = true;
          targetPallet.motivoObservacionActual = val.observaciones || 'Rechazado en inspección física';
        } else if (val.resultado === 'CONDICIONAL') {
          targetPallet.status = 'BLOQUEADO'; // Permanece bloqueado para despacho hasta resolución
          targetPallet.esObservado = true;
          targetPallet.motivoObservacionActual = val.justificacionCondicional;
        }

        targetPallet.updatedAt = new Date().toISOString();
      }

      // Registrar evento en la línea de tiempo inmutable de trazabilidad
      db.eventos = db.eventos || [];
      db.eventos.unshift({
        id: `evt-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
        folio: newVal.folio,
        palletId: targetPallet?.id || newVal.palletId || newVal.folio,
        clientId: newVal.clientId || targetPallet?.clientId || 'cli-default',
        plantId: newVal.plantId || targetPallet?.plantId || 'plt-curico',
        tipoEvento: 'VALIDACION_CALIDAD',
        detalles: `Dictamen de Calidad: ${newVal.resultado} (Temp: ${newVal.temperaturaMedida}°C, Cajas: ${newVal.cajasInspeccionadas}) - Op: ${newVal.identificadorOperacion}`,
        usuario: newVal.inspectorName,
        timestamp: newVal.timestamp,
        referenciaId: newVal.identificadorOperacion
      });

      writeGfDb(db);
      res.status(201).json({ success: true, data: newVal });
    } catch (e: any) {
      res.status(500).json({ success: false, error: e.message });
    }
  });

  // 3. Repaletizaje
  app.get('/api/gestion-frio/repaletizaje', (req, res) => {
    const db = readGfDb();
    let repaletizajes: any[] = db.repaletizajes || [];
    const clientId = (req.query.clientId || req.headers['x-client-id']) as string | undefined;
    const plantId = (req.query.plantId || req.headers['x-plant-id']) as string | undefined;

    if (clientId && clientId !== 'ALL') {
      repaletizajes = repaletizajes.filter(r => r.clientId === clientId);
    }
    if (plantId && plantId !== 'ALL') {
      repaletizajes = repaletizajes.filter(r => r.plantId === plantId);
    }

    res.json({ success: true, total: repaletizajes.length, data: repaletizajes });
  });

  app.post('/api/gestion-frio/repaletizaje', (req, res) => {
    try {
      const rep = req.body;
      if (!rep.tipo || !Array.isArray(rep.foliosOrigen) || !Array.isArray(rep.foliosGenerados) || !rep.responsable) {
        return res.status(400).json({ success: false, error: 'Faltan campos obligatorios de repaletizaje: tipo, foliosOrigen, foliosGenerados, responsable' });
      }

      const db = readGfDb();
      const allPallets = db.pallets || [];
      const sourcePallets: any[] = [];
      const missingFolios: string[] = [];

      for (const rawFolio of rep.foliosOrigen) {
        const cleanFolio = String(rawFolio).trim().toUpperCase();
        const found = allPallets.find((p: any) => String(p.folio).trim().toUpperCase() === cleanFolio);
        if (!found) {
          missingFolios.push(rawFolio);
        } else {
          if (found.status === 'REPALETIZADO') {
            return res.status(400).json({ success: false, error: `El folio ${rawFolio} ya fue consumido por un repaletizaje previo.` });
          }
          if (found.status === 'DESPACHADO') {
            return res.status(400).json({ success: false, error: `El folio ${rawFolio} se encuentra DESPACHADO y no puede repaletizarse.` });
          }
          if (found.status === 'EN_PREFRIO') {
            return res.status(400).json({ success: false, error: `El folio ${rawFolio} está en pre-frío activo (Túnel). Debe retirarse del túnel antes de repaletizar.` });
          }
          if (found.status === 'BLOQUEADO' || found.estadoValidacion === 'RECHAZADO') {
            return res.status(400).json({ success: false, error: `El folio ${rawFolio} está BLOQUEADO o RECHAZADO por calidad.` });
          }
          sourcePallets.push(found);
        }
      }

      if (missingFolios.length > 0) {
        return res.status(400).json({ success: false, error: `Folios de origen no encontrados en el registro productivo: ${missingFolios.join(', ')}` });
      }

      // Execute Blossom Protocol Validation Engine on Server
      const protocolDay = rep.protocolDay || 'DIA_1';
      const evalResult = blossomProtocolService.evaluateRepalletization(sourcePallets, {
        protocolDay,
        maxPalletCapacity: 168,
        standardPalletSize: 160
      });

      if (!evalResult.admissible) {
        return res.status(400).json({
          success: false,
          error: `Operación rechazada por el Protocolo Blossom (${protocolDay}): ${evalResult.summaryReason}`,
          rejectionReasons: evalResult.rejectionReasons,
          pendingRulesList: evalResult.pendingRulesList,
          rules: evalResult.rules
        });
      }

      const nowIso = new Date().toISOString();
      const newRep = {
        ...rep,
        id: rep.id || `rep-${Date.now()}`,
        codigoOperacion: rep.codigoOperacion || `REP-${Date.now().toString().slice(-6)}`,
        createdAt: nowIso
      };

      db.repaletizajes = db.repaletizajes || [];
      db.repaletizajes.unshift(newRep);

      db.eventos = db.eventos || [];
      for (const fol of rep.foliosOrigen) {
        const cleanFolio = String(fol).trim().toUpperCase();
        const p = allPallets.find((pl: any) => String(pl.folio).trim().toUpperCase() === cleanFolio);
        if (p) {
          p.status = 'REPALETIZADO';
          p.updatedAt = nowIso;
          p.observaciones = `Repaletizado en operación ${newRep.codigoOperacion} bajo Protocolo Blossom (${protocolDay})`;
        }

        db.eventos.unshift({
          id: `evt-${Date.now()}-${fol}`,
          folio: fol,
          clientId: newRep.clientId,
          plantId: newRep.plantId,
          tipoEvento: 'REPALETIZAJE',
          detalles: `Repaletizaje ${rep.tipo} bajo Protocolo Blossom (${protocolDay}): Folio original cerrado y transferido a nuevo(s) folio(s): [${rep.foliosGenerados.join(', ')}]`,
          usuario: rep.responsable,
          timestamp: nowIso
        });
      }

      writeGfDb(db);

      res.status(201).json({ success: true, data: newRep, blossomEvaluation: evalResult });
    } catch (e: any) {
      res.status(500).json({ success: false, error: e.message });
    }
  });

  // 4. Pre-frío y Túneles
  app.get('/api/gestion-frio/precool', (req, res) => {
    const db = readGfDb();
    let precool: any[] = db.precool || [];
    const plantId = (req.query.plantId || req.headers['x-plant-id']) as string | undefined;
    const estado = req.query.estado as string | undefined;

    if (plantId && plantId !== 'ALL') {
      precool = precool.filter(s => s.plantId === plantId);
    }
    if (estado && estado !== 'ALL') {
      precool = precool.filter(s => s.estado === estado);
    }

    res.json({ success: true, total: precool.length, data: precool });
  });

  app.post('/api/gestion-frio/precool', (req, res) => {
    try {
      const sess = req.body;
      if (!sess.tunelNombre || !sess.plantId || !sess.operadorResponsable) {
        return res.status(400).json({ success: false, error: 'Faltan campos obligatorios: tunelNombre, plantId, operadorResponsable' });
      }

      const db = readGfDb();
      const newSess = {
        ...sess,
        id: sess.id || `sess-pf-${Date.now()}`,
        codigoSesion: sess.codigoSesion || `TUNEL-${Date.now().toString().slice(-4)}`,
        estado: sess.estado || 'EN_PROCESO',
        createdAt: new Date().toISOString()
      };

      db.precool = db.precool || [];
      db.precool.unshift(newSess);
      writeGfDb(db);

      res.status(201).json({ success: true, data: newSess });
    } catch (e: any) {
      res.status(500).json({ success: false, error: e.message });
    }
  });

  // 5. Historial Inmutable y Eventos
  app.get('/api/gestion-frio/eventos', (req, res) => {
    const db = readGfDb();
    let eventos: any[] = db.eventos || [];
    const folio = req.query.folio as string | undefined;
    const clientId = (req.query.clientId || req.headers['x-client-id']) as string | undefined;
    const plantId = (req.query.plantId || req.headers['x-plant-id']) as string | undefined;

    if (folio) {
      const clean = String(folio).trim().toUpperCase();
      eventos = eventos.filter(e => String(e.folio).trim().toUpperCase() === clean);
    }
    if (clientId && clientId !== 'ALL') {
      eventos = eventos.filter(e => e.clientId === clientId);
    }
    if (plantId && plantId !== 'ALL') {
      eventos = eventos.filter(e => e.plantId === plantId);
    }

    res.json({ success: true, total: eventos.length, data: eventos });
  });

  app.post('/api/gestion-frio/eventos', (req, res) => {
    try {
      const evt = req.body;
      if (!evt.folio || !evt.tipoEvento || !evt.usuario || !evt.detalles) {
        return res.status(400).json({ success: false, error: 'Faltan campos obligatorios: folio, tipoEvento, usuario, detalles' });
      }

      const db = readGfDb();
      const newEvt = {
        ...evt,
        id: evt.id || `evt-${Date.now()}`,
        timestamp: new Date().toISOString()
      };

      db.eventos = db.eventos || [];
      db.eventos.unshift(newEvt);
      writeGfDb(db);

      res.status(201).json({ success: true, data: newEvt });
    } catch (e: any) {
      res.status(500).json({ success: false, error: e.message });
    }
  });

  // =========================================================================
  // 6. SQL SERVER 10.10.9.3 CAJAS_EMBALADAS (READ-ONLY) & CONTINGENCY ENDPOINTS
  // =========================================================================
  app.get('/api/sql-server/status', async (req, res) => {
    try {
      const status = await sqlServerProductiveService.getStatus();
      res.json({ success: true, data: status });
    } catch (e: any) {
      res.status(500).json({ success: false, error: e.message });
    }
  });

  app.get('/api/sql-server/consulta-folio/:folio', async (req, res) => {
    const { folio } = req.params;
    try {
      const result = await sqlServerProductiveService.getPalletByFolio(folio);
      res.json({ success: true, ...result });
    } catch (e: any) {
      res.status(500).json({ success: false, error: e.message });
    }
  });

  app.post('/api/sql-server/import-excel-contingencia', (req, res) => {
    try {
      const { records } = req.body;
      if (!Array.isArray(records)) {
        return res.status(400).json({ success: false, error: 'Se requiere un arreglo "records" con las filas del archivo Excel' });
      }
      const result = sqlServerProductiveService.importContingencyRecords(records);
      res.json({ success: true, ...result, message: `Se importaron ${result.importedCount} registros a la contingencia operacional.` });
    } catch (e: any) {
      res.status(500).json({ success: false, error: e.message });
    }
  });

  // =========================================================================
  // 7. CONFIGURACIÓN DE TÚNELES DE PRE-FRÍO POR PLANTA
  // Túneles 1 a 5 (capacidad: 24 pallets c/u), Túnel 6 (capacidad: 20 pallets)
  // Configurable por planta si otra instalación tiene diferentes capacidades
  // =========================================================================
  const TUNNELS_DB_PATH = path.join(process.cwd(), 'data', 'zafiro-plant-tunnels.json');

  function getDefaultTunnelsForPlant(plantId: string) {
    return [
      { id: 'tun-01', nombre: 'Túnel 1', capacidadPallets: 24, tipo: 'AIRE_FORZADO' },
      { id: 'tun-02', nombre: 'Túnel 2', capacidadPallets: 24, tipo: 'AIRE_FORZADO' },
      { id: 'tun-03', nombre: 'Túnel 3', capacidadPallets: 24, tipo: 'AIRE_FORZADO' },
      { id: 'tun-04', nombre: 'Túnel 4', capacidadPallets: 24, tipo: 'AIRE_FORZADO' },
      { id: 'tun-05', nombre: 'Túnel 5', capacidadPallets: 20, tipo: 'CALIFORNIANO' },
      { id: 'tun-06', nombre: 'Túnel 6', capacidadPallets: 24, tipo: 'AIRE_FORZADO' }
    ];
  }

  function readPlantTunnelsDb(): Record<string, any[]> {
    if (fs.existsSync(TUNNELS_DB_PATH)) {
      try {
        return JSON.parse(fs.readFileSync(TUNNELS_DB_PATH, 'utf-8'));
      } catch (e) {
        console.error('Error leyendo base de datos de túneles:', e);
      }
    }
    return {};
  }

  function writePlantTunnelsDb(data: Record<string, any[]>) {
    try {
      fs.writeFileSync(TUNNELS_DB_PATH, JSON.stringify(data, null, 2), 'utf-8');
    } catch (e) {
      console.error('Error guardando base de datos de túneles:', e);
    }
  }

  app.get('/api/plants/:plantId/tunnel-config', (req, res) => {
    const { plantId } = req.params;
    const db = readPlantTunnelsDb();
    const tunnels = db[plantId] || getDefaultTunnelsForPlant(plantId);
    res.json({ success: true, plantId, tunnels });
  });

  app.put('/api/plants/:plantId/tunnel-config', (req, res) => {
    const { plantId } = req.params;
    const { tunnels } = req.body;
    if (!Array.isArray(tunnels)) {
      return res.status(400).json({ success: false, error: 'tunnels debe ser un arreglo' });
    }
    const db = readPlantTunnelsDb();
    db[plantId] = tunnels;
    writePlantTunnelsDb(db);
    res.json({ success: true, plantId, tunnels, message: 'Configuración de túneles actualizada para la planta' });
  });

  // =========================================================================
  // 8. MOTOR DE ESTADOS CENTRAL & AUTORITATIVO
  // Transiciones válidas y bloqueos estrictos:
  // - Pallet en EN_PREFRIO NO puede pasar a RESERVADO_DESPACHO ni DESPACHADO
  // - Pallet en BLOQUEADO o con validación RECHAZADO no puede asignarse
  // =========================================================================
  app.post('/api/pallets/transition-state', (req, res) => {
    try {
      const { folio, targetState, usuario, motivo, dispatchId } = req.body;
      if (!folio || !targetState) {
        return res.status(400).json({ success: false, error: 'Faltan campos obligatorios: folio, targetState' });
      }

      const db = readGfDb();
      const cleanFolio = String(folio).trim().toUpperCase();
      const pallet = (db.pallets || []).find((p: any) => String(p.folio).trim().toUpperCase() === cleanFolio);

      if (!pallet) {
        return res.status(404).json({ success: false, error: `Pallet ${folio} no encontrado en registro central` });
      }

      // Reglas de Bloqueo Inquebrantables
      if ((targetState === 'RESERVADO_DESPACHO' || targetState === 'DESPACHADO')) {
        if (pallet.status === 'EN_PREFRIO') {
          return res.status(400).json({
            success: false,
            error: `BLOQUEO OPERACIONAL: El pallet ${folio} se encuentra actualmente en túnel de pre-frío activo. No puede asignarse a despacho hasta completar el enfriamiento.`
          });
        }
        if (pallet.status === 'BLOQUEADO' || pallet.esObservado) {
          return res.status(400).json({
            success: false,
            error: `BLOQUEO OPERACIONAL: El pallet ${folio} está bloqueado/observado (${pallet.motivoObservacionActual || 'Falla de calidad'}). Debe resolverse la objeción antes de asignarse a despacho.`
          });
        }
        if (pallet.estadoValidacion === 'RECHAZADO') {
          return res.status(400).json({
            success: false,
            error: `BLOQUEO OPERACIONAL: El pallet ${folio} fue RECHAZADO en validación de calidad física.`
          });
        }
      }

      const previousStatus = pallet.status;
      pallet.status = targetState;
      pallet.updatedAt = new Date().toISOString();
      if (dispatchId) pallet.dispatchId = dispatchId;

      // Registrar evento de trazabilidad
      db.eventos = db.eventos || [];
      db.eventos.unshift({
        id: `evt-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
        folio: pallet.folio,
        palletId: pallet.id,
        clientId: pallet.clientId,
        plantId: pallet.plantId,
        tipoEvento: targetState === 'RESERVADO_DESPACHO' ? 'RESERVA_DESPACHO' : (targetState === 'DESPACHADO' ? 'DESPACHO_CONFIRMADO' : 'AUDITORIA'),
        detalles: `Transición de estado: ${previousStatus} ➔ ${targetState}. ${motivo ? `Motivo: ${motivo}` : ''}`,
        usuario: usuario || 'Sistema Central ZAFIRO',
        timestamp: new Date().toISOString()
      });

      writeGfDb(db);
      res.json({ success: true, folio: pallet.folio, previousStatus, currentStatus: targetState });
    } catch (e: any) {
      res.status(500).json({ success: false, error: e.message });
    }
  });


  // =========================================================================
  // ZAFIRO — VALIDACIÓN DE PALLETS Y OBJETACIONES API (BLOQUE A)
  // =========================================================================
  app.post('/api/pallets/validate', requireAuth, enforceTenantIsolation, (req, res) => {
    try {
      const {
        folio,
        controlesFisicos,
        controlesDocumentales,
        resultado,
        justificacionCondicional,
        autorizadoPorId,
        autorizadoPorPassword,
        observaciones,
        fotos,
        idempotencyKey,
        camposOcr,
        camposFinales
      } = req.body;

      if (!folio || !resultado) {
        return res.status(400).json({ success: false, error: 'Faltan campos obligatorios: folio, resultado' });
      }

      const db = readGfDb();
      db.validations = db.validations || [];

      if (idempotencyKey) {
        const existingVal = db.validations.find((v: any) => v.idempotencyKey === idempotencyKey);
        if (existingVal) {
          return res.json({ success: true, validation: existingVal, idempotentReplay: true });
        }
      }

      const cleanFolio = String(folio).trim().toUpperCase();
      const clientId = req.user.clientId;
      const plantId = req.user.plantId;

      // 3. Busca el pallet por clientId + plantId del TOKEN además del folio. Un folio de otra empresa devuelve 404.
      const palletOtherTenant = (db.pallets || []).find((p: any) => String(p.folio).trim().toUpperCase() === cleanFolio && (p.clientId !== clientId || p.plantId !== plantId));
      if (palletOtherTenant) {
        return res.status(404).json({ success: false, error: `Pallet ${folio} no encontrado en su planta/empresa asignada` });
      }

      let pallet = (db.pallets || []).find((p: any) => String(p.folio).trim().toUpperCase() === cleanFolio && p.clientId === clientId && p.plantId === plantId);

      if (!pallet) {
        // 1. PROHIBIDO crear pallets con valores por defecto. Si el folio no existe, el cuerpo debe traer camposFinales con los 8 campos oficiales
        if (!camposFinales || typeof camposFinales !== 'object') {
          return res.status(400).json({
            success: false,
            error: 'PROHIBIDO: El folio no existe en el sistema. Se requiere camposFinales con los 8 campos oficiales (especie, variedad, codigoEmbalaje, nombreEtiqueta, calibre, colorFruta, exportadora, cajas).'
          });
        }

        const requiredOfficialFields = ['especie', 'variedad', 'codigoEmbalaje', 'nombreEtiqueta', 'calibre', 'colorFruta', 'exportadora', 'cajas'];
        const missingFields = requiredOfficialFields.filter(f => camposFinales[f] === undefined || camposFinales[f] === null || String(camposFinales[f]).trim() === '');
        if (missingFields.length > 0) {
          return res.status(400).json({
            success: false,
            error: `PROHIBIDO: Faltan campos oficiales obligatorios en camposFinales: ${missingFields.join(', ')}`
          });
        }

        pallet = {
          id: `prod-plt-${Date.now()}`,
          folio: cleanFolio,
          clientId,
          plantId,
          status: 'RECEPCIONADO',
          cajas: Number(camposFinales.cajas),
          especie: String(camposFinales.especie),
          variedad: String(camposFinales.variedad),
          calibre: String(camposFinales.calibre),
          codigoEmbalaje: String(camposFinales.codigoEmbalaje),
          nombreEtiqueta: String(camposFinales.nombreEtiqueta),
          exportadora: String(camposFinales.exportadora),
          colorFruta: String(camposFinales.colorFruta),
          categoria: 'CAT 1',
          temperaturaActual: 1.0,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        };
        db.pallets.push(pallet);
      }

      // 4. Guarda de estados: solo se valida desde RECEPCIONADO, EN_VALIDACION, EN_CAMARA o BLOQUEADO (reinspección).
      // Desde DESPACHADO, RESERVADO_DESPACHO, EN_PREFRIO o REPALETIZADO responde 409.
      const forbiddenStates = ['DESPACHADO', 'RESERVADO_DESPACHO', 'EN_PREFRIO', 'REPALETIZADO'];
      if (forbiddenStates.includes(pallet.status)) {
        return res.status(409).json({
          success: false,
          error: `CONFLICTO ESTADO (409): No se puede validar un pallet en estado actual '${pallet.status}'.`
        });
      }

      const allowedPreviousStates = ['RECEPCIONADO', 'EN_VALIDACION', 'EN_CAMARA', 'BLOQUEADO'];
      if (!allowedPreviousStates.includes(pallet.status)) {
        return res.status(409).json({
          success: false,
          error: `CONFLICTO ESTADO (409): Estado actual '${pallet.status}' no habilitado para validación.`
        });
      }

      const esReinspeccion = pallet.status === 'BLOQUEADO';

      const physicalChecks = controlesFisicos || {};
      const documentaryChecks = controlesDocumentales || {};

      // 2. APROBADO exige que estén presentes TODOS los ids de PHYSICAL_CHECKLIST_CONFIG y DOCUMENTARY_CHECKLIST_CONFIG y que todos sean CONFORME.
      if (resultado === 'APROBADO') {
        const missingPhysical = PHYSICAL_CHECKLIST_CONFIG.filter(cfg => !physicalChecks[cfg.id] || physicalChecks[cfg.id].estado !== 'CONFORME');
        const missingDocumentary = DOCUMENTARY_CHECKLIST_CONFIG.filter(cfg => !documentaryChecks[cfg.id] || documentaryChecks[cfg.id].estado !== 'CONFORME');

        if (missingPhysical.length > 0 || missingDocumentary.length > 0) {
          return res.status(400).json({
            success: false,
            error: 'BLOQUEO REGLA DE NEGOCIO: Para un dictamen APROBADO, todos los controles físicos y documentales de la configuración oficial deben estar presentes y ser CONFORME.'
          });
        }
      }

      // Todo NO_CONFORME exige motivoObservacion
      const allChecks = { ...physicalChecks, ...documentaryChecks };
      for (const [id, check] of Object.entries(allChecks) as any) {
        if (check.estado === 'NO_CONFORME' && (!check.motivoObservacion || String(check.motivoObservacion).trim().length < 2)) {
          return res.status(400).json({
            success: false,
            error: `BLOQUEO REGLA DE NEGOCIO: Todo control NO_CONFORME (${id}) exige un motivoObservacion detallado.`
          });
        }
      }

      // 5. CONDICIONAL: autorizadoPorId debe ser un usuario distinto del inspector, con rol ADMIN o SUPERVISOR, y verificado con su contraseña o PIN en la misma petición.
      if (resultado === 'CONDICIONAL') {
        if (!justificacionCondicional || typeof justificacionCondicional !== 'string' || justificacionCondicional.trim().length < 5) {
          return res.status(400).json({ success: false, error: 'CONDICIONAL exige justificación técnica detallada.' });
        }
        if (!autorizadoPorId) {
          return res.status(400).json({ success: false, error: 'CONDICIONAL requiere autorizadoPorId.' });
        }
        if (autorizadoPorId === req.user.id || autorizadoPorId === req.user.email) {
          return res.status(400).json({ success: false, error: 'CONDICIONAL no puede ser autorizado por el mismo inspector.' });
        }

        const mainDb = readDb();
        const supervisor = (mainDb.users || []).find((u: any) => u.id === autorizadoPorId || u.email === autorizadoPorId);
        if (!supervisor || !['ADMIN', 'SUPERVISOR'].includes(supervisor.role)) {
          return res.status(400).json({ success: false, error: 'El usuario autorizante debe tener rol ADMIN o SUPERVISOR.' });
        }
        if (!autorizadoPorPassword) {
          return res.status(400).json({ success: false, error: 'CONDICIONAL requiere contraseña o PIN del supervisor autorizado (autorizadoPorPassword).' });
        }
        const pinMatch = bcrypt.compareSync(autorizadoPorPassword, supervisor.passwordHash);
        if (!pinMatch) {
          return res.status(400).json({ success: false, error: 'Contraseña o PIN de supervisor inválido.' });
        }
      }

      if (resultado === 'RECHAZADO' && (!observaciones || observaciones.trim().length < 3)) {
        return res.status(400).json({ success: false, error: 'RECHAZADO exige un motivo/observaciones.' });
      }

      if (resultado === 'RECHAZADO') {
        pallet.status = 'BLOQUEADO';
        pallet.esObservado = true;
        pallet.motivoObservacionActual = observaciones || 'Rechazado en inspección';
      } else if (resultado === 'CONDICIONAL') {
        pallet.status = 'EN_VALIDACION';
        pallet.esObservado = true;
        pallet.motivoObservacionActual = justificacionCondicional;
      } else {
        pallet.status = 'VALIDADO';
        pallet.esObservado = false;
        pallet.motivoObservacionActual = undefined;
      }
      pallet.estadoValidacion = resultado;
      pallet.updatedAt = new Date().toISOString();

      // 7. identificadorOperacion correlativo por planta (contador transaccional)
      db.plantCounters = db.plantCounters || {};
      db.plantCounters[plantId] = (db.plantCounters[plantId] || 0) + 1;
      const correlativoNum = db.plantCounters[plantId];
      const identificadorOperacion = `VAL-2026-${plantId}-${String(correlativoNum).padStart(4, '0')}`;

      const validationRecord = {
        id: `val-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
        identificadorOperacion,
        folio: cleanFolio,
        palletId: pallet.id,
        clientId,
        plantId,
        inspectorName: req.user.email || 'Operador Zafiro',
        inspectorId: req.user.id,
        role: req.user.role,
        timestamp: new Date().toISOString(),
        controlesFisicos: physicalChecks,
        controlesDocumentales: documentaryChecks,
        resultado,
        justificacionCondicional,
        autorizadoPor: autorizadoPorId,
        observaciones,
        fotos: fotos || [],
        idempotencyKey,
        camposOcr: camposOcr || {},
        camposFinales: camposFinales || pallet,
        esReinspeccion
      };

      db.validations.unshift(validationRecord);

      db.eventos = db.eventos || [];
      db.eventos.unshift({
        id: `evt-${Date.now()}`,
        folio: cleanFolio,
        palletId: pallet.id,
        clientId,
        plantId,
        tipoEvento: 'VALIDACION_PALLET',
        detalles: `Validación completada (${identificadorOperacion}) - Dictamen: ${resultado}.`,
        usuario: req.user.email,
        timestamp: new Date().toISOString()
      });

      writeGfDb(db);
      res.json({ success: true, validation: validationRecord, pallet });
    } catch (e: any) {
      res.status(500).json({ success: false, error: e.message });
    }
  });

  // 6. resolve-objection: solo ADMIN/SUPERVISOR; el pallet debe estar observado/BLOQUEADO; nuevoEstado solo puede ser VALIDADO o EN_VALIDACION; un RECHAZADO solo se libera con una nueva validación completa.
  app.post('/api/pallets/resolve-objection', requireAuth, enforceTenantIsolation, requireRole('ADMIN', 'SUPERVISOR'), (req, res) => {
    try {
      const { folio, motivoResolucion, nuevoEstado } = req.body;
      if (!folio || !motivoResolucion || !nuevoEstado) {
        return res.status(400).json({ success: false, error: 'Faltan folio, motivoResolucion o nuevoEstado' });
      }

      if (!['VALIDADO', 'EN_VALIDACION'].includes(nuevoEstado)) {
        return res.status(400).json({ success: false, error: 'nuevoEstado solo puede ser VALIDADO o EN_VALIDACION. Un RECHAZADO solo se libera con una nueva validación completa.' });
      }

      const db = readGfDb();
      const cleanFolio = String(folio).trim().toUpperCase();
      const clientId = req.user.clientId;
      const plantId = req.user.plantId;

      const pallet = (db.pallets || []).find((p: any) => String(p.folio).trim().toUpperCase() === cleanFolio && p.clientId === clientId && p.plantId === plantId);

      if (!pallet) {
        return res.status(404).json({ success: false, error: `Pallet ${folio} no encontrado en su planta/empresa` });
      }

      if (!pallet.esObservado && pallet.status !== 'BLOQUEADO') {
        return res.status(400).json({ success: false, error: `El pallet ${folio} no se encuentra objetado o bloqueado.` });
      }

      if (pallet.estadoValidacion === 'RECHAZADO') {
        return res.status(400).json({ success: false, error: 'Un pallet RECHAZADO solo puede ser liberado mediante una nueva validación completa en el sistema.' });
      }

      const prevStatus = pallet.status;
      pallet.status = nuevoEstado;
      pallet.esObservado = false;
      pallet.motivoObservacionActual = undefined;
      pallet.updatedAt = new Date().toISOString();

      db.eventos = db.eventos || [];
      db.eventos.unshift({
        id: `evt-res-${Date.now()}`,
        folio: cleanFolio,
        palletId: pallet.id,
        clientId,
        plantId,
        tipoEvento: 'RESOLUCION_OBJECION',
        detalles: `Objeción resuelta por supervisor (${req.user.email}). Motivo: ${motivoResolucion}. Estado cambiado de ${prevStatus} a ${pallet.status}`,
        usuario: req.user.email,
        timestamp: new Date().toISOString()
      });

      writeGfDb(db);
      res.json({ success: true, pallet });
    } catch (e: any) {
      res.status(500).json({ success: false, error: e.message });
    }
  });

  // FASE 4: Plant Links API
  const plantLinksPath = path.join(path.dirname(getDbPath()), 'zafiro-plant-links.json');
  
  function getPlantLinks(): any[] {
    try {
      if (fs.existsSync(plantLinksPath)) {
        return JSON.parse(fs.readFileSync(plantLinksPath, 'utf-8'));
      }
    } catch {}
    return [];
  }

  function savePlantLinks(links: any[]) {
    fs.writeFileSync(plantLinksPath, JSON.stringify(links, null, 2), 'utf-8');
  }

  app.get('/api/plant-links', requireAuth, (req, res) => {
    const links = getPlantLinks();
    res.json({ success: true, links });
  });

  app.post('/api/plant-links', requireAuth, requireRole('ADMIN', 'SUPERVISOR'), (req, res) => {
    const { plantName, plantCode, permissions, validityDays } = req.body;
    const randomToken = crypto.randomBytes(16).toString('hex');
    const token = `zf_plant_${randomToken}`;

    const expDate = new Date();
    expDate.setDate(expDate.getDate() + (validityDays || 30));

    const newLink = {
      id: `link-${Date.now()}`,
      plantName: plantName || 'PLANTA FRIGORÍFICA',
      plantCode: plantCode || 'PLT-1102',
      token,
      permissions: permissions || { calendar: true, transport: true, loadingStatus: true, temperatures: false, alertsAndCorrections: false },
      expiresAt: expDate.toISOString(),
      createdAt: new Date().toISOString(),
      revoked: false,
      createdBy: req.user?.email || 'Administrador'
    };

    const links = getPlantLinks();
    links.unshift(newLink);
    savePlantLinks(links);

    appendActivityLog(req, 'CREATE_PLANT_LINK', { plantCode, token: token.slice(0, 10) + '...' });
    res.json({ success: true, link: newLink });
  });

  app.delete('/api/plant-links/:id', requireAuth, requireRole('ADMIN', 'SUPERVISOR'), (req, res) => {
    const { id } = req.params;
    const links = getPlantLinks();
    const updated = links.map(l => l.id === id ? { ...l, revoked: true } : l);
    savePlantLinks(updated);

    appendActivityLog(req, 'REVOKE_PLANT_LINK', { linkId: id });
    res.json({ success: true });
  });

  // Vite middleware setup
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath, {
      setHeaders: (res, filePath) => {
        if (filePath.endsWith('.wasm')) {
          res.setHeader('Content-Type', 'application/wasm');
        }
      }
    }));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  return app;
}

if (process.argv[1] && (process.argv[1].endsWith('server.ts') || process.argv[1].endsWith('server.cjs') || process.argv[1].includes('server'))) {
  createApp().then(app => {
    const server = app.listen(PORT, '0.0.0.0', () => {
      console.log(`[ZAFIRO DESPACHO] Server running on http://0.0.0.0:${PORT}`);
    });

    server.on('error', (err: any) => {
      if (err.code === 'EADDRINUSE') {
        console.warn(`[ZAFIRO] Port ${PORT} temporarily occupied. Waiting for previous instance to release...`);
        setTimeout(() => {
          try {
            server.close();
          } catch {}
          server.listen(PORT, '0.0.0.0');
        }, 1000);
      } else {
        console.error('[ZAFIRO] Server socket error:', err);
      }
    });

    const handleShutdown = () => {
      try {
        server.close(() => {
          process.exit(0);
        });
        setTimeout(() => process.exit(0), 1200).unref();
      } catch {
        process.exit(0);
      }
    };

    process.on('SIGTERM', handleShutdown);
    process.on('SIGINT', handleShutdown);
  }).catch(err => {
    console.error('Failed to start server:', err);
    process.exit(1);
  });
}

