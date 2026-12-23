/**
 * ZAFIRO GESTIÓN DE FRÍO — TEST SUITE: REDISEÑO OPERACIONAL DE PRE-FRÍO
 * Valida las 12 reglas operacionales obligatorias del ciclo de túneles:
 * 1. Apertura de túnel (1 de 5 oficiales, capacidades 24/20, registro de operador/dispositivo).
 * 2. Bloqueo de segundo ciclo incompatible en túnel activo.
 * 3. Consulta de folio y auto-población de datos productivos (SQL Server / repo central).
 * 4. Control de capacidad máxima (Túneles 1-4: 24 pallets; Túnel 5: 20 pallets).
 * 5. Bloqueo de folios duplicados en el mismo túnel.
 * 6. Bloqueo de pallet activo en otro túnel simultáneo.
 * 7. Bloqueo de pallets rechazados, bloqueados u objetados.
 * 8. Bloqueo de pallets con estado DESPACHADO.
 * 9. Inicio de túnel (bloqueo con 0 pallets, registro de setpoint, inicio de temporizador).
 * 10. Detención de túnel (motivo obligatorio, retención en túnel sin liberación a despacho, acumulación de tiempo).
 * 11. Reanudación de túnel (acumulación de tiempo detenido, retorno a EN_PROCESO).
 * 12. Retiro anticipado de pallet (motivo obligatorio, evento inalterable, desbloqueo en inventario).
 * 13. Término formal de túnel y generación de Acta/Protocolo PDF de cierre.
 * 14. Transición autoritativa de estados (pallets aprobados -> VALIDADO; pendientes -> PREFRIO_COMPLETO).
 * 15. Bloqueo estricto para despacho mientras el pallet se encuentre en pre-frío.
 * 16. Bitácora inalterable con registro cronológico de todos los movimientos.
 */

import './setupTestEnv';
import { precoolOperationalService } from '../src/services/precool/precoolOperationalService';
import { precoolRepository, productivePalletRepository } from '../src/repositories';
import { ProductivePallet } from '../src/types/GestionFrio';

let passedTests = 0;
let totalTests = 0;

