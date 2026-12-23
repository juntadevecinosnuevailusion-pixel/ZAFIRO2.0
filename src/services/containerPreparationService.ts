/**
 * ZAFIRO GESTIÓN DE FRÍO — SERVICIO DE PREPARACIÓN DE CONTENEDOR REEFER
 * Manejo de Cartón de Piso y Posicionamiento de Termógrafos
 */

import {
  FloorCardboard,
  FloorCardboardStatus,
  FloorCardboardCoverage,
  FloorCardboardSector,
  ThermographItem,
  ThermographKind,
  ThermographLocationZone,
  ThermographStatus,
  ContainerPreparationSummary,
  ContainerPreparationAdminConfig
} from '../types/ContainerPreparation';
import { StowagePlan, StowagePosition } from '../types';

const STORAGE_KEY_ADMIN_CONFIG = 'zafiro_container_prep_admin_config_v2';

export const DEFAULT_PREPARATION_ADMIN_CONFIG: ContainerPreparationAdminConfig = {
  defaultCardboardRequired: true,
  defaultCardboardCoverage: 'COMPLETA',
  thermographConfigs: {
    sensitechDefaultLocation: { zone: 'PUNTA_MOTOR', x: 1.17, y: 0.60 },
    convencionalDefaultLocation: { zone: 'PUERTAS_TRASERA', x: 1.17, y: 11.20 },
    sensitechMandatory: true,
    convencionalMandatory: true,
    cardboardMandatory: true
  }
};

export class ContainerPreparationService {
  private static instance: ContainerPreparationService;

  private constructor() {}

  public static getInstance(): ContainerPreparationService {
    if (!ContainerPreparationService.instance) {
      ContainerPreparationService.instance = new ContainerPreparationService();
    }
    return ContainerPreparationService.instance;
  }

  // ==========================================================================
  // CONFIGURACIÓN ADMINISTRATIVA
  // ==========================================================================

  public getAdminConfig(): ContainerPreparationAdminConfig {
    try {
      const stored = localStorage.getItem(STORAGE_KEY_ADMIN_CONFIG);
      if (stored) {
        return { ...DEFAULT_PREPARATION_ADMIN_CONFIG, ...JSON.parse(stored) };
      }
    } catch (e) {
      console.warn('Error reading container prep admin config:', e);
    }
    return DEFAULT_PREPARATION_ADMIN_CONFIG;
  }

  public saveAdminConfig(config: ContainerPreparationAdminConfig): void {
    try {
      localStorage.setItem(STORAGE_KEY_ADMIN_CONFIG, JSON.stringify(config));
    } catch (e) {
      console.error('Error saving container prep admin config:', e);
    }
  }

  // ==========================================================================
  // INICIALIZACIÓN POR DEFECTO PARA PLAN DE ESTIBA
  // ==========================================================================

  public initializePreparationElements(
    plan?: StowagePlan | null,
    containerWidth: number = 2.29,
    containerLength: number = 11.58
  ): {
    floorCardboard: FloorCardboard;
    thermographItems: ThermographItem[];
  } {
    const adminConfig = this.getAdminConfig();

    // 1. Cartón de piso inicial
    const floorCardboard: FloorCardboard = plan?.floorCardboard
      ? plan.floorCardboard
      : {
          required: plan?.cartonPisoPresente ?? adminConfig.defaultCardboardRequired,
          coverage: 'COMPLETA',
          coveragePercent: 100,
          startY: 0.00,
          endY: containerLength,
          width: containerWidth,
          sectors: [
            { id: 'sec-1', name: 'Frente / Motor Reefer (0 - 3m)', startY: 0.0, endY: 3.0, covered: true },
            { id: 'sec-2', name: 'Sector Central (3 - 8m)', startY: 3.0, endY: 8.0, covered: true },
            { id: 'sec-3', name: 'Puertas Traseras / Remate (8 - 12m)', startY: 8.0, endY: containerLength, covered: true }
          ],
          status: plan?.cartonPisoVerificado ? 'INSTALADO' : (plan?.cartonPisoPresente ? 'PENDIENTE' : 'PENDIENTE'),
          materialType: 'Cartón Corrugado Doble Onda T-Floor',
          notes: plan?.cartonPisoObservacion || 'Aislante de flujo térmico sobre rieles de aluminio T-Bar'
        };

    // 2. Termógrafos (Sensitech + Convencional)
    const thermographItems: ThermographItem[] = plan?.thermographItems && plan.thermographItems.length > 0
      ? plan.thermographItems
      : [
          {
            id: 'tg-sensitech-1',
            code: 'SENSITECH-01',
            kind: 'SENSITECH',
            label: 'SENSITECH DIGITAL — PUNTA / MOTOR',
            locationZone: adminConfig.thermographConfigs.sensitechDefaultLocation.zone,
            x: adminConfig.thermographConfigs.sensitechDefaultLocation.x,
            y: adminConfig.thermographConfigs.sensitechDefaultLocation.y,
            status: 'PENDIENTE',
            notes: 'Termógrafo digital frontal de alta precisión'
          },
          {
            id: 'tg-conv-1',
            code: 'TG-CONV-01',
            kind: 'CONVENCIONAL',
            label: 'CONVENCIONAL — PUERTAS TRASERAS',
            locationZone: adminConfig.thermographConfigs.convencionalDefaultLocation.zone,
            x: adminConfig.thermographConfigs.convencionalDefaultLocation.x,
            y: adminConfig.thermographConfigs.convencionalDefaultLocation.y,
            status: 'PENDIENTE',
            notes: 'Termógrafo de respaldo en zona de puertas'
          }
        ];

    return { floorCardboard, thermographItems };
  }

