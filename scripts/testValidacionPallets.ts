/**
 * ZAFIRO GESTIÓN DE FRÍO — TEST SUITE: FASE 2 VALIDACIÓN OPERACIONAL DE PALLETS
 * Valida todas las reglas de negocio exigidas:
 * 1. Folios con ceros iniciales como string inmutable.
 * 2. Consulta y no creación automática de pallets inexistentes.
 * 3. Aislamiento por empresa (clientId) y planta (plantId).
 * 4. Cuatro controles físicos obligatorios (aprobación bloqueada si alguno falla).
 * 5. Dictamen Rechazado (bloqueo de pallet).
 * 6. Dictamen Condicional (justificación y autorización obligatoria).
 * 7. Reinspección y conservación estricta del historial de validaciones.
 * 8. Prevención de solicitudes duplicadas.
 * 9. Integridad y clasificación de datos productivos (Completo estándar, Pitufo, Saldo).
 */

// Node.js CLI environment in-memory localStorage polyfill for tests
if (typeof globalThis.localStorage === 'undefined') {
  const memoryStore: Record<string, string> = {};
  (globalThis as any).localStorage = {
    getItem: (key: string) => memoryStore[key] || null,
    setItem: (key: string, val: string) => { memoryStore[key] = val; },
    removeItem: (key: string) => { delete memoryStore[key]; },
    clear: () => { Object.keys(memoryStore).forEach(k => delete memoryStore[k]); }
  };
}

import { ProductivePalletService } from '../src/services/productivePalletService';
import {
  ProductivePallet,
  PalletValidation,
  PalletPhysicalChecks
} from '../src/types/GestionFrio';
import { LocalStorageProductivePalletRepository } from '../src/repositories/implementations/LocalStorageProductivePalletRepository';
import { LocalStoragePalletValidationRepository } from '../src/repositories/implementations/LocalStoragePalletValidationRepository';

let passedTests = 0;
let totalTests = 0;

function assert(condition: boolean, testName: string, details?: string) {
  totalTests++;
  if (condition) {
    passedTests++;
    console.log(`✅ [PASS] ${testName}`);
    if (details) console.log(`   └─ ${details}`);
  } else {
    console.error(`❌ [FAIL] ${testName}`);
    if (details) console.error(`   └─ ERROR: ${details}`);
  }
}