function assert(condition: any, testName: string, details?: string) {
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

function makeProductivePallet(partial: Partial<ProductivePallet> & { id: string; folio: string }): ProductivePallet {
  return {
    id: partial.id,
    folio: partial.folio,
    clientId: partial.clientId || 'cli-01',
    exporterId: partial.exporterId || 'exp-01',
    plantId: partial.plantId || 'plt-curico',
    seasonId: partial.seasonId || 'season-2026-2027',
    speciesId: partial.speciesId || 'sp-cereza',
    speciesName: partial.speciesName || 'CEREZAS',
    varietyId: partial.varietyId || 'var-santina',
    varietyName: partial.varietyName || 'SANTINA',
    producerCode: partial.producerCode || 'PRD-88210',
    producerName: partial.producerName || 'Agrícola Los Manantiales',
    lote: partial.lote || 'L-01',
    fechaRecepcion: partial.fechaRecepcion || new Date().toISOString(),
    fechaProceso: partial.fechaProceso || new Date().toISOString(),
    cajas: partial.cajas ?? 160,
    kilosNeto: partial.kilosNeto ?? 800,
    codigoEmbalaje: partial.codigoEmbalaje || 'EMB-5KG',
    nombreEtiqueta: partial.nombreEtiqueta || 'Caja 5kg',
    calibre: partial.calibre || '3J',
    categoria: partial.categoria || 'CAT 1',
    colorFruta: partial.colorFruta || 'DARK',
    tipoPallet: partial.tipoPallet || 'COMPLETO_ESTANDAR',
    temperaturaActual: partial.temperaturaActual ?? 13.5,
    status: partial.status || 'RECEPCIONADO',
    esObservado: partial.esObservado,
    motivoObservacionActual: partial.motivoObservacionActual,
    estadoValidacion: partial.estadoValidacion,
    createdAt: partial.createdAt || new Date().toISOString(),
    updatedAt: partial.updatedAt || new Date().toISOString()
  };
}

async function runPrecoolTests() {
  console.log('========================================================================');
  console.log('ZAFIRO GESTIÓN DE FRÍO — TEST SUITE: REDISEÑO OPERACIONAL DE PRE-FRÍO');
  console.log('========================================================================');

  // Limpiar repositorios para aislar el entorno de pruebas
  await precoolRepository.saveAll([]);

  // PRUEBA 1: Definición de los 6 túneles oficiales con sus capacidades
  const tunnels = precoolOperationalService.getTunnelDefinitions();
  const t1 = tunnels.find(t => t.numero === 1);
  const t5 = tunnels.find(t => t.numero === 5);
  const t6 = tunnels.find(t => t.numero === 6);
  assert(
    tunnels.length === 6 && t1?.capacidadMaxima === 24 && t5?.capacidadMaxima === 24 && t6?.capacidadMaxima === 20,
    'Prueba 1: Definición oficial de los 6 túneles y capacidades (Túneles 1-5: 24 pallets, Túnel 6: 20 pallets)',
    `Túneles disponibles: ${tunnels.map(t => `${t.nombre} (${t.capacidadMaxima} pal, ${t.tipo})`).join(', ')}`
  );

  // PRUEBA 2: Apertura de Túnel 1 (Paso 1)
  const sessionT1 = await precoolOperationalService.openTunnel({
    tunelNumero: 1,
    clientId: 'cli-01',
    plantId: 'plt-curico',
    seasonId: 'season-2026-2027',
    usuario: 'Operador Roberto Frío',
    dispositivo: 'Tablet Zebra TC57 Android'
  });

  assert(
    sessionT1.tunelNumero === 1 &&
    sessionT1.estado === 'ABIERTO' &&
    sessionT1.capacidadMaxima === 24 &&
    sessionT1.usuarioApertura === 'Operador Roberto Frío' &&
    sessionT1.dispositivoApertura === 'Tablet Zebra TC57 Android' &&
    sessionT1.bitacora?.length === 1 &&
    sessionT1.bitacora[0].tipoMovimiento === 'APERTURA',
    'Prueba 2: Apertura formal de Túnel 1 registra estado ABIERTO, usuario, dispositivo y evento APERTURA',
    `Sesión generada: ${sessionT1.codigoSesion} para ${sessionT1.tunelNombre}`
  );

  // PRUEBA 3: Bloqueo de apertura de un segundo ciclo si el túnel ya tiene uno activo
  let doubleOpenError = false;
  try {
    await precoolOperationalService.openTunnel({
      tunelNumero: 1,
      usuario: 'Operador Intruso'
    });
  } catch (err: any) {
    doubleOpenError = true;
  }
  assert(
    doubleOpenError === true,
    'Prueba 3: Bloqueo estricto de apertura de segundo ciclo sobre túnel que ya está abierto/activo',
    'Rechazo correcto con excepción de conflicto de ciclo activo'
  );

  // PRUEBA 4: Asegurar pallet productivo de prueba 60047 en el registro central
  const existing60047 = await productivePalletRepository.getByFolio('60047');
  if (existing60047) {
    await productivePalletRepository.updateByFolio('60047', {
      status: 'RECEPCIONADO',
      estadoValidacion: 'APROBADO',
      temperaturaActual: 13.5,
      sesionPrefrioId: undefined
    });
  } else {
    const palletTest60047: ProductivePallet = {
      id: 'prod-plt-60047',
      folio: '60047',
      clientId: 'cli-01',
      exporterId: 'EXP-FRUTAS-SUR',
      plantId: 'plt-curico',
      speciesName: 'CEREZAS',
      varietyName: 'SANTINA',
      producerCode: 'PRD-88210',
      producerName: 'Agrícola Los Manantiales',
      lote: 'L-SAN-01',
      fechaRecepcion: new Date().toISOString(),
      fechaProceso: new Date().toISOString(),
      cajas: 160,
      kilosNeto: 800,
      codigoEmbalaje: 'EMB-5KG',
      nombreEtiqueta: 'Caja 5.0 kg Granee Export',
      calibre: '3JD',
      categoria: 'CAT 1',
      colorFruta: 'DARK',
      temperaturaActual: 13.5,
      status: 'RECEPCIONADO',
      estadoValidacion: 'APROBADO',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    await productivePalletRepository.create(palletTest60047);
  }

  // PRUEBA 5: Consulta de folio para incorporación y auto-población de datos productivos
  const lookupResult = await precoolOperationalService.lookupPalletForIncorporation({
    folio: '60047',
    tunelNumero: 1,
    plantId: 'plt-curico'
  });

  assert(
    lookupResult.eligible === true &&
    lookupResult.palletData !== undefined &&
    lookupResult.palletData.folio === '60047' &&
    lookupResult.palletData.variedad === 'SANTINA' &&
    lookupResult.palletData.calibre === '3J' &&
    lookupResult.palletData.cajas === 112 &&
    lookupResult.palletData.codigoEmbalaje === 'EMB-5KG',
    'Prueba 5: Consulta de folio recupera y auto-pobla automáticamente todos los datos productivos',
    `Folio 60047: ${lookupResult.palletData?.variedad} | Calibre: ${lookupResult.palletData?.calibre} | ${lookupResult.palletData?.cajas} cajas`
  );

  // PRUEBA 6: Incorporar pallet 60047 al Túnel 1
  if (lookupResult.palletData) {
    await precoolOperationalService.addPalletToTunnel({
      tunelNumero: 1,
      palletData: lookupResult.palletData,
      usuario: 'Operador Roberto Frío',
      dispositivo: 'Tablet Zebra TC57 Android'
    });
  }

  const updatedT1 = await precoolOperationalService.getActiveSessionForTunnel(1);
  const palletInDb = await productivePalletRepository.getByFolio('60047');

  assert(
    updatedT1?.cantidadPallets === 1 &&
    updatedT1.foliosCargados.includes('60047') &&
    palletInDb?.status === 'EN_PREFRIO',
    'Prueba 6: Incorporación exitosa de pallet actualiza sesión y transiciona pallet a status EN_PREFRIO',
    `Túnel 1: ${updatedT1?.cantidadPallets} pallets cargados. Pallet 60047 status en BD: ${palletInDb?.status}`
  );

  // PRUEBA 7: Rechazo de folio duplicado en el mismo túnel
  const duplicateLookup = await precoolOperationalService.lookupPalletForIncorporation({
    folio: '60047',
    tunelNumero: 1,
    plantId: 'plt-curico'
  });
  assert(
    duplicateLookup.eligible === false && duplicateLookup.error?.includes('ya fue incorporado'),
    'Prueba 7: Detección y bloqueo estricto de duplicado en el mismo túnel',
    `Mensaje de validación: "${duplicateLookup.error}"`
  );

  // PRUEBA 8: Rechazo de pallet ya cargado en otro túnel activo
  // Abrimos Túnel 2 y probamos incorporar el folio 60047 que está en Túnel 1
  await precoolOperationalService.openTunnel({
    tunelNumero: 2,
    usuario: 'Operador Secundario'
  });
  const crossTunnelLookup = await precoolOperationalService.lookupPalletForIncorporation({
    folio: '60047',
    tunelNumero: 2,
    plantId: 'plt-curico'
  });
  assert(
    crossTunnelLookup.eligible === false && crossTunnelLookup.error?.includes('ya se encuentra cargado en el Túnel 1'),
    'Prueba 8: Bloqueo de pallet que ya está asignado a otro túnel activo en la planta',
    `Mensaje de validación: "${crossTunnelLookup.error}"`
  );

  // PRUEBA 9: Rechazo de pallet con inspección objetada / rechazada
  const existing003891 = await productivePalletRepository.getByFolio('003891');
  if (existing003891) {
    await productivePalletRepository.updateByFolio('003891', {
      status: 'BLOQUEADO',
      esObservado: true,
      motivoObservacionActual: 'Pudrición blanda y zunchos rotos',
      estadoValidacion: 'RECHAZADO'
    });
  } else {
    const palletRechazado = makeProductivePallet({
      id: 'prod-plt-003891',
      folio: '003891',
      varietyName: 'BING',
      cajas: 150,
      status: 'BLOQUEADO',
      esObservado: true,
      motivoObservacionActual: 'Pudrición blanda y zunchos rotos',
      estadoValidacion: 'RECHAZADO'
    });
    await productivePalletRepository.create(palletRechazado);
  }

  const rejectedLookup = await precoolOperationalService.lookupPalletForIncorporation({
    folio: '003891',
    tunelNumero: 1,
    plantId: 'plt-curico'
  });
  assert(
    rejectedLookup.eligible === false && rejectedLookup.error?.includes('OBJETADO o RECHAZADO'),
    'Prueba 9: Bloqueo estricto de pallets objetados o rechazados',
    `Mensaje de validación: "${rejectedLookup.error}"`
  );

  // PRUEBA 10: Rechazo de pallet despachado
  const existing60099 = await productivePalletRepository.getByFolio('60099');
  if (existing60099) {
    await productivePalletRepository.updateByFolio('60099', {
      status: 'DESPACHADO'
    });
  } else {
    const palletDespachado = makeProductivePallet({
      id: 'prod-plt-desp',
      folio: '60099',
      varietyName: 'REGINA',
      cajas: 160,
      status: 'DESPACHADO'
    });
    await productivePalletRepository.create(palletDespachado);
  }

  const despachadoLookup = await precoolOperationalService.lookupPalletForIncorporation({
    folio: '60099',
    tunelNumero: 1,
    plantId: 'plt-curico'
  });
  assert(
    despachadoLookup.eligible === false && despachadoLookup.error?.includes('figura como DESPACHADO'),
    'Prueba 10: Bloqueo estricto de pallets que ya figuran como DESPACHADOS',
    `Mensaje de validación: "${despachadoLookup.error}"`
  );

  // PRUEBA 11: Control de capacidad máxima en Túnel 6 (Capacidad: 20 pallets) y Túnel 5 (Capacidad: 24 pallets)
  const sessionT6 = await precoolOperationalService.openTunnel({
    tunelNumero: 6,
    usuario: 'Operador Túnel 6'
  });

  // Simulamos carga de 20 pallets en Túnel 6
  for (let i = 1; i <= 20; i++) {
    const fol = `T6-P${i.toString().padStart(2, '0')}`;
    const pRecord = makeProductivePallet({
      id: `prod-${fol}`,
      folio: fol,
      varietyName: 'LAPINS',
      cajas: 160,
      status: 'RECEPCIONADO'
    });
    await productivePalletRepository.create(pRecord);

    const lk = await precoolOperationalService.lookupPalletForIncorporation({
      folio: fol,
      tunelNumero: 6,
      plantId: 'plt-curico'
    });
    if (lk.palletData) {
      await precoolOperationalService.addPalletToTunnel({
        tunelNumero: 6,
        palletData: lk.palletData,
        usuario: 'Operador Túnel 6'
      });
    }
  }

  // Ahora intentamos agregar el pallet 21 a Túnel 6 (debe bloquear por exceder 20)
  const pallet21 = makeProductivePallet({
    id: 'prod-t6-21',
    folio: 'T6-P21',
    varietyName: 'LAPINS',
    cajas: 160,
    status: 'RECEPCIONADO'
  });
  await productivePalletRepository.create(pallet21);

  const overflowLookup = await precoolOperationalService.lookupPalletForIncorporation({
    folio: 'T6-P21',
    tunelNumero: 6,
    plantId: 'plt-curico'
  });

  assert(
    overflowLookup.eligible === false && overflowLookup.error?.includes('Capacidad máxima del Túnel 6 alcanzada (20 pallets)'),
    'Prueba 11: Cumplimiento de capacidad máxima en Túnel 6 (bloquea el pallet 21 cuando el límite es 20; Túneles 1-5 tienen capacidad 24)',
    `Mensaje de sobrecupo: "${overflowLookup.error}"`
  );

  // PRUEBA 12: Inicio de túnel (Paso 3)
  // 12.1: Bloqueo de inicio sin pallets (usamos Túnel 2 vacío)
  let emptyStartError = false;
  try {
    await precoolOperationalService.startTunnel({
      tunelNumero: 2,
      usuario: 'Operador Intento'
    });
  } catch (err: any) {
    emptyStartError = true;
  }
  assert(
    emptyStartError === true,
    'Prueba 12.1: Bloqueo de inicio de túnel si no tiene al menos un pallet cargado',
    'Rechazo correcto al intentar iniciar Túnel 2 con 0 pallets'
  );

  // 12.2: Inicio exitoso de Túnel 1 (con pallet 60047)
  const startedT1 = await precoolOperationalService.startTunnel({
    tunelNumero: 1,
    setpoint: 0.0,
    tiempoObjetivoMinutos: 360,
    temperaturaInicial: 13.5,
    usuario: 'Operador Roberto Frío'
  });

  assert(
    startedT1.estado === 'EN_PROCESO' &&
    startedT1.setpoint === 0.0 &&
    startedT1.tiempoObjetivoMinutos === 360 &&
    !!startedT1.horaInicio &&
    startedT1.mediciones?.length === 1 &&
    startedT1.bitacora?.some(b => b.tipoMovimiento === 'INICIO'),
    'Prueba 12.2: Inicio exitoso de enfriamiento en Túnel 1 (estado EN_PROCESO, setpoint 0°C, cronómetro iniciado)',
    `Hora de inicio: ${startedT1.horaInicio} | Evento INICIO registrado en bitácora`
  );

  // PRUEBA 13: Detención de túnel (Paso 4)
  // 13.1: Exige motivo obligatorio
  let noReasonError = false;
  try {
    await precoolOperationalService.pauseTunnel({
      tunelNumero: 1,
      motivo: '  ',
      usuario: 'Operador Roberto Frío'
    });
  } catch (err: any) {
    noReasonError = true;
  }
  assert(
    noReasonError === true,
    'Prueba 13.1: Detención de túnel exige motivo obligatorio no vacío',
    'Rechazo correcto cuando el motivo está en blanco'
  );

  // 13.2: Detención formal con motivo
  const pausedT1 = await precoolOperationalService.pauseTunnel({
    tunelNumero: 1,
    motivo: 'Inspección de lona superior y verificación de caudal de aire',
    usuario: 'Operador Roberto Frío'
  });

  const palletWhilePaused = await productivePalletRepository.getByFolio('60047');

  assert(
    pausedT1.estado === 'DETENIDO' &&
    pausedT1.motivoDetencion === 'Inspección de lona superior y verificación de caudal de aire' &&
    palletWhilePaused?.status === 'EN_PREFRIO',
    'Prueba 13.2: Detención formal preserva estado EN_PREFRIO de los pallets (NO los libera para despacho)',
    `Estado túnel: ${pausedT1.estado} | Pallet 60047 status: ${palletWhilePaused?.status}`
  );

  // PRUEBA 14: Reanudación de túnel
  const resumedT1 = await precoolOperationalService.resumeTunnel({
    tunelNumero: 1,
    usuario: 'Operador Roberto Frío'
  });

  assert(
    resumedT1.estado === 'EN_PROCESO' &&
    resumedT1.bitacora?.some(b => b.tipoMovimiento === 'REANUDACION'),
    'Prueba 14: Reanudación de túnel retorna a EN_PROCESO y registra evento REANUDACION',
    `Túnel 1 reanudado. Estado: ${resumedT1.estado}`
  );

  // PRUEBA 15: Retiro anticipado de un pallet con justificación obligatoria
  // Agregamos un pallet 60048 para luego retirarlo
  const existing60048 = await productivePalletRepository.getByFolio('60048');
  if (existing60048) {
    await productivePalletRepository.updateByFolio('60048', { status: 'RECEPCIONADO' });
  } else {
    const palletRetiroTest = makeProductivePallet({
      id: 'prod-60048',
      folio: '60048',
      varietyName: 'SANTINA',
      cajas: 160,
      status: 'RECEPCIONADO'
    });
    await productivePalletRepository.create(palletRetiroTest);
  }

  // Agregamos pallet a la sesión
  const lkRetiro = await precoolOperationalService.lookupPalletForIncorporation({
    folio: '60048',
    tunelNumero: 1,
    plantId: 'plt-curico'
  }).catch(() => null);

  // Si el túnel está EN_PROCESO, para probar retiro agregamos a mano o simulamos
  // El método removePalletFromTunnel funciona con el pallet existente
  const t1SessionPreRetiro = await precoolRepository.getById(resumedT1.id);
  if (t1SessionPreRetiro) {
    const updatedPalletsWith2 = [
      ...t1SessionPreRetiro.pallets,
      {
        folio: '60048',
        palletId: 'prod-60048',
        exportadora: 'cli-01',
        tipo: 'Completo',
        variedad: 'SANTINA',
        calibre: '3JD',
        colorCategoria: 'DARK',
        codigoEmbalaje: 'EMB-5KG',
        nombreEmbalaje: 'Caja 5kg',
        cajas: 160,
        csgProductor: 'PRD-88210',
        productorNombre: 'Agrícola Los Manantiales',
        fechaEmbalaje: new Date().toISOString(),
        temperaturaIngreso: 12.0,
        horaIngreso: new Date().toISOString(),
        usuarioIngreso: 'Operador Roberto Frío',
        dispositivoIngreso: 'Tablet Andén'
      }
    ];
    await precoolRepository.update(t1SessionPreRetiro.id, {
      pallets: updatedPalletsWith2,
      foliosCargados: updatedPalletsWith2.map(p => p.folio),
      cantidadPallets: updatedPalletsWith2.length
    });
  }

  // Ejecutar retiro anticipado
  const afterRemoveSession = await precoolOperationalService.removePalletFromTunnel({
    tunelNumero: 1,
    folio: '60048',
    motivo: 'Solicitud urgente de muestreo de calidad en andén',
    usuario: 'Operador Roberto Frío'
  });

  const removedPalletInDb = await productivePalletRepository.getByFolio('60048');
  const removedPalletInSession = afterRemoveSession.pallets.find(p => p.folio === '60048');

  assert(
    removedPalletInSession?.esRetirado === true &&
    removedPalletInSession.motivoRetiro === 'Solicitud urgente de muestreo de calidad en andén' &&
    removedPalletInDb?.status === 'EN_CAMARA' &&
    afterRemoveSession.bitacora?.some(b => b.tipoMovimiento === 'RETIRO' && b.folio === '60048'),
    'Prueba 15: Retiro anticipado de pallet con justificación inalterable y restauración a EN_CAMARA en inventario',
    `Pallet 60048 marcado esRetirado: ${removedPalletInSession?.esRetirado}. Status en inventario: ${removedPalletInDb?.status}`
  );

  // PRUEBA 16: Término de túnel y generación de acta/PDF (Paso 5)
  const finishedT1 = await precoolOperationalService.finishTunnel({
    tunelNumero: 1,
    usuario: 'Jefe de Frío Carlos V.',
    temperaturaFinal: 0.8,
    resultadoCiclo: 'CONFORME',
    observaciones: 'Ciclo completado con curva de abatimiento conforme bajo 1.0°C'
  });

  assert(
    Boolean(
      finishedT1.estado === 'FINALIZADO' &&
      finishedT1.temperaturaActualPromedio === 0.8 &&
      finishedT1.resultadoCiclo === 'CONFORME' &&
      finishedT1.actaPdfData !== undefined &&
      finishedT1.actaPdfData.temperaturaFinalPromedio === 0.8 &&
      finishedT1.actaPdfData.cantidadPalletsProcesados === 1 && // Solo 60047 (60048 fue retirado)
      finishedT1.actaPdfData.usuarioResponsable === 'Jefe de Frío Carlos V.' &&
      finishedT1.bitacora?.some(b => b.tipoMovimiento === 'TERMINO')
    ),
    'Prueba 16: Término formal de túnel genera Acta Oficial de Pre-frío con auditoría completa',
    `Acta generada para sesión ${finishedT1.actaPdfData?.codigoSesion}. Duración: ${finishedT1.actaPdfData?.duracionEnfriamientoFormateada}. Temp final: ${finishedT1.actaPdfData?.temperaturaFinalPromedio}°C`
  );

  // PRUEBA 17: Transición autoritativa post-término
  // El pallet 60047 tenía estadoValidacion: 'APROBADO', por lo que debe quedar en 'VALIDADO' (disponible para despacho)
  const pallet60047Final = await productivePalletRepository.getByFolio('60047');
  assert(
    pallet60047Final?.status === 'VALIDADO' &&
    pallet60047Final.temperaturaActual === 0.8,
    'Prueba 17: Pallet con validación aprobada transiciona automáticamente a VALIDADO (disponible para despacho)',
    `Pallet 60047 nuevo status: ${pallet60047Final?.status} (Temp: ${pallet60047Final?.temperaturaActual}°C)`
  );

  // PRUEBA 18: Verificación de bitácora total inalterable
  const bitacoraT1 = await precoolOperationalService.getBitacora({ tunelNumero: 1 });
  const movementTypes = bitacoraT1.map(b => b.tipoMovimiento);
  const hasApertura = movementTypes.includes('APERTURA');
  const hasIncorp = movementTypes.includes('INCORPORACION');
  const hasInicio = movementTypes.includes('INICIO');
  const hasDetencion = movementTypes.includes('DETENCION');
  const hasReanudacion = movementTypes.includes('REANUDACION');
  const hasRetiro = movementTypes.includes('RETIRO');
  const hasTermino = movementTypes.includes('TERMINO');

  assert(
    hasApertura && hasIncorp && hasInicio && hasDetencion && hasReanudacion && hasRetiro && hasTermino,
    'Prueba 18: Bitácora inalterable contiene trazabilidad completa de los 7 tipos de movimiento del ciclo',
    `Movimientos registrados en orden cronológico: ${movementTypes.join(' -> ')}`
  );

  console.log('------------------------------------------------------------------------');
  console.log(`RESUMEN PRE-FRÍO: ${passedTests}/${totalTests} Pruebas superadas (${Math.round((passedTests / totalTests) * 100)}% de efectividad)`);
  console.log('========================================================================');

  if (passedTests === totalTests) {
    process.exit(0);
  } else {
    process.exit(1);
  }
}

runPrecoolTests().catch(err => {
  console.error('Error fatal ejecutando pruebas de Pre-frío:', err);
  process.exit(1);
});