  // ==========================================================================
  // HELPERS PARA TERMÓGRAFOS Y CARTÓN DE PISO
  // ==========================================================================

  public updateThermographItem(
    items: ThermographItem[],
    id: string,
    updates: Partial<ThermographItem>
  ): ThermographItem[] {
    return items.map(t => (t.id === id ? { ...t, ...updates } : t));
  }

  public moveThermograph(
    items: ThermographItem[],
    id: string,
    deltaX: number,
    deltaY: number,
    containerWidth: number,
    containerLength: number
  ): ThermographItem[] {
    return items.map(t => {
      if (t.id !== id) return t;
      const newX = Math.max(0, Math.min(containerWidth, t.x + deltaX));
      const newY = Math.max(0, Math.min(containerLength, t.y + deltaY));
      return { ...t, x: Number(newX.toFixed(2)), y: Number(newY.toFixed(2)) };
    });
  }

  public addThermographItem(
    items: ThermographItem[],
    kind: ThermographKind,
    containerWidth: number,
    containerLength: number
  ): ThermographItem[] {
    const count = items.filter(t => t.kind === kind).length + 1;
    const code = kind === 'SENSITECH' ? `ST-${count < 10 ? '0' + count : count}` : `TG-C-${count < 10 ? '0' + count : count}`;
    const newItem: ThermographItem = {
      id: `tg-${Date.now()}`,
      code,
      kind,
      label: kind === 'SENSITECH' ? `SENSITECH DIGITAL ${count}` : `CONVENCIONAL ${count}`,
      locationZone: 'PERSONALIZADA',
      x: Number((containerWidth / 2).toFixed(2)),
      y: Number((containerLength / 2).toFixed(2)),
      status: 'PENDIENTE',
      notes: 'Termógrafo adicional agregado manualmente'
    };
    return [...items, newItem];
  }

  public removeThermographItem(items: ThermographItem[], id: string): ThermographItem[] {
    return items.filter(t => t.id !== id);
  }

  public setThermographPresetZone(
    items: ThermographItem[],
    id: string,
    zone: ThermographLocationZone,
    containerWidth: number,
    containerLength: number
  ): ThermographItem[] {
    let targetX = containerWidth / 2;
    let targetY = containerLength / 2;
    if (zone === 'PUNTA_MOTOR') {
      targetX = containerWidth / 2;
      targetY = 0.60;
    } else if (zone === 'ESPEJO_CENTRO') {
      targetX = containerWidth / 2;
      targetY = containerLength / 2;
    } else if (zone === 'PUERTAS_TRASERA') {
      targetX = containerWidth / 2;
      targetY = containerLength - 0.83;
    }
    return items.map(t => (t.id === id ? { ...t, locationZone: zone, x: Number(targetX.toFixed(2)), y: Number(targetY.toFixed(2)) } : t));
  }

  public updateFloorCardboard(
    cardboard: FloorCardboard,
    updates: Partial<FloorCardboard>
  ): FloorCardboard {
    return { ...cardboard, ...updates };
  }

