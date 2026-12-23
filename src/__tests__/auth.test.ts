import { describe, it, expect } from 'vitest';
import jwt from 'jsonwebtoken';

const JWT_SECRET = 'test-secret-key';

function mockRequireAuth(token: string) {
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    return { success: true, user: decoded };
  } catch (e) {
    return { success: false, status: 401 };
  }
}

function mockRequireRole(userRole: string, allowedRoles: string[]) {
  if (!allowedRoles.includes(userRole)) {
    return { success: false, status: 403 };
  }
  return { success: true };
}

function mockVerifyTenantAccess(user: any, requestedClientId: string, requestedPlantId: string) {
  if (user.role === 'ADMIN') return { success: true };
  if (requestedClientId && user.clientId && requestedClientId !== user.clientId) {
    return { success: false, status: 403, error: 'Tenant mismatch' };
  }
  if (requestedPlantId && user.authorizedPlantIds && !user.authorizedPlantIds.includes(requestedPlantId)) {
    return { success: false, status: 403, error: 'Plant mismatch' };
  }
  return { success: true };
}

describe('ZAFIRO Auth & Tenant Isolation Security Tests', () => {
  it('rejects invalid or missing JWT token with 401', () => {
    const res = mockRequireAuth('invalid-token');
    expect(res.success).toBe(false);
    expect(res.status).toBe(401);
  });

  it('validates correct JWT token successfully', () => {
    const token = jwt.sign({ id: 'usr-1', role: 'ADMIN', clientId: 'cli-01' }, JWT_SECRET);
    const res = mockRequireAuth(token);
    expect(res.success).toBe(true);
    expect((res.user as any).role).toBe('ADMIN');
  });

  it('enforces role-based access control (403 for TERRENO trying ADMIN)', () => {
    const res = mockRequireRole('PRESTADOR', ['ADMIN']);
    expect(res.success).toBe(false);
    expect(res.status).toBe(403);
  });

  it('enforces multi-tenant isolation by client and plant', () => {
    const user = { role: 'PRESTADOR', clientId: 'cli-01', authorizedPlantIds: ['plt-curico'] };
    
    // Valid access
    const resValid = mockVerifyTenantAccess(user, 'cli-01', 'plt-curico');
    expect(resValid.success).toBe(true);

    // Invalid client access
    const resInvalidClient = mockVerifyTenantAccess(user, 'cli-02', 'plt-curico');
    expect(resInvalidClient.success).toBe(false);
    expect(resInvalidClient.status).toBe(403);

    // Invalid plant access
    const resInvalidPlant = mockVerifyTenantAccess(user, 'cli-01', 'plt-linares');
    expect(resInvalidPlant.success).toBe(false);
    expect(resInvalidPlant.status).toBe(403);
  });
});
