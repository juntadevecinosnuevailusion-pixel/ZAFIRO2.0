/**
 * ZAFIRO GESTIÓN DE FRÍO — SERVICIO CENTRALIZADO DE REGLAS BLOSSOM
 * Motor independiente de React para la validación y cálculo de compatibilidad
 * en operaciones de repaletizaje, fusión de saldos y protocolos de exportación de cerezas.
 */

import { ProductivePallet } from '../types/GestionFrio';

export type BlossomProtocolDay = 'DIA_1' | 'DIA_2' | 'DIA_3' | 'DIA_4' | 'DIA_5' | 'DIA_6_PLUS';

export type RuleStatus = 'REGLA_APROBADA' | 'REGLA_RECHAZADA' | 'REGLA_PENDIENTE_DE_DEFINICION';

export interface BlossomRuleDetail {
  id: string;
  nombre: string;
  estado: RuleStatus;
  mensaje: string;
}

export interface BlossomEvaluationResult {
  admissible: boolean;
  protocolDay: BlossomProtocolDay;
  summaryReason: string;
  rules: {
    sameExporter: BlossomRuleDetail;
    samePackaging: BlossomRuleDetail;
    boxLimit: BlossomRuleDetail;
    protocolDayRule: BlossomRuleDetail;
  };
  saldoDetails?: {
    currentCajas: number;
    targetStandardCajas: number;
    missingCajasToComplete: number;
    recommendedAction: string;
  };
  rejectionReasons: string[];
  pendingRulesList: string[];
}

export interface BlossomEvaluationContext {
  protocolDay: BlossomProtocolDay;
  targetMarket?: string;
  maxPalletCapacity?: number; // e.g., 160 or 168
  standardPalletSize?: number; // e.g., 160
}

// Parejas autorizadas oficiales para el Día 5 (independiente del orden)
const AUTHORIZED_PAIRS_DAY_5: [string, string][] = [
  ['LAPINS', 'SANTINA'],
  ['LAPINS', 'REGINA'],
  ['BING', 'LAPINS'],
  ['BING', 'SANTINA'],
  ['REGINA', 'SWEET HEART'],
  ['SKEENA', 'SWEET HEART'],
  ['LAPINS', 'SWEET HEART'],
  ['BING', 'SKEENA'],
  ['LAPINS', 'SKEENA'],
  ['REGINA', 'SKEENA'],
  ['LAPINS', 'STELLA'],
  ['BING', 'SWEET HEART']
];

// Secuencia oficial de calibres para Día 3
const CALIBER_SEQUENCE = ['L', 'XL', 'J', '2J', '3J', '4J', '2JD', '3JD', '4JD'];

export class BlossomProtocolService {
  private static instance: BlossomProtocolService;

  private constructor() {}

  public static getInstance(): BlossomProtocolService {
    if (!BlossomProtocolService.instance) {
      BlossomProtocolService.instance = new BlossomProtocolService();
    }
    return BlossomProtocolService.instance;
  }

  /**
   * Normaliza nombres de variedades para comparaciones robustas
   */
  private normalizeVariety(name: string): string {
    return String(name || '').trim().toUpperCase();
  }

  /**
   * Valida si una pareja de variedades está en la lista autorizada del Día 5
   */
  private isAuthorizedPairDay5(v1: string, v2: string): boolean {
    const norm1 = this.normalizeVariety(v1);
    const norm2 = this.normalizeVariety(v2);
    if (norm1 === norm2) return true; // Muestra homogénea también permitida o evaluada en reglas de pureza

    return AUTHORIZED_PAIRS_DAY_5.some(
      ([a, b]) => (a === norm1 && b === norm2) || (a === norm2 && b === norm1)
    );
  }