  public toggleCardboardSector(
    cardboard: FloorCardboard,
    sectorId: string
  ): FloorCardboard {
    const sectors = cardboard.sectors.map(s => (s.id === sectorId ? { ...s, covered: !s.covered } : s));
    const coveredCount = sectors.filter(s => s.covered).length;
    const coveragePercent = Math.round((coveredCount / sectors.length) * 100);
    return {
      ...cardboard,
      sectors,
      coveragePercent,
      coverage: coveragePercent === 100 ? 'COMPLETA' : coveragePercent === 0 ? 'PARCIAL' : 'SECTORES'
    };
  }

  // ==========================================================================
  // RESUMEN EN TIEMPO REAL & VALIDACIÓN DE PREPARACIÓN
  // ==========================================================================

  public calculatePreparationSummary(
    plan?: StowagePlan | null,
    targetPalletsCount: number = 20
  ): ContainerPreparationSummary {
    const adminConfig = this.getAdminConfig();
    const positions = plan?.positions || [];
    const floorCardboard = plan?.floorCardboard;
    const thermographs = plan?.thermographItems || [];

    // 1. Pallets
    const plannedPallets = targetPalletsCount || positions.length || 20;
    const placedPallets = positions.filter(p => Boolean(p.palletFolio || p.palletId)).length;
    const installedPallets = positions.filter(p => p.status === 'CARGADA' || p.status === 'VALIDADA').length;
    const pendingPallets = Math.max(0, plannedPallets - installedPallets);

    // 2. Cartón de piso
    const cardboardRequired = floorCardboard ? floorCardboard.required : (plan?.cartonPisoPresente ?? adminConfig.defaultCardboardRequired);
    const cardboardStatus: FloorCardboardStatus = floorCardboard
      ? floorCardboard.status
      : (cardboardRequired ? (plan?.cartonPisoVerificado ? 'INSTALADO' : 'PENDIENTE') : 'NO_REQUERIDO');
    const cardboardCoveragePercent = floorCardboard ? floorCardboard.coveragePercent : (cardboardRequired ? 100 : 0);

    // 3. Termógrafos
    const sensitechItems = thermographs.filter(t => t.kind === 'SENSITECH');
    const convencionalItems = thermographs.filter(t => t.kind === 'CONVENCIONAL');
    const sensitechInstalled = sensitechItems.filter(t => t.status === 'INSTALADO').length;
    const convencionalInstalled = convencionalItems.filter(t => t.status === 'INSTALADO').length;
    const pendingThermographs = thermographs.filter(t => t.status === 'PENDIENTE').length;
    const observedThermographs = thermographs.filter(t => t.status === 'OBSERVADO').length;

    // Check mandatory constraints
    const missingMandatory: string[] = [];

    if (adminConfig.thermographConfigs.cardboardMandatory && cardboardRequired && cardboardStatus !== 'INSTALADO') {
      missingMandatory.push('Cartón de piso pendiente de confirmación física');
    }

    if (adminConfig.thermographConfigs.sensitechMandatory && sensitechInstalled === 0) {
      missingMandatory.push('Termógrafo digital Sensitech obligatorio pendiente de instalación');
    }

    if (adminConfig.thermographConfigs.convencionalMandatory && convencionalInstalled === 0) {
      missingMandatory.push('Termógrafo convencional espejo obligatorio pendiente de instalación');
    }

    if (pendingPallets > 0) {
      missingMandatory.push(`${pendingPallets} pallets aún no validados en estiba`);
    }

    const isReadyForDispatch = missingMandatory.length === 0;

    return {
      pallets: {
        planned: plannedPallets,
        placed: placedPallets,
        installed: installedPallets,
        pending: pendingPallets
      },
      floorCardboard: {
        required: cardboardRequired,
        coveragePercent: cardboardCoveragePercent,
        status: cardboardStatus
      },
      thermographs: {
        sensitechPlanned: sensitechItems.length,
        sensitechInstalled,
        convencionalPlanned: convencionalItems.length,
        convencionalInstalled,
        pending: pendingThermographs,
        observed: observedThermographs
      },
      isReadyForDispatch,
      missingMandatoryElements: missingMandatory
    };
  }
}

export const containerPreparationService = ContainerPreparationService.getInstance();
