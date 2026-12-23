import { describe, it, expect, beforeAll, afterEach } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import os from 'os';
import path from 'path';
import fs from 'fs';
import { createApp } from '../../server';
import { PHYSICAL_CHECKLIST_CONFIG, DOCUMENTARY_CHECKLIST_CONFIG } from '../config/physicalChecklistConfig';

describe('ZAFIRO — Bloque A: Validación de Pallet y Reglas de Negocio Estrictas', () => {
  let app: any;
  let operatorToken: string;
  let supervisorToken: string;
  let otherTenantOperatorToken: string;
  let tempDir: string;
  let secret: string;

  beforeAll(async () => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'zafiro-test-'));
    process.env.DATA_DIR = tempDir;

    app = await createApp();
    secret = process.env.JWT_SECRET || 'zafiro-super-secure-production-jwt-secret-key-2026-minimum-32-chars';

    operatorToken = jwt.sign(
      { id: 'usr-1', email: 'operaciones@zafiro.cl', role: 'PRESTADOR', clientId: 'cli-01', plantId: 'plt-curico' },
      secret,
      { expiresIn: '1h' }
    );

    supervisorToken = jwt.sign(
      { id: 'usr-sup', email: 'supervisor@zafiro.cl', role: 'SUPERVISOR', clientId: 'cli-01', plantId: 'plt-curico' },
      secret,
      { expiresIn: '1h' }
    );

    otherTenantOperatorToken = jwt.sign(
      { id: 'usr-other', email: 'other@zafiro.cl', role: 'PRESTADOR', clientId: 'cli-02', plantId: 'plt-santiago' },
      secret,
      { expiresIn: '1h' }
    );
  });

  const getCompleteConformeChecklists = () => {
    const controlesFisicos: any = {};
    for (const c of PHYSICAL_CHECKLIST_CONFIG) {
      controlesFisicos[c.id] = { id: c.id, estado: 'CONFORME' };
    }
    const controlesDocumentales: any = {};
    for (const c of DOCUMENTARY_CHECKLIST_CONFIG) {
      controlesDocumentales[c.id] = { id: c.id, estado: 'CONFORME' };
    }
    return { controlesFisicos, controlesDocumentales };
  };

  const getValidCamposFinales = () => ({
    especie: 'CEREZA',
    variedad: 'LAPINS',
    codigoEmbalaje: 'EMB-5KG',
    nombreEtiqueta: 'BLOSSOM',
    calibre: '3J',
    colorFruta: 'DARK',
    exportadora: 'BLOSSOM EXPORT',
    cajas: 160
  });

  it('1. Approve with empty checklist returns HTTP 400', async () => {
    const { controlesFisicos, controlesDocumentales } = getCompleteConformeChecklists();
    delete controlesFisicos['zunchado']; // remove one

    const res = await request(app)
      .post('/api/pallets/validate')
      .set('Authorization', `Bearer ${operatorToken}`)
      .send({
        folio: '999001',
        resultado: 'APROBADO',
        camposFinales: getValidCamposFinales(),
        controlesFisicos,
        controlesDocumentales
      });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('2. Approve with single control missing returns HTTP 400', async () => {
    const { controlesFisicos, controlesDocumentales } = getCompleteConformeChecklists();
    delete controlesDocumentales[DOCUMENTARY_CHECKLIST_CONFIG[0].id];

    const res = await request(app)
      .post('/api/pallets/validate')
      .set('Authorization', `Bearer ${operatorToken}`)
      .send({
        folio: '999002',
        resultado: 'APROBADO',
        camposFinales: getValidCamposFinales(),
        controlesFisicos,
        controlesDocumentales
      });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('3. Non-existent folio without camposFinales returns HTTP 400 listing missing fields', async () => {
    const { controlesFisicos, controlesDocumentales } = getCompleteConformeChecklists();

    const res = await request(app)
      .post('/api/pallets/validate')
      .set('Authorization', `Bearer ${operatorToken}`)
      .send({
        folio: '999003',
        resultado: 'APROBADO',
        controlesFisicos,
        controlesDocumentales
      });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.error).toContain('camposFinales');
  });

  it('4. Folio of another tenant returns HTTP 404', async () => {
    const { controlesFisicos, controlesDocumentales } = getCompleteConformeChecklists();

    // First create pallet under cli-01 / plt-curico
    await request(app)
      .post('/api/pallets/validate')
      .set('Authorization', `Bearer ${operatorToken}`)
      .send({
        folio: '999004',
        resultado: 'RECHAZADO',
        observaciones: 'Bloqueado por defecto',
        camposFinales: getValidCamposFinales(),
        controlesFisicos: { zunchado: { id: 'zunchado', estado: 'NO_CONFORME', motivoObservacion: 'Roto' } },
        controlesDocumentales
      });

    // Try to validate as cli-02 / plt-santiago
    const res = await request(app)
      .post('/api/pallets/validate')
      .set('Authorization', `Bearer ${otherTenantOperatorToken}`)
      .send({
        folio: '999004',
        resultado: 'APROBADO',
        camposFinales: getValidCamposFinales(),
        controlesFisicos,
        controlesDocumentales
      });

    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
  });

  it('5. Re-validate a DESPACHADO pallet returns HTTP 409 Conflict', async () => {
    const { controlesFisicos, controlesDocumentales } = getCompleteConformeChecklists();

    // Create & validate pallet to VALIDADO
    await request(app)
      .post('/api/pallets/validate')
      .set('Authorization', `Bearer ${operatorToken}`)
      .send({
        folio: '999005',
        resultado: 'APROBADO',
        camposFinales: getValidCamposFinales(),
        controlesFisicos,
        controlesDocumentales
      });

    // Force transition to DESPACHADO via transition-state API
    await request(app)
      .post('/api/pallets/transition-state')
      .set('Authorization', `Bearer ${operatorToken}`)
      .send({
        folio: '999005',
        targetState: 'DESPACHADO'
      });

    // Try to validate DESPACHADO pallet
    const res = await request(app)
      .post('/api/pallets/validate')
      .set('Authorization', `Bearer ${operatorToken}`)
      .send({
        folio: '999005',
        resultado: 'APROBADO',
        camposFinales: getValidCamposFinales(),
        controlesFisicos,
        controlesDocumentales
      });

    expect(res.status).toBe(409);
    expect(res.body.success).toBe(false);
  });

  it('6. Operator PRESTADOR attempting resolve-objection returns HTTP 403 Forbidden', async () => {
    const res = await request(app)
      .post('/api/pallets/resolve-objection')
      .set('Authorization', `Bearer ${operatorToken}`)
      .send({
        folio: '999004',
        motivoResolucion: 'Correccion realizada',
        nuevoEstado: 'VALIDADO'
      });

    expect(res.status).toBe(403);
    expect(res.body.success).toBe(false);
  });

  it('7. CONDICIONAL authorized by the same inspector returns HTTP 400', async () => {
    const { controlesFisicos, controlesDocumentales } = getCompleteConformeChecklists();

    const res = await request(app)
      .post('/api/pallets/validate')
      .set('Authorization', `Bearer ${operatorToken}`)
      .send({
        folio: '999006',
        resultado: 'CONDICIONAL',
        justificacionCondicional: 'Calibre menor aceptado por cliente temporalmente',
        autorizadoPorId: 'usr-1', // Same inspector!
        autorizadoPorPassword: 'ZafiroSecureOperationsPassword2026!',
        camposFinales: getValidCamposFinales(),
        controlesFisicos,
        controlesDocumentales
      });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });
});