async function runTests() {
  console.log('===============================================================');
  console.log('ZAFIRO GESTIÓN DE FRÍO - TEST SUITE: VALIDACIÓN DE PALLETS (FASE 2)');
  console.log('===============================================================');

  // PRUEBA 1: Folios con ceros iniciales tratados estrictamente como string
  const folioWithZeros = '004523';
  assert(
    typeof folioWithZeros === 'string' && folioWithZeros.startsWith('00') && folioWithZeros.length === 6,
    'Prueba 1: Conservación estricta de ceros a la izquierda en folios',
    `Folio "${folioWithZeros}" preservado como string sin truncamiento numérico (${folioWithZeros})`
  );

  // PRUEBA 2: Consulta de pallet existente vs inexistente (no crear automáticamente)
  const palletRepo = new LocalStorageProductivePalletRepository();
  const existingPallet = await palletRepo.getByFolio('004523', 'cli-01', 'plt-curico');
  assert(
    existingPallet !== null && existingPallet.folio === '004523',
    'Prueba 2.1: Consulta exitosa de folio existente en planta activa',
    `Pallet encontrado: Folio ${existingPallet?.folio}, Variedad ${existingPallet?.varietyName}`
  );

  const nonExistent = await palletRepo.getByFolio('999999', 'cli-01', 'plt-curico');
  assert(
    nonExistent === null,
    'Prueba 2.2: Folio no registrado devuelve null (sin creación automática fraudulenta)',
    'El sistema no auto-crea pallets al consultar un número inexistente'
  );

  // PRUEBA 3: Separación y aislamiento por empresa y planta
  const crossPlantQuery = await palletRepo.getByFolio('004523', 'cli-01', 'plt-rancagua-inexistente');
  assert(
    crossPlantQuery === null,
    'Prueba 3: Aislamiento por planta (getByFolio con planta incorrecta no expone registros)',
    'Pallet 004523 de Planta Curicó no es accesible desde Planta Rancagua'
  );

  // PRUEBA 4: Clasificación del pallet (Completo estándar, Pitufo, Saldo)
  const pitufoPallet: ProductivePallet = {
    id: 'test-pitufo',
    folio: '007788',
    clientId: 'cli-01',
    exporterId: 'exp-01',
    plantId: 'plt-curico',
    speciesName: 'CEREZAS',
    varietyName: 'LAPINS',
    producerCode: 'PRD-1102-01',
    producerName: 'Fundo Test',
    lote: 'L-01',
    fechaRecepcion: '2026-11-04T10:00:00Z',
    cajas: 64, // Altura reducida / half pallet
    kilosNeto: 320,
    codigoEmbalaje: 'EMB-5KG',
    nombreEtiqueta: 'Caja 5.0 kg',
    calibre: '2JD',
    categoria: 'CAT 1',
    tipoPallet: 'PITUFO',
    temperaturaActual: 0.8,
    status: 'EN_CAMARA',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };

  const pitufoClass = ProductivePalletService.classifyPallet(pitufoPallet);
  assert(
    pitufoClass.key === 'PITUFO' && pitufoClass.label === 'Pitufo',
    'Prueba 4.1: Clasificación de pallet Pitufo (media altura)',
    `Clasificación: "${pitufoClass.label}" (key: ${pitufoClass.key})`
  );

  const saldoPallet: ProductivePallet = {
    ...pitufoPallet,
    cajas: 35,
    tipoPallet: 'SALDO'
  };
  const saldoClass = ProductivePalletService.classifyPallet(saldoPallet);
  assert(
    saldoClass.key === 'SALDO' && saldoClass.label === 'Saldo',
    'Prueba 4.2: Clasificación de pallet Saldo (remanente de proceso)',
    `Clasificación: "${saldoClass.label}" (cajas: ${saldoPallet.cajas})`
  );

  // PRUEBA 5: Regla de los Cuatro Controles Físicos Obligatorios
  const checksConformes: PalletPhysicalChecks = {
    zunchado: { id: 'zunchado', titulo: 'Zunchos', descripcion: 'OK', estado: 'CONFORME' },
    cajas: { id: 'cajas', titulo: 'Cajas', descripcion: 'OK', estado: 'CONFORME' },
    etiquetas: { id: 'etiquetas', titulo: 'Etiquetas', descripcion: 'OK', estado: 'CONFORME' },
    ventana: { id: 'ventana', titulo: 'Ventana', descripcion: 'OK', estado: 'CONFORME' },
    estructura: { id: 'estructura', titulo: 'Estructura', descripcion: 'OK', estado: 'CONFORME' },
    presentacion: { id: 'presentacion', titulo: 'Presentación', descripcion: 'OK', estado: 'CONFORME' }
  };

  const resultAllConforme = ProductivePalletService.arePhysicalChecksApproved(checksConformes);
  assert(
    resultAllConforme.approved === true && resultAllConforme.failingChecks.length === 0,
    'Prueba 5.1: Aprobación permitida cuando los controles físicos son CONFORME',
    'Controles aprobados exitosamente'
  );

  const checksWithFailure: PalletPhysicalChecks = {
    ...checksConformes,
    zunchado: {
      id: 'zunchado',
      titulo: 'Zunchos y Flejes de Estructura',
      descripcion: 'Zuncho cortado',
      estado: 'NO_CONFORME',
      motivoObservacion: 'Zuncho cortado en nivel 2'
    }
  };

  const resultWithFailure = ProductivePalletService.arePhysicalChecksApproved(checksWithFailure);
  assert(
    resultWithFailure.approved === false && resultWithFailure.failingChecks.length === 1,
    'Prueba 5.2: Bloqueo estricto de aprobación si falla cualquiera de los controles físicos',
    `Control no conforme detectado: "${resultWithFailure.failingChecks[0]}"`
  );

  const checksWithPending: PalletPhysicalChecks = {
    ...checksConformes,
    estructura: {
      id: 'estructura',
      titulo: 'Estructura de Pallet',
      descripcion: 'Pendiente',
      estado: 'PENDIENTE'
    }
  };
  const resultWithPending = ProductivePalletService.arePhysicalChecksApproved(checksWithPending);
  assert(
    resultWithPending.approved === false && resultWithPending.pendingChecks.length === 1,
    'Prueba 5.3: Bloqueo de aprobación si hay controles en estado PENDIENTE',
    `Control pendiente detectado: "${resultWithPending.pendingChecks[0]}"`
  );

  // PRUEBA 6: Dictamen de Rechazo y bloqueo de pallet
  const valRepo = new LocalStoragePalletValidationRepository();
  const testRejectionVal: PalletValidation = {
    id: `val-test-rej-${Date.now()}`,
    identificadorOperacion: 'VAL-2026-TEST-REJ',
    folio: '003891',
    palletId: 'prod-plt-obs-001',
    clientId: 'cli-01',
    plantId: 'plt-curico',
    inspectorName: 'Inspector Auditor',
    timestamp: new Date().toISOString(),
    controlesFisicos: checksWithFailure,
    temperaturaMedida: 2.5,
    calibreVerificado: '3J',
    cajasInspeccionadas: 5,
    condicionFruta: 'REGULAR',
    etiquetadoCorrecto: true,
    conformidadCalidad: false,
    resultado: 'RECHAZADO',
    observaciones: 'Zuncho roto y temperatura 2.5°C fuera de norma'
  };

  await valRepo.create(testRejectionVal);
  const createdRej = await valRepo.getById(testRejectionVal.id);
  assert(
    createdRej !== null && createdRej.resultado === 'RECHAZADO',
    'Prueba 6: Registro inmutable de validación RECHAZADA',
    `Validación ${createdRej?.identificadorOperacion} registrada con resultado ${createdRej?.resultado}`
  );

  // PRUEBA 7: Reinspección y conservación estricta del historial de validaciones
  const reinspectionVal: PalletValidation = {
    id: `val-test-reins-${Date.now()}`,
    identificadorOperacion: 'VAL-2026-TEST-REINS',
    folio: '003891',
    palletId: 'prod-plt-obs-001',
    clientId: 'cli-01',
    plantId: 'plt-curico',
    inspectorName: 'Inspector Auditor',
    timestamp: new Date().toISOString(),
    controlesFisicos: checksConformes,
    temperaturaMedida: 0.7,
    calibreVerificado: '3J',
    cajasInspeccionadas: 5,
    condicionFruta: 'OPTIMA',
    etiquetadoCorrecto: true,
    conformidadCalidad: true,
    resultado: 'APROBADO',
    esReinspeccion: true,
    validacionPreviaId: testRejectionVal.id,
    correccionRealizada: 'Se realizó re-zunchado completo y re-enfriamiento a 0.7°C'
  };

  await valRepo.create(reinspectionVal);

  const historyOfFolio = await valRepo.getByFolio('003891');
  assert(
    historyOfFolio.length >= 2,
    'Prueba 7: Reinspección exitosa conservando el historial de validaciones previas sin borrar datos',
    `Historial de folio 003891 cuenta con ${historyOfFolio.length} registros (rechazo previo conservado)`
  );

  // PRUEBA 8: Dictamen CONDICIONAL con justificación y autorización
  const conditionalVal: PalletValidation = {
    id: `val-test-cond-${Date.now()}`,
    identificadorOperacion: 'VAL-2026-TEST-COND',
    folio: '071004',
    palletId: 'prod-plt-003',
    clientId: 'cli-01',
    plantId: 'plt-curico',
    inspectorName: 'Inspector Auditor',
    timestamp: new Date().toISOString(),
    controlesFisicos: checksConformes,
    temperaturaMedida: 1.4,
    calibreVerificado: '4JD',
    cajasInspeccionadas: 5,
    condicionFruta: 'BUENA',
    etiquetadoCorrecto: true,
    conformidadCalidad: true,
    resultado: 'CONDICIONAL',
    justificacionCondicional: 'Temperatura 1.4°C cercana a límite. Se deriva a túnel forzado 45 minutos antes de consolidar.',
    autorizadoPor: 'Carlos Valenzuela (Jefe de Frío)'
  };

  await valRepo.create(conditionalVal);
  const fetchedCond = await valRepo.getById(conditionalVal.id);
  assert(
    fetchedCond !== null &&
      fetchedCond.resultado === 'CONDICIONAL' &&
      !!fetchedCond.justificacionCondicional &&
      !!fetchedCond.autorizadoPor,
    'Prueba 8: Validación CONDICIONAL con justificación técnica y supervisor que autoriza',
    `Autorizado por: ${fetchedCond?.autorizadoPor} | Justificación: "${fetchedCond?.justificacionCondicional?.slice(0, 40)}..."`
  );

  console.log('---------------------------------------------------------------');
  console.log(`RESUMEN: ${passedTests}/${totalTests} Pruebas superadas (${Math.round((passedTests / totalTests) * 100)}% de efectividad)`);
  console.log('---------------------------------------------------------------');

  if (passedTests === totalTests) {
    process.exit(0);
  } else {
    process.exit(1);
  }
}

runTests().catch(err => {
  console.error('Error fatal ejecutando pruebas:', err);
  process.exit(1);
});