  /**
   * Evalúa la combinación de pallets de origen según el día de protocolo Blossom
   */
  public evaluateRepalletization(
    sourcePallets: ProductivePallet[],
    context: BlossomEvaluationContext
  ): BlossomEvaluationResult {
    const maxCapacity = context.maxPalletCapacity || 168;
    const standardSize = context.standardPalletSize || 160;
    const protocolDay = context.protocolDay || 'DIA_1';
    const rejectionReasons: string[] = [];
    const pendingRulesList: string[] = [];

    if (!sourcePallets || sourcePallets.length === 0) {
      return {
        admissible: false,
        protocolDay,
        summaryReason: 'No se han seleccionado pallets de origen para la evaluación Blossom.',
        rules: {
          sameExporter: { id: 'exp', nombre: 'Misma Exportadora', estado: 'REGLA_RECHAZADA', mensaje: 'Sin selección' },
          samePackaging: { id: 'pkg', nombre: 'Mismo Embalaje', estado: 'REGLA_RECHAZADA', mensaje: 'Sin selección' },
          boxLimit: { id: 'box', nombre: 'Límite de Cajas', estado: 'REGLA_RECHAZADA', mensaje: 'Sin selección' },
          protocolDayRule: { id: 'day', nombre: `Reglas ${protocolDay}`, estado: 'REGLA_RECHAZADA', mensaje: 'Sin selección' }
        },
        rejectionReasons: ['Selección vacía.'],
        pendingRulesList: []
      };
    }

    const first = sourcePallets[0];

    // 1. Misma Exportadora
    const distinctExporters = new Set(sourcePallets.map(p => p.exporterId || p.clientId));
    const sameExporterOk = distinctExporters.size === 1;
    const sameExporterMsg = sameExporterOk
      ? 'Exportadora idéntica en todos los folios.'
      : 'Incompatibilidad comercial: Los folios seleccionados pertenecen a distintas Exportadoras.';
    if (!sameExporterOk) rejectionReasons.push(sameExporterMsg);

    // 2. Mismo Embalaje
    const distinctPackaging = new Set(sourcePallets.map(p => p.codigoEmbalaje));
    const samePackagingOk = distinctPackaging.size === 1;
    const samePackagingMsg = samePackagingOk
      ? `Código de embalaje compatible: ${first.codigoEmbalaje}`
      : 'Incompatibilidad física de envase: Los códigos de embalaje difieren.';
    if (!samePackagingOk) rejectionReasons.push(samePackagingMsg);

    // 3. Límite de Cajas y Altura de Estiba
    const totalCajas = sourcePallets.reduce((sum, p) => sum + (p.cajas || 0), 0);
    const boxLimitOk = totalCajas <= maxCapacity;
    const boxLimitMsg = boxLimitOk
      ? `Suma acumulada (${totalCajas} cajas) dentro del límite físico (máx ${maxCapacity}).`
      : `Exceso de capacidad física: ${totalCajas} cajas supera el máximo permitido por pallet (${maxCapacity}).`;
    if (!boxLimitOk) rejectionReasons.push(boxLimitMsg);

    // 4. Reglas específicas por Día de Protocolo
    let dayRuleStatus: RuleStatus = 'REGLA_APROBADA';
    let dayRuleMsg = '';

    if (protocolDay === 'DIA_1') {
      // Día 1: Prioridad saldos puros y cálculo de faltantes
      const distinctVarieties = new Set(sourcePallets.map(p => this.normalizeVariety(p.varietyName)));
      const distinctCalibers = new Set(sourcePallets.map(p => String(p.calibre || '').trim().toUpperCase()));
      const pureConditionOk = distinctVarieties.size === 1 && distinctCalibers.size === 1;

      if (pureConditionOk) {
        dayRuleMsg = 'Día 1: Saldos puros compatibles para consolidación directa.';
      } else {
        dayRuleStatus = 'REGLA_RECHAZADA';
        dayRuleMsg = 'Día 1: Mezcla no permitida. Se requiere misma variedad y calibre para mantener saldo puro.';
        rejectionReasons.push(dayRuleMsg);
      }
    } else if (protocolDay === 'DIA_2') {
      // Día 2: Dark + Dark, misma variedad y calibre
      const allDark = sourcePallets.every(p => {
        const color = String(p.colorFruta || p.categoria || '').trim().toUpperCase();
        return color.includes('DARK') || color === 'DARK';
      });
      const distinctVarieties = new Set(sourcePallets.map(p => this.normalizeVariety(p.varietyName)));
      const distinctCalibers = new Set(sourcePallets.map(p => String(p.calibre || '').trim().toUpperCase()));

      if (allDark && distinctVarieties.size === 1 && distinctCalibers.size === 1) {
        dayRuleMsg = 'Día 2: Combinación Dark + Dark de igual variedad y calibre autorizada.';
      } else {
        dayRuleStatus = 'REGLA_RECHAZADA';
        dayRuleMsg = 'Día 2: Incumplimiento de condición Dark + Dark homogénea en variedad y calibre.';
        rejectionReasons.push(dayRuleMsg);
      }
    } else if (protocolDay === 'DIA_3') {
      // Día 3: Calibres consecutivos L, XL, J, 2J, 3J, 4J
      dayRuleStatus = 'REGLA_PENDIENTE_DE_DEFINICION';
      dayRuleMsg = 'Día 3: Matriz de calibres consecutivos en revisión (pendiente de validación estricta de adyacencia).';
      pendingRulesList.push('Matriz de adyacencia de calibres (Día 3)');
    } else if (protocolDay === 'DIA_4') {
      // Día 4: Light + Dark o Dark + Dark
      dayRuleStatus = 'REGLA_PENDIENTE_DE_DEFINICION';
      dayRuleMsg = 'Día 4: Combinaciones Light+Dark bloqueadas hasta aprobación operacional exacta.';
      pendingRulesList.push('Restricciones exactas Light + Dark (Día 4)');
    } else if (protocolDay === 'DIA_5') {
      // Día 5: Parejas autorizadas manteniendo calibre y color puros
      if (sourcePallets.length === 2) {
        const v1 = sourcePallets[0].varietyName;
        const v2 = sourcePallets[1].varietyName;
        const c1 = String(sourcePallets[0].calibre || '').trim().toUpperCase();
        const c2 = String(sourcePallets[1].calibre || '').trim().toUpperCase();
        const col1 = String(sourcePallets[0].colorFruta || '').trim().toUpperCase();
        const col2 = String(sourcePallets[1].colorFruta || '').trim().toUpperCase();

        const pairOk = this.isAuthorizedPairDay5(v1, v2);
        const caliberOk = c1 === c2;
        const colorOk = col1 === col2 || !col1 || !col2;

        if (pairOk && caliberOk && colorOk) {
          dayRuleMsg = `Día 5: Pareja autorizada [${v1} / ${v2}] con calibre y color compatibles.`;
        } else {
          dayRuleStatus = 'REGLA_RECHAZADA';
          dayRuleMsg = 'Día 5: La pareja de variedades no está en la lista autorizada o difiere en calibre/color.';
          rejectionReasons.push(dayRuleMsg);
        }
      } else {
        dayRuleStatus = 'REGLA_RECHAZADA';
        dayRuleMsg = 'Día 5: Las parejas autorizadas requieren exactamente 2 folios de origen.';
        rejectionReasons.push(dayRuleMsg);
      }
    } else if (protocolDay === 'DIA_6_PLUS') {
      // Día 6 y posteriores: Kordia restringida
      const hasKordia = sourcePallets.some(p => this.normalizeVariety(p.varietyName).includes('KORDIA'));
      if (hasKordia) {
        dayRuleStatus = 'REGLA_PENDIENTE_DE_DEFINICION';
        dayRuleMsg = 'Día 6+: Variedad Kordia detectada. Reglas específicas pendientes de definición.';
        pendingRulesList.push('Reglas específicas de variedad Kordia (Día 6)');
      } else {
        dayRuleMsg = 'Día 6+: Operación estándar sin Kordia evaluada.';
      }
    }

    const allOk = sameExporterOk && samePackagingOk && boxLimitOk && dayRuleStatus === 'REGLA_APROBADA';

    // Cálculo de saldos faltantes para Día 1
    let saldoDetails = undefined;
    if (protocolDay === 'DIA_1') {
      const missing = Math.max(0, standardSize - totalCajas);
      saldoDetails = {
        currentCajas: totalCajas,
        targetStandardCajas: standardSize,
        missingCajasToComplete: missing,
        recommendedAction: missing > 0
          ? `Solicitar exactamente ${missing} cajas faltantes a packing para completar pallet puro estándar de ${standardSize} cajas.`
          : 'Pallet completo estándar alcanzado. No requiere cajas adicionales de packing.'
      };
    }

    return {
      admissible: allOk && dayRuleStatus !== 'REGLA_PENDIENTE_DE_DEFINICION',
      protocolDay,
      summaryReason: allOk
        ? `ADMISIBLE: Combinación aprobada bajo Protocolo Blossom (${protocolDay}).`
        : `RECHAZADO O EN REVISIÓN: La combinación presenta objeciones normativas (${protocolDay}).`,
      rules: {
        sameExporter: {
          id: 'exp',
          nombre: 'Misma Exportadora',
          estado: sameExporterOk ? 'REGLA_APROBADA' : 'REGLA_RECHAZADA',
          mensaje: sameExporterMsg
        },
        samePackaging: {
          id: 'pkg',
          nombre: 'Mismo Código de Embalaje',
          estado: samePackagingOk ? 'REGLA_APROBADA' : 'REGLA_RECHAZADA',
          mensaje: samePackagingMsg
        },
        boxLimit: {
          id: 'box',
          nombre: 'Límite Físico de Cajas',
          estado: boxLimitOk ? 'REGLA_APROBADA' : 'REGLA_RECHAZADA',
          mensaje: boxLimitMsg
        },
        protocolDayRule: {
          id: 'day',
          nombre: `Protocolo ${protocolDay}`,
          estado: dayRuleStatus,
          mensaje: dayRuleMsg
        }
      },
      saldoDetails,
      rejectionReasons,
      pendingRulesList
    };
  }
}

export const blossomProtocolService = BlossomProtocolService.getInstance();
