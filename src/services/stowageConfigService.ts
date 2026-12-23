import { PalletType } from '../types/PalletType';
import { ContainerType, ContainerRestrictedZone } from '../types/ContainerType';
import {
  StowageTemplate,
  StowageTemplatePalletType,
  ThermographPosition,
  FloorBoardConfiguration
} from '../types/StowageTemplate';
import {
  Dispatch,
  StowagePlan,
  StowagePosition,
  StowageOrientation,
  StowageThermograph
} from '../types';
import { storageService, STORAGE_KEYS } from './storage/storageService';
import {
  INITIAL_PALLET_TYPES,
  INITIAL_STOWAGE_TEMPLATES,
  INITIAL_CONTAINER_TYPES,
  INITIAL_CONTAINER_RESTRICTED_ZONES
} from '../data/initialStowageData';
import { auditService } from './auditService';

export interface StowageValidationIssue {
  type: 'ERROR' | 'WARNING';
  code: 'OUT_OF_BOUNDS' | 'OVERLAP' | 'RESTRICTED_ZONE' | 'MISSING_PALLET_TYPE' | 'INVALID_DIMENSION' | 'CAPACITY_EXCEEDED';
  message: string;
  positionCode?: string;
  relatedPositionCode?: string;
  dimensionExceeded?: number;
  affectedSide?: string;
}

export interface StowageUtilizationMetrics {
  usableArea: number; // m²
  occupiedArea: number; // m²
  freeArea: number; // m²
  utilizationPercent: number; // %
  palletCount: number;
}

export interface PalletFormatCheckResult {
  hasDifference: boolean;
  typeDifference: boolean;
  dimensionDifference: boolean;
  orientationDifference: boolean;
  message?: string;
  expectedType?: string;
  actualType?: string;
  expectedDimensions?: string;
  actualDimensions?: string;
}

export class StowageConfigService {
  private static instance: StowageConfigService;

  private constructor() {}

  public static getInstance(): StowageConfigService {
    if (!StowageConfigService.instance) {
      StowageConfigService.instance = new StowageConfigService();
    }
    return StowageConfigService.instance;
  }

  // ==========================================================================
  // PALLET TYPES MANAGEMENT
  // ==========================================================================

  public getPalletTypes(): PalletType[] {
    const saved = storageService.getItem<PalletType[]>(STORAGE_KEYS.PALLET_TYPES, INITIAL_PALLET_TYPES);
    return Array.isArray(saved) && saved.length > 0 ? saved : INITIAL_PALLET_TYPES;
  }

  public savePalletTypes(types: PalletType[]): void {
    storageService.setItem(STORAGE_KEYS.PALLET_TYPES, types);
  }

  public getPalletTypeById(id: string): PalletType | undefined {
    return this.getPalletTypes().find(pt => pt.id === id);
  }

  public createPalletType(
    data: Omit<PalletType, 'id' | 'createdAt' | 'updatedAt'>,
    author: string = 'Administrador'
  ): PalletType {
    const newType: PalletType = {
      ...data,
      id: `pt-${crypto.randomUUID()}`,
      length: Number(data.length) || 1.20,
      width: Number(data.width) || 1.00,
      active: data.active ?? true,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      createdBy: author,
      updatedBy: author
    };

    const current = this.getPalletTypes();
    const updated = [...current, newType];
    this.savePalletTypes(updated);

    auditService.log(
      author,
      'CREAR_TIPO_PALLET',
      `Creado tipo de pallet "${newType.name}" (${newType.length.toFixed(2)} x ${newType.width.toFixed(2)} m)`,
      'PalletType',
      newType.id
    );

    return newType;
  }

  public updatePalletType(
    id: string,
    updates: Partial<PalletType>,
    author: string = 'Administrador'
  ): PalletType | null {
    const current = this.getPalletTypes();
    const index = current.findIndex(pt => pt.id === id);
    if (index === -1) return null;

    const previous = current[index];
    const updated: PalletType = {
      ...previous,
      ...updates,
      updatedAt: new Date().toISOString(),
      updatedBy: author
    };

    current[index] = updated;
    this.savePalletTypes([...current]);

    auditService.log(
      author,
      'MODIFICAR_TIPO_PALLET',
      `Modificado tipo de pallet "${updated.name}" (${updated.code})`,
      'PalletType',
      id
    );

    return updated;
  }

  /**
   * Soft-delete: active = false to preserve historical traceability.
   */
  public deactivatePalletType(id: string, author: string = 'Administrador'): boolean {
    const pt = this.updatePalletType(id, { active: false }, author);
    return pt !== null;
  }

  public activatePalletType(id: string, author: string = 'Administrador'): boolean {
    const pt = this.updatePalletType(id, { active: true }, author);
    return pt !== null;
  }

  public duplicatePalletType(id: string, author: string = 'Administrador'): PalletType | null {
    const existing = this.getPalletTypeById(id);
    if (!existing) return null;

    return this.createPalletType(
      {
        name: `${existing.name} (Copia)`,
        code: `${existing.code}-CPY`,
        length: existing.length,
        width: existing.width,
        description: existing.description,
        active: true,
        clientId: existing.clientId,
        exporterId: existing.exporterId,
        plantId: existing.plantId,
        createdBy: author,
        updatedBy: author
      },
      author
    );
  }

  /**
   * Counts how many templates currently reference this pallet type.
   */
  public getTemplatesUsageCount(palletTypeId: string): number {
    const templates = this.getStowageTemplates();
    return templates.filter(t =>
      (t.palletTypes || []).some(pt => pt.palletTypeId === palletTypeId) ||
      (t.positions || []).some(p => p.palletTypeId === palletTypeId)
    ).length;
  }

  // ==========================================================================
  // CONTAINER TYPES MANAGEMENT (CONTENEDORES REEFER & ISOMETRÍA)
  // ==========================================================================

  public getContainerTypes(): ContainerType[] {
    const saved = storageService.getItem<ContainerType[]>(STORAGE_KEYS.CONTAINER_TYPES, INITIAL_CONTAINER_TYPES);
    return Array.isArray(saved) && saved.length > 0 ? saved : INITIAL_CONTAINER_TYPES;
  }

  public saveContainerTypes(types: ContainerType[]): void {
    storageService.setItem(STORAGE_KEYS.CONTAINER_TYPES, types);
  }

  public getContainerTypeById(id: string): ContainerType | undefined {
    return this.getContainerTypes().find(ct => ct.id === id);
  }

  public createContainerType(
    data: Omit<ContainerType, 'id' | 'createdAt' | 'updatedAt'>,
    author: string = 'Administrador'
  ): ContainerType {
    const newType: ContainerType = {
      ...data,
      id: `ct-${crypto.randomUUID()}`,
      length: Number(data.length) || 12.19,
      width: Number(data.width) || 2.44,
      height: Number(data.height) || 2.89,
      usableLength: Number(data.usableLength) || 12.03,
      usableWidth: Number(data.usableWidth) || 2.35,
      usableHeight: Number(data.usableHeight) || 2.50,
      stowageTolerance: Number(data.stowageTolerance) || 0.0,
      active: data.active ?? true,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      createdBy: author,
      updatedBy: author
    };

    const current = this.getContainerTypes();
    const updated = [...current, newType];
    this.saveContainerTypes(updated);

    auditService.log(
      author,
      'CREAR_TIPO_CONTENEDOR',
      `Creado tipo de contenedor "${newType.name}" (${newType.code}) Útil: ${newType.usableLength}x${newType.usableWidth}m`,
      'ContainerType',
      newType.id
    );

    return newType;
  }

  public updateContainerType(
    id: string,
    updates: Partial<ContainerType>,
    author: string = 'Administrador'
  ): ContainerType | null {
    const current = this.getContainerTypes();
    const index = current.findIndex(ct => ct.id === id);
    if (index === -1) return null;

    const previous = current[index];
    const updated: ContainerType = {
      ...previous,
      ...updates,
      updatedAt: new Date().toISOString(),
      updatedBy: author
    };

    current[index] = updated;
    this.saveContainerTypes([...current]);

    auditService.log(
      author,
      'MODIFICAR_TIPO_CONTENEDOR',
      `Modificado tipo de contenedor "${updated.name}" (${updated.code})`,
      'ContainerType',
      id
    );

    return updated;
  }

  public deactivateContainerType(id: string, author: string = 'Administrador'): boolean {
    const ct = this.updateContainerType(id, { active: false }, author);
    return ct !== null;
  }

  public activateContainerType(id: string, author: string = 'Administrador'): boolean {
    const ct = this.updateContainerType(id, { active: true }, author);
    return ct !== null;
  }

  // ==========================================================================
  // CONTAINER RESTRICTED ZONES MANAGEMENT
  // ==========================================================================

  public getContainerRestrictedZones(): ContainerRestrictedZone[] {
    const saved = storageService.getItem<ContainerRestrictedZone[]>(
      STORAGE_KEYS.CONTAINER_RESTRICTED_ZONES,
      INITIAL_CONTAINER_RESTRICTED_ZONES
    );
    return Array.isArray(saved) && saved.length > 0 ? saved : INITIAL_CONTAINER_RESTRICTED_ZONES;
  }

  public saveContainerRestrictedZones(zones: ContainerRestrictedZone[]): void {
    storageService.setItem(STORAGE_KEYS.CONTAINER_RESTRICTED_ZONES, zones);
  }

  public getRestrictedZonesByContainerType(containerTypeId: string): ContainerRestrictedZone[] {
    return this.getContainerRestrictedZones().filter(z => z.containerTypeId === containerTypeId && z.active);
  }

  public createRestrictedZone(
    data: Omit<ContainerRestrictedZone, 'id' | 'createdAt' | 'updatedAt'>,
    author: string = 'Administrador'
  ): ContainerRestrictedZone {
    const newZone: ContainerRestrictedZone = {
      ...data,
      id: `crz-${crypto.randomUUID()}`,
      active: data.active ?? true,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    const current = this.getContainerRestrictedZones();
    this.saveContainerRestrictedZones([...current, newZone]);

    auditService.log(
      author,
      'CREAR_ZONA_RESTRINGIDA',
      `Creada zona restringida "${newZone.name}" (${newZone.width}x${newZone.length}m) en contenedor ${newZone.containerTypeId}`,
      'ContainerRestrictedZone',
      newZone.id
    );

    return newZone;
  }

  public deleteRestrictedZone(id: string, author: string = 'Administrador'): boolean {
    const current = this.getContainerRestrictedZones();
    const filtered = current.filter(z => z.id !== id);
    if (filtered.length === current.length) return false;

    this.saveContainerRestrictedZones(filtered);
    auditService.log(
      author,
      'ELIMINAR_ZONA_RESTRINGIDA',
      `Eliminada zona restringida ${id}`,
      'ContainerRestrictedZone',
      id
    );
    return true;
  }

  // ==========================================================================
  // STOWAGE TEMPLATES MANAGEMENT
  // ==========================================================================

  public getStowageTemplates(): StowageTemplate[] {
    const saved = storageService.getItem<StowageTemplate[]>(STORAGE_KEYS.STOWAGE_TEMPLATES, INITIAL_STOWAGE_TEMPLATES);
    return Array.isArray(saved) && saved.length > 0 ? saved : INITIAL_STOWAGE_TEMPLATES;
  }

  public saveStowageTemplates(templates: StowageTemplate[]): void {
    storageService.setItem(STORAGE_KEYS.STOWAGE_TEMPLATES, templates);
  }

  public getStowageTemplateById(id: string): StowageTemplate | undefined {
    return this.getStowageTemplates().find(t => t.id === id);
  }

  public createStowageTemplate(
    data: Omit<StowageTemplate, 'id' | 'version' | 'createdAt' | 'updatedAt'>,
    author: string = 'Administrador'
  ): StowageTemplate {
    const newTemplate: StowageTemplate = {
      ...data,
      id: `tmpl-${crypto.randomUUID()}`,
      version: 1,
      containerType: data.containerType || "40' High Cube Reefer",
      containerLength: data.containerLength || 12.03,
      containerWidth: data.containerWidth || 2.35,
      palletTypes: data.palletTypes || [],
      positions: data.positions || [],
      thermographPositions: data.thermographPositions || [],
      floorBoardConfiguration: data.floorBoardConfiguration,
      orientationMode: data.orientationMode || 'MIXTO',
      status: data.status || 'BORRADOR',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      createdBy: author,
      updatedBy: author
    };

    const current = this.getStowageTemplates();
    this.saveStowageTemplates([...current, newTemplate]);

    auditService.log(
      author,
      'CREAR_PLANTILLA_ESTIBA',
      `Creada plantilla de estiba "${newTemplate.name}" (${newTemplate.code}) v1 con ${newTemplate.positions.length} posiciones`,
      'StowageTemplate',
      newTemplate.id
    );

    return newTemplate;
  }

  public updateStowageTemplate(
    id: string,
    updates: Partial<StowageTemplate>,
    incrementVersion: boolean = false,
    author: string = 'Administrador'
  ): StowageTemplate | null {
    const current = this.getStowageTemplates();
    const index = current.findIndex(t => t.id === id);
    if (index === -1) return null;

    const previous = current[index];
    const newVersion = incrementVersion ? (previous.version || 1) + 1 : (previous.version || 1);

    const updated: StowageTemplate = {
      ...previous,
      ...updates,
      version: newVersion,
      updatedAt: new Date().toISOString(),
      updatedBy: author
    };

    current[index] = updated;
    this.saveStowageTemplates([...current]);

    auditService.log(
      author,
      incrementVersion ? 'NUEVA_VERSION_PLANTILLA' : 'MODIFICAR_PLANTILLA_ESTIBA',
      `Actualizada plantilla "${updated.name}" a versión ${updated.version}`,
      'StowageTemplate',
      id
    );

    return updated;
  }

  public duplicateStowageTemplate(id: string, author: string = 'Administrador'): StowageTemplate | null {
    const existing = this.getStowageTemplateById(id);
    if (!existing) return null;

    const clonedPositions: StowagePosition[] = (existing.positions || []).map(p => ({
      ...p,
      id: `pos-${crypto.randomUUID()}`,
      palletId: undefined,
      palletFolio: undefined,
      status: 'VACIA',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    }));

    return this.createStowageTemplate(
      {
        name: `${existing.name} (Copia)`,
        code: `${existing.code}-CPY`,
        description: existing.description,
        containerType: existing.containerType,
        containerLength: existing.containerLength,
        containerWidth: existing.containerWidth,
        palletTypes: JSON.parse(JSON.stringify(existing.palletTypes || [])),
        positions: clonedPositions,
        thermographPositions: JSON.parse(JSON.stringify(existing.thermographPositions || [])),
        floorBoardConfiguration: existing.floorBoardConfiguration ? JSON.parse(JSON.stringify(existing.floorBoardConfiguration)) : undefined,
        orientationMode: existing.orientationMode,
        status: 'BORRADOR',
        clientId: existing.clientId,
        exporterId: existing.exporterId,
        plantId: existing.plantId,
        createdBy: author,
        updatedBy: author
      },
      author
    );
  }

  // ==========================================================================
  // PHYSICAL VALIDATION ENGINE (REGLAS FÍSICAS REEFER & GEOMETRÍA REAL)
  // ==========================================================================

  public validatePhysicalLayout(params: {
    usableLength: number;
    usableWidth: number;
    stowageTolerance?: number;
    positions: StowagePosition[];
    restrictedZones?: ContainerRestrictedZone[];
  }): StowageValidationIssue[] {
    const issues: StowageValidationIssue[] = [];
    const containerL = params.usableLength || 12.03;
    const containerW = params.usableWidth || 2.35;
    const tol = params.stowageTolerance ?? 0.005; // default 5mm numerical tolerance
    const positions = params.positions || [];
    const restrictedZones = (params.restrictedZones || []).filter(z => z.active);

    if (positions.length === 0) {
      issues.push({
        type: 'ERROR',
        code: 'CAPACITY_EXCEEDED',
        message: 'No existen posiciones de pallet definidas en el plano de estiba.'
      });
      return issues;
    }

    // 1. Boundary & Dimension check
    for (const pos of positions) {
      if (!pos.palletTypeId) {
        issues.push({
          type: 'WARNING',
          code: 'MISSING_PALLET_TYPE',
          positionCode: pos.positionCode,
          message: `La posición ${pos.positionCode} no tiene un Tipo de Pallet asignado.`
        });
      }

      if (pos.width <= 0 || pos.length <= 0) {
        issues.push({
          type: 'ERROR',
          code: 'INVALID_DIMENSION',
          positionCode: pos.positionCode,
          message: `La posición ${pos.positionCode} tiene dimensiones físicas no válidas (${pos.width}m x ${pos.length}m).`
        });
      }

      // Check left wall
      if (pos.x < -tol) {
        const diff = Math.abs(pos.x);
        issues.push({
          type: 'WARNING',
          code: 'OUT_OF_BOUNDS',
          positionCode: pos.positionCode,
          dimensionExceeded: Number(diff.toFixed(2)),
          affectedSide: 'lateral izquierdo',
          message: `⚠️ PALLET FUERA DEL ÁREA ÚTIL DEL CONTENEDOR: Posición ${pos.positionCode} excede el lateral izquierdo en ${diff.toFixed(2)} m.`
        });
      }

      // Check right wall
      const rightEdge = pos.x + pos.width;
      if (rightEdge > containerW + tol) {
        const diff = rightEdge - containerW;
        issues.push({
          type: 'WARNING',
          code: 'OUT_OF_BOUNDS',
          positionCode: pos.positionCode,
          dimensionExceeded: Number(diff.toFixed(2)),
          affectedSide: 'lateral derecho',
          message: `⚠️ PALLET FUERA DEL ÁREA ÚTIL DEL CONTENEDOR: Posición ${pos.positionCode} excede el lateral derecho en ${diff.toFixed(2)} m.`
        });
      }

      // Check motor front wall
      if (pos.y < -tol) {
        const diff = Math.abs(pos.y);
        issues.push({
          type: 'WARNING',
          code: 'OUT_OF_BOUNDS',
          positionCode: pos.positionCode,
          dimensionExceeded: Number(diff.toFixed(2)),
          affectedSide: 'pared frontal (motor)',
          message: `⚠️ PALLET FUERA DEL ÁREA ÚTIL DEL CONTENEDOR: Posición ${pos.positionCode} excede la pared frontal (motor) en ${diff.toFixed(2)} m.`
        });
      }

      // Check rear door wall
      const bottomEdge = pos.y + pos.length;
      if (bottomEdge > containerL + tol) {
        const diff = bottomEdge - containerL;
        issues.push({
          type: 'WARNING',
          code: 'OUT_OF_BOUNDS',
          positionCode: pos.positionCode,
          dimensionExceeded: Number(diff.toFixed(2)),
          affectedSide: 'puerta trasera',
          message: `⚠️ PALLET FUERA DEL ÁREA ÚTIL DEL CONTENEDOR: Posición ${pos.positionCode} excede la puerta trasera en ${diff.toFixed(2)} m.`
        });
      }

      // Check restricted zones
      for (const zone of restrictedZones) {
        const zoneRight = zone.x + zone.width;
        const zoneBottom = zone.y + zone.length;
        const palletRight = pos.x + pos.width;
        const palletBottom = pos.y + pos.length;

        const overlapsZone = (pos.x < zoneRight - tol) && (palletRight > zone.x + tol) &&
                             (pos.y < zoneBottom - tol) && (palletBottom > zone.y + tol);

        if (overlapsZone) {
          issues.push({
            type: 'WARNING',
            code: 'RESTRICTED_ZONE',
            positionCode: pos.positionCode,
            message: `⚠️ PALLET EN ZONA NO UTILIZABLE: Posición ${pos.positionCode} invade ${zone.name} (${zone.reason}).`
          });
        }
      }
    }

    // 2. Physical Overlap check between positions
    for (let i = 0; i < positions.length; i++) {
      const p1 = positions[i];
      for (let j = i + 1; j < positions.length; j++) {
        const p2 = positions[j];

        // AABB Collision check with tolerance (gap = 0 touching is ALLOWED and desirable, not an overlap)
        const overlapX = (p1.x < p2.x + p2.width - tol) && (p1.x + p1.width > p2.x + tol);
        const overlapY = (p1.y < p2.y + p2.length - tol) && (p1.y + p1.length > p2.y + tol);

        if (overlapX && overlapY) {
          issues.push({
            type: 'WARNING',
            code: 'OVERLAP',
            positionCode: p1.positionCode,
            relatedPositionCode: p2.positionCode,
            message: `⚠️ PALLETS SUPERPUESTOS: Superposición física detectada entre las posiciones ${p1.positionCode} y ${p2.positionCode}.`
          });
        }
      }
    }

    return issues;
  }

  public validateTemplatePhysicalLayout(
    template: Pick<StowageTemplate, 'containerLength' | 'containerWidth' | 'positions' | 'palletTypes' | 'usableLength' | 'usableWidth' | 'stowageTolerance' | 'restrictedZones'>
  ): StowageValidationIssue[] {
    return this.validatePhysicalLayout({
      usableLength: template.usableLength || template.containerLength || 12.03,
      usableWidth: template.usableWidth || template.containerWidth || 2.35,
      stowageTolerance: template.stowageTolerance ?? 0.005,
      positions: template.positions || [],
      restrictedZones: template.restrictedZones
    });
  }

  /**
   * Calculates surface utilization metrics in square meters.
   */
  public calculateStowageUtilization(
    usableWidth: number,
    usableLength: number,
    positions: StowagePosition[]
  ): StowageUtilizationMetrics {
    const usableArea = Number((usableWidth * usableLength).toFixed(2));
    const occupiedArea = Number(
      positions.reduce((acc, p) => acc + ((p.width || 1.0) * (p.length || 1.2)), 0).toFixed(2)
    );
    const freeArea = Number(Math.max(0, usableArea - occupiedArea).toFixed(2));
    const utilizationPercent = usableArea > 0 ? Number(((occupiedArea / usableArea) * 100).toFixed(1)) : 0;

    return {
      usableArea,
      occupiedArea,
      freeArea,
      utilizationPercent,
      palletCount: positions.length
    };
  }

  /**
   * Snaps a pallet to an adjacent neighbor pallet with exact gap (default 0).
   */
  public snapPalletToAdjacent(
    currentPos: StowagePosition,
    targetPos: StowagePosition,
    direction: 'RIGHT' | 'LEFT' | 'BELOW' | 'ABOVE',
    gap: number = 0
  ): StowagePosition {
    const updated = { ...currentPos };

    switch (direction) {
      case 'RIGHT':
        updated.x = Number((targetPos.x + targetPos.width + gap).toFixed(3));
        updated.y = targetPos.y;
        break;
      case 'LEFT':
        updated.x = Number((targetPos.x - currentPos.width - gap).toFixed(3));
        updated.y = targetPos.y;
        break;
      case 'BELOW':
        updated.y = Number((targetPos.y + targetPos.length + gap).toFixed(3));
        updated.x = targetPos.x;
        break;
      case 'ABOVE':
        updated.y = Number((targetPos.y - currentPos.length - gap).toFixed(3));
        updated.x = targetPos.x;
        break;
    }

    updated.updatedAt = new Date().toISOString();
    return updated;
  }

  /**
   * Sticks a pallet flush against a specific container wall with exact physical coordinates (gap = 0).
   */
  public stickToWall(
    pos: StowagePosition,
    wall: 'LEFT' | 'RIGHT' | 'TOP_MOTOR' | 'BOTTOM_DOOR',
    usableWidth: number,
    usableLength: number,
    gap: number = 0
  ): StowagePosition {
    const updated = { ...pos };

    switch (wall) {
      case 'LEFT':
        updated.x = Number(gap.toFixed(3));
        break;
      case 'RIGHT':
        updated.x = Number(Math.max(0, usableWidth - pos.width - gap).toFixed(3));
        break;
      case 'TOP_MOTOR':
        updated.y = Number(gap.toFixed(3));
        break;
      case 'BOTTOM_DOOR':
        updated.y = Number(Math.max(0, usableLength - pos.length - gap).toFixed(3));
        break;
    }

    updated.updatedAt = new Date().toISOString();
    return updated;
  }

  /**
   * Joins selected pallet to an adjacent neighbor in the given direction.
   */
  public joinToNeighbor(
    selectedPos: StowagePosition,
    allPositions: StowagePosition[],
    direction: 'LEFT' | 'RIGHT' | 'UP' | 'DOWN',
    gap: number = 0
  ): { updatedPos: StowagePosition; targetCode: string } | null {
    let target: StowagePosition | null = null;
    let minDistance = Infinity;

    allPositions.forEach(other => {
      if (other.positionCode === selectedPos.positionCode) return;

      if (direction === 'LEFT') {
        // Find neighbor to the left of selectedPos
        if (other.x + other.width <= selectedPos.x + 0.10) {
          const dist = selectedPos.x - (other.x + other.width);
          // Prioritize pallets that overlap in Y axis
          const yOverlap = (selectedPos.y < other.y + other.length) && (selectedPos.y + selectedPos.length > other.y);
          const effectiveDist = yOverlap ? dist : dist + 5.0;
          if (effectiveDist >= -0.05 && effectiveDist < minDistance) {
            minDistance = effectiveDist;
            target = other;
          }
        }
      } else if (direction === 'RIGHT') {
        // Find neighbor to the right of selectedPos
        if (other.x >= selectedPos.x + selectedPos.width - 0.10) {
          const dist = other.x - (selectedPos.x + selectedPos.width);
          const yOverlap = (selectedPos.y < other.y + other.length) && (selectedPos.y + selectedPos.length > other.y);
          const effectiveDist = yOverlap ? dist : dist + 5.0;
          if (effectiveDist >= -0.05 && effectiveDist < minDistance) {
            minDistance = effectiveDist;
            target = other;
          }
        }
      } else if (direction === 'UP') {
        // Find neighbor above (towards motor wall)
        if (other.y + other.length <= selectedPos.y + 0.10) {
          const dist = selectedPos.y - (other.y + other.length);
          const xOverlap = (selectedPos.x < other.x + other.width) && (selectedPos.x + selectedPos.width > other.x);
          const effectiveDist = xOverlap ? dist : dist + 5.0;
          if (effectiveDist >= -0.05 && effectiveDist < minDistance) {
            minDistance = effectiveDist;
            target = other;
          }
        }
      } else if (direction === 'DOWN') {
        // Find neighbor below (towards rear doors)
        if (other.y >= selectedPos.y + selectedPos.length - 0.10) {
          const dist = other.y - (selectedPos.y + selectedPos.length);
          const xOverlap = (selectedPos.x < other.x + other.width) && (selectedPos.x + selectedPos.width > other.x);
          const effectiveDist = xOverlap ? dist : dist + 5.0;
          if (effectiveDist >= -0.05 && effectiveDist < minDistance) {
            minDistance = effectiveDist;
            target = other;
          }
        }
      }
    });

    if (!target) return null;

    const dirMap: Record<'LEFT' | 'RIGHT' | 'UP' | 'DOWN', 'RIGHT' | 'LEFT' | 'BELOW' | 'ABOVE'> = {
      LEFT: 'RIGHT', // selected sits to the right of other, so snap selected to other's right edge
      RIGHT: 'LEFT', // selected sits to the left of other, so snap selected to other's left edge
      UP: 'BELOW',  // selected sits below other, snap selected to other's bottom edge
      DOWN: 'ABOVE' // selected sits above other, snap selected to other's top edge
    };

    const targetPos = target as StowagePosition;
    const snapped = this.snapPalletToAdjacent(selectedPos, targetPos, dirMap[direction], gap);
    return { updatedPos: snapped, targetCode: targetPos.positionCode };
  }

  /**
   * Snaps selected pallet to its closest neighbor pallet across any of the 4 edges.
   */
  public snapToClosestNeighbor(
    selectedPos: StowagePosition,
    allPositions: StowagePosition[],
    gap: number = 0
  ): { updatedPos: StowagePosition; targetCode: string; edge: string } | null {
    let bestResult: { updatedPos: StowagePosition; targetCode: string; edge: string; distance: number } | null = null as any;

    allPositions.forEach(other => {
      if (other.positionCode === selectedPos.positionCode) return;

      // 1. Right edge of other to left edge of selected
      const distLeft = Math.abs(selectedPos.x - (other.x + other.width));
      // 2. Left edge of other to right edge of selected
      const distRight = Math.abs((selectedPos.x + selectedPos.width) - other.x);
      // 3. Bottom edge of other to top edge of selected
      const distTop = Math.abs(selectedPos.y - (other.y + other.length));
      // 4. Top edge of other to bottom edge of selected
      const distBottom = Math.abs((selectedPos.y + selectedPos.length) - other.y);

      // Check which is closest
      const candidates = [
        { dist: distLeft, dir: 'RIGHT' as const, edge: 'Borde derecho de ' + other.positionCode },
        { dist: distRight, dir: 'LEFT' as const, edge: 'Borde izquierdo de ' + other.positionCode },
        { dist: distTop, dir: 'BELOW' as const, edge: 'Borde inferior de ' + other.positionCode },
        { dist: distBottom, dir: 'ABOVE' as const, edge: 'Borde superior de ' + other.positionCode },
      ];

      candidates.forEach(c => {
        if (!bestResult || c.dist < bestResult.distance) {
          const snapped = this.snapPalletToAdjacent(selectedPos, other, c.dir, gap);
          bestResult = {
            updatedPos: snapped,
            targetCode: other.positionCode,
            edge: c.edge,
            distance: c.dist
          };
        }
      });
    });

    const res: { updatedPos: StowagePosition; targetCode: string; edge: string; distance: number } | null = bestResult;
    return res ? { updatedPos: res.updatedPos, targetCode: res.targetCode, edge: res.edge } : null;
  }

  /**
   * Aligns a pallet relative to container walls or centering without artificial margins.
   */
  public alignPallet(
    pos: StowagePosition,
    alignment: 'LEFT' | 'RIGHT' | 'CENTER_H' | 'TOP_MOTOR' | 'BOTTOM_DOOR',
    usableWidth: number,
    usableLength: number
  ): StowagePosition {
    const updated = { ...pos };

    switch (alignment) {
      case 'LEFT':
        updated.x = 0.00;
        break;
      case 'RIGHT':
        updated.x = Number(Math.max(0, usableWidth - pos.width).toFixed(3));
        break;
      case 'CENTER_H':
        updated.x = Number(Math.max(0, (usableWidth - pos.width) / 2).toFixed(3));
        break;
      case 'TOP_MOTOR':
        updated.y = 0.00;
        break;
      case 'BOTTOM_DOOR':
        updated.y = Number(Math.max(0, usableLength - pos.length).toFixed(3));
        break;
    }

    updated.updatedAt = new Date().toISOString();
    return updated;
  }

  /**
   * Sets orientation physically modifying dimensions (PUNTA vs ESPEJO).
   */
  public setOrientation(
    pos: StowagePosition,
    targetOrientation: StowageOrientation,
    palletTypes: PalletType[],
    usableWidth: number = 2.35,
    usableLength: number = 12.03,
    _allPositions?: StowagePosition[]
  ): StowagePosition {
    if (pos.orientation === targetOrientation) return pos;

    const pt = palletTypes.find(t => t.id === pos.palletTypeId) || palletTypes[0];
    const baseLength = pt ? pt.length : 1.20;
    const baseWidth = pt ? pt.width : 1.00;

    const newWidth = targetOrientation === 'PUNTA' ? baseWidth : baseLength;
    const newLength = targetOrientation === 'PUNTA' ? baseLength : baseWidth;

    let newX = pos.x;
    let newY = pos.y;

    // If pallet was flush against right wall, keep it flush against right wall with new width
    const wasRightSide = (pos.x > usableWidth / 2) || (Math.abs(pos.x + pos.width - usableWidth) < 0.05);
    if (wasRightSide) {
      newX = Number(Math.max(0, usableWidth - newWidth).toFixed(3));
    } else if (pos.x < 0.05) {
      newX = 0.00;
    }

    if (newX + newWidth > usableWidth) {
      newX = Number(Math.max(0, usableWidth - newWidth).toFixed(3));
    }
    if (newY + newLength > usableLength) {
      newY = Number(Math.max(0, usableLength - newLength).toFixed(3));
    }

    return {
      ...pos,
      width: Number(newWidth.toFixed(3)),
      length: Number(newLength.toFixed(3)),
      orientation: targetOrientation,
      x: Number(newX.toFixed(3)),
      y: Number(newY.toFixed(3)),
      updatedAt: new Date().toISOString()
    };
  }

  /**
   * Rotates a pallet 90 degrees physically (swapping width and length and orientation),
   * ensuring container bounds without arbitrary automatic displacement.
   */
  public rotatePallet90(
    pos: StowagePosition,
    usableWidth: number = 2.35,
    usableLength: number = 12.03,
    _allPositions?: StowagePosition[]
  ): StowagePosition {
    const newWidth = pos.length;
    const newLength = pos.width;
    const newOrientation: StowageOrientation = pos.orientation === 'PUNTA' ? 'ESPEJO' : 'PUNTA';

    let newX = pos.x;
    let newY = pos.y;

    // If pallet was flush against right wall, keep it flush against right wall with new width
    const wasRightSide = (pos.x > usableWidth / 2) || (Math.abs(pos.x + pos.width - usableWidth) < 0.05);
    if (wasRightSide) {
      newX = Number(Math.max(0, usableWidth - newWidth).toFixed(3));
    } else if (pos.x < 0.05) {
      newX = 0.00;
    }

    if (newX + newWidth > usableWidth) {
      newX = Number(Math.max(0, usableWidth - newWidth).toFixed(3));
    }
    if (newY + newLength > usableLength) {
      newY = Number(Math.max(0, usableLength - newLength).toFixed(3));
    }

    return {
      ...pos,
      width: Number(newWidth.toFixed(3)),
      length: Number(newLength.toFixed(3)),
      orientation: newOrientation,
      x: Number(newX.toFixed(3)),
      y: Number(newY.toFixed(3)),
      updatedAt: new Date().toISOString()
    };
  }

  /**
   * Smart Assist: Removes artificial gaps and packs rows snuggly with gap = 0.
   */
  public autoSnugPositions(
    positions: StowagePosition[],
    usableWidth: number = 2.35,
    _usableLength: number = 12.03
  ): StowagePosition[] {
    if (positions.length === 0) return [];

    // Group by row or approximate Y
    const sorted = [...positions].sort((a, b) => a.y - b.y || a.x - b.x);

    // Identify rows
    const rowMap = new Map<number, StowagePosition[]>();
    for (const pos of sorted) {
      const row = pos.row || 1;
      if (!rowMap.has(row)) {
        rowMap.set(row, []);
      }
      rowMap.get(row)!.push(pos);
    }

    const result: StowagePosition[] = [];
    let currentY = 0.06; // Starting clearance from motor wall

    const sortedRows = Array.from(rowMap.keys()).sort((a, b) => a - b);

    for (const rowNum of sortedRows) {
      const rowPositions = rowMap.get(rowNum)!.sort((a, b) => a.x - b.x);
      let maxRowLength = 0;

      if (rowPositions.length === 1) {
        // Single pallet in this row (e.g. remate euro pallet centered)
        const p = rowPositions[0];
        const x = Number(((usableWidth - p.width) / 2).toFixed(3));
        result.push({
          ...p,
          x: Math.max(0, x),
          y: Number(currentY.toFixed(3)),
          updatedAt: new Date().toISOString()
        });
        maxRowLength = p.length;
      } else if (rowPositions.length === 2) {
        // Paired pallets:
        // Si el ancho combinado cabe en el contenedor (ej: 1.00m + 1.00m = 2.00m <= 2.35m o 1.00m + 1.20m = 2.20m <= 2.35m):
        // Se acomodan respetando los espacios sin colocarse uno sobre otro.
        // Si el ancho combinado excede el ancho útil (ej: dos pallets ESPEJO de 1.20m = 2.40m > 2.35m):
        // NO se superponen; se escalonan consecutivamente en el eje Y (pallet a pallet, gap 0 longitudinal).
        const p1 = rowPositions[0];
        const p2 = rowPositions[1];
        const combinedWidth = p1.width + p2.width;

        if (combinedWidth <= usableWidth + 0.005) {
          // Caben pareados sin superponerse
          const p1X = 0.00;
          const p2X = Number(Math.max(0, usableWidth - p2.width).toFixed(3));

          result.push({
            ...p1,
            x: p1X,
            y: Number(currentY.toFixed(3)),
            updatedAt: new Date().toISOString()
          });

          result.push({
            ...p2,
            x: p2X,
            y: Number(currentY.toFixed(3)),
            updatedAt: new Date().toISOString()
          });

          maxRowLength = Math.max(p1.length, p2.length);
        } else {
          // NO caben uno al lado del otro sin superponerse (ej: dos espejos de 1.20m en 2.35m)
          // Se acomodan consecutivamente apegados pallet a pallet en Y (GAP = 0) para NO colocarse uno sobre otro
          result.push({
            ...p1,
            x: 0.00,
            y: Number(currentY.toFixed(3)),
            updatedAt: new Date().toISOString()
          });

          const nextY = Number((currentY + p1.length).toFixed(3));
          result.push({
            ...p2,
            x: Number(Math.max(0, usableWidth - p2.width).toFixed(3)),
            y: nextY,
            updatedAt: new Date().toISOString()
          });

          maxRowLength = p1.length + p2.length;
        }
      } else {
        // Multiple pallets
        let currentX = 0.00;
        let localRowY = currentY;
        for (const p of rowPositions) {
          if (currentX + p.width > usableWidth + 0.005) {
            // Salta a la siguiente posición en Y si excede ancho útil para evitar superposición
            localRowY = Number((localRowY + p.length).toFixed(3));
            currentX = 0.00;
          }
          result.push({
            ...p,
            x: Number(currentX.toFixed(3)),
            y: Number(localRowY.toFixed(3)),
            updatedAt: new Date().toISOString()
          });
          currentX = Number((currentX + p.width).toFixed(3)); // GAP = 0!
          maxRowLength = Math.max(maxRowLength, (localRowY - currentY) + p.length);
        }
      }

      // Next row touches this row with GAP = 0
      currentY = Number((currentY + maxRowLength).toFixed(3));
    }

    return result;
  }

  /**
   * Apega los pallets entre sí (pallet a pallet, GAP = 0) tanto en PUNTA como en ESPEJO,
   * sin perder espacios entre pallets y sin superponerlos nunca.
   */
  public snugPalletToPallet(
    positions: StowagePosition[],
    usableWidth: number = 2.35,
    _usableLength: number = 12.03
  ): StowagePosition[] {
    if (!positions || positions.length === 0) return [];

    // Ordenar de frente motor (Y) a puerta, y de izquierda a derecha (X)
    const sorted = [...positions].sort((a, b) => a.y - b.y || a.x - b.x);

    // Agrupar en filas aproximadas por Y
    const rows: StowagePosition[][] = [];
    let currentRow: StowagePosition[] = [];
    let currentYVal = -1;

    for (const p of sorted) {
      if (currentYVal < 0 || Math.abs(p.y - currentYVal) > 0.40) {
        if (currentRow.length > 0) rows.push(currentRow);
        currentRow = [p];
        currentYVal = p.y;
      } else {
        currentRow.push(p);
      }
    }
    if (currentRow.length > 0) rows.push(currentRow);

    const result: StowagePosition[] = [];
    let curY = 0.06; // Margen de inicio desde pared motor

    for (const r of rows) {
      const sortedInRow = r.sort((a, b) => a.x - b.x);

      if (sortedInRow.length === 1) {
        const p = sortedInRow[0];
        // Si es pallet impar en remate
        const centeredX = Number(((usableWidth - p.width) / 2).toFixed(3));
        result.push({
          ...p,
          x: Math.max(0, centeredX),
          y: Number(curY.toFixed(3)),
          updatedAt: new Date().toISOString()
        });
        curY = Number((curY + p.length).toFixed(3));
      } else if (sortedInRow.length === 2) {
        const p1 = sortedInRow[0];
        const p2 = sortedInRow[1];
        const totalW = p1.width + p2.width;

        if (totalW <= usableWidth + 0.005) {
          // Caben pareados a lo ancho: se apegan pallet a pallet (GAP = 0) sin perder espacio
          const p1X = 0.00;
          // Pallet 2 se apega directamente al borde derecho del Pallet 1
          const p2X = Number(p1.width.toFixed(3));

          result.push({
            ...p1,
            x: p1X,
            y: Number(curY.toFixed(3)),
            updatedAt: new Date().toISOString()
          });

          result.push({
            ...p2,
            x: p2X,
            y: Number(curY.toFixed(3)),
            updatedAt: new Date().toISOString()
          });

          const maxLen = Math.max(p1.length, p2.length);
          curY = Number((curY + maxLen).toFixed(3));
        } else {
          // NO caben a lo ancho (ej: dos ESPEJOS de 1.20m = 2.40m > 2.35m)
          // Se apegan pallet a pallet a lo largo (GAP = 0 en Y) para NO colocar uno sobre otro
          result.push({
            ...p1,
            x: 0.00,
            y: Number(curY.toFixed(3)),
            updatedAt: new Date().toISOString()
          });
          const nextY = Number((curY + p1.length).toFixed(3));
          result.push({
            ...p2,
            x: Number(Math.max(0, usableWidth - p2.width).toFixed(3)),
            y: nextY,
            updatedAt: new Date().toISOString()
          });
          curY = Number((nextY + p2.length).toFixed(3));
        }
      } else {
        // Más de 2 pallets: se acomodan pegados pallet a pallet de izquierda a derecha
        let curX = 0.00;
        let maxRowLen = 0;
        for (const p of sortedInRow) {
          if (curX + p.width > usableWidth + 0.005) {
            // Siguiente subfila
            curY = Number((curY + maxRowLen).toFixed(3));
            curX = 0.00;
            maxRowLen = 0;
          }
          result.push({
            ...p,
            x: Number(curX.toFixed(3)),
            y: Number(curY.toFixed(3)),
            updatedAt: new Date().toISOString()
          });
          curX = Number((curX + p.width).toFixed(3));
          maxRowLen = Math.max(maxRowLen, p.length);
        }
        curY = Number((curY + maxRowLen).toFixed(3));
      }
    }

    return result;
  }

  /**
   * Resuelve superposiciones físicas (pallets colocados uno sobre otro)
   * separándolos y apegándolos borde a borde (gap 0) para respetar sus espacios.
   */
  public resolveOverlaps(
    positions: StowagePosition[],
    usableWidth: number = 2.35,
    usableLength: number = 12.03
  ): StowagePosition[] {
    if (!positions || positions.length === 0) return [];

    const tol = 0.005;
    let resolved = [...positions];

    // Iterar para resolver colisiones AABB
    for (let pass = 0; pass < 3; pass++) {
      let hasOverlap = false;

      for (let i = 0; i < resolved.length; i++) {
        for (let j = i + 1; j < resolved.length; j++) {
          const p1 = resolved[i];
          const p2 = resolved[j];

          const overlapX = (p1.x < p2.x + p2.width - tol) && (p1.x + p1.width > p2.x + tol);
          const overlapY = (p1.y < p2.y + p2.length - tol) && (p1.y + p1.length > p2.y + tol);

          if (overlapX && overlapY) {
            hasOverlap = true;
            // Resolver: si caben en X, desplazar p2 a la derecha de p1
            if (p1.x + p1.width + p2.width <= usableWidth + tol) {
              resolved[j] = {
                ...p2,
                x: Number((p1.x + p1.width).toFixed(3)),
                updatedAt: new Date().toISOString()
              };
            } else {
              // Si no caben en X, desplazar p2 inmediatamente detrás de p1 en Y (gap 0)
              resolved[j] = {
                ...p2,
                y: Number((p1.y + p1.length).toFixed(3)),
                updatedAt: new Date().toISOString()
              };
            }
          }
        }
      }

      if (!hasOverlap) break;
    }

    return resolved;
  }

  /**
   * Apega los pallets estibados al lado izquierdo a la pared izquierda (X = 0.00m)
   * y los pallets estibados al lado derecho a la pared derecha (X = usableWidth - ancho),
   * garantizando que NUNCA se superpongan si el ancho combinado excede el contenedor.
   */
  public snugPalletsToLateralWalls(
    positions: StowagePosition[],
    usableWidth: number = 2.35
  ): StowagePosition[] {
    if (!positions || positions.length === 0) return [];

    // Agrupar por fila para verificar colisión lateral
    const sorted = [...positions].sort((a, b) => a.y - b.y || a.x - b.x);
    const rowMap = new Map<number, StowagePosition[]>();

    for (const p of sorted) {
      const row = p.row || Math.floor(sorted.indexOf(p) / 2) + 1;
      if (!rowMap.has(row)) rowMap.set(row, []);
      rowMap.get(row)!.push(p);
    }

    const updated: StowagePosition[] = [];

    rowMap.forEach((rowPositions, _rowNum) => {
      if (rowPositions.length === 1) {
        const pos = rowPositions[0];
        if (pos.column === 3) {
          const centeredX = Number(((usableWidth - pos.width) / 2).toFixed(3));
          updated.push({ ...pos, x: Math.max(0, centeredX), updatedAt: new Date().toISOString() });
        } else {
          const isLeft = pos.column === 1 || (pos.x + pos.width / 2) < (usableWidth / 2);
          const targetX = isLeft ? 0.00 : Number(Math.max(0, usableWidth - pos.width).toFixed(3));
          updated.push({ ...pos, x: targetX, updatedAt: new Date().toISOString() });
        }
      } else if (rowPositions.length === 2) {
        const p1 = rowPositions[0];
        const p2 = rowPositions[1];
        const totalW = p1.width + p2.width;

        if (totalW <= usableWidth + 0.005) {
          // Ambos caben sin superponerse apegados a sus paredes
          updated.push({
            ...p1,
            x: 0.00,
            column: 1,
            updatedAt: new Date().toISOString()
          });
          updated.push({
            ...p2,
            x: Number(Math.max(0, usableWidth - p2.width).toFixed(3)),
            column: 2,
            updatedAt: new Date().toISOString()
          });
        } else {
          // Superan el ancho útil (ej: dos espejos de 1.20m = 2.40m > 2.35m)
          // No colocarlos uno sobre otro: p1 a pared izq, p2 a pared der escalonado en Y
          updated.push({
            ...p1,
            x: 0.00,
            column: 1,
            updatedAt: new Date().toISOString()
          });
          const staggeredY = Number((p1.y + p1.length).toFixed(3));
          updated.push({
            ...p2,
            x: Number(Math.max(0, usableWidth - p2.width).toFixed(3)),
            y: staggeredY,
            column: 2,
            updatedAt: new Date().toISOString()
          });
        }
      } else {
        // Múltiples pallets
        let curX = 0.00;
        for (const p of rowPositions) {
          updated.push({
            ...p,
            x: Number(curX.toFixed(3)),
            updatedAt: new Date().toISOString()
          });
          curX = Number((curX + p.width).toFixed(3));
        }
      }
    });

    return updated;
  }

  /**
   * Desplaza direccionalmente un pallet (UP, DOWN, LEFT, RIGHT) evitando estrictamente
   * cualquier solapamiento. Se detiene exactamente en el borde del obstáculo o pared con gap = 0.
   */
  public movePalletDirectional(
    selectedCode: string,
    direction: 'UP' | 'DOWN' | 'LEFT' | 'RIGHT',
    stepMeters: number,
    allPositions: StowagePosition[],
    usableWidth: number = 2.35,
    usableLength: number = 12.03
  ): {
    updatedPositions: StowagePosition[];
    movedPos: StowagePosition;
    stoppedByObstacle: boolean;
    obstacleDesc?: string;
  } {
    const currentPos = allPositions.find(p => p.positionCode === selectedCode);
    if (!currentPos) {
      throw new Error(`Posición ${selectedCode} no encontrada`);
    }

    let targetX = currentPos.x;
    let targetY = currentPos.y;
    let stoppedByObstacle = false;
    let obstacleDesc: string | undefined;

    const maxX = Number(Math.max(0, usableWidth - currentPos.width).toFixed(3));
    const maxY = Number(Math.max(0, usableLength - currentPos.length).toFixed(3));

    if (direction === 'LEFT') {
      const candidateX = Number(Math.max(0, targetX - stepMeters).toFixed(3));
      if (candidateX === 0) {
        obstacleDesc = 'Pared Lateral Izquierda (0.00 m)';
      }
      targetX = candidateX;
    } else if (direction === 'RIGHT') {
      const candidateX = Number(Math.min(maxX, targetX + stepMeters).toFixed(3));
      if (candidateX === maxX) {
        obstacleDesc = `Pared Lateral Derecha (${maxX.toFixed(2)} m)`;
      }
      targetX = candidateX;
    } else if (direction === 'UP') {
      const candidateY = Number(Math.max(0, targetY - stepMeters).toFixed(3));
      if (candidateY === 0) {
        obstacleDesc = 'Pared Frontal Motor (0.00 m)';
      }
      targetY = candidateY;
    } else if (direction === 'DOWN') {
      const candidateY = Number(Math.min(maxY, targetY + stepMeters).toFixed(3));
      if (candidateY === maxY) {
        obstacleDesc = `Puertas Traseras (${maxY.toFixed(2)} m)`;
      }
      targetY = candidateY;
    }

    const movedPos: StowagePosition = {
      ...currentPos,
      x: targetX,
      y: targetY,
      updatedAt: new Date().toISOString()
    };

    const updatedPositions = allPositions.map(p => (p.positionCode === selectedCode ? movedPos : p));

    return {
      updatedPositions,
      movedPos,
      stoppedByObstacle,
      obstacleDesc
    };
  }

  /**
   * Aplica la regla física de estiba:
   * - Puntas SEPARADAS (pegadas a paredes laterales con canal central, CERO solapamiento).
   * - Espejos JUNTOS (apegados entre sí con gap = 0 longitudinal o en fila mixta).
   * Utiliza todo el espacio útil del contenedor sin que ningún pallet quede superpuesto.
   */
  public arrangePuntasSeparadasEspejosJuntos(
    positions: StowagePosition[],
    usableWidth: number = 2.35,
    usableLength: number = 12.03
  ): StowagePosition[] {
    if (!positions || positions.length === 0) return [];

    const sorted = [...positions].sort((a, b) => (a.row || 0) - (b.row || 0) || a.y - b.y || a.x - b.x);

    const rowMap = new Map<number, StowagePosition[]>();
    sorted.forEach((p, idx) => {
      const row = p.row || Math.floor(idx / 2) + 1;
      if (!rowMap.has(row)) rowMap.set(row, []);
      rowMap.get(row)!.push(p);
    });

    const result: StowagePosition[] = [];
    let curY = 0.06;

    const sortedRowNums = Array.from(rowMap.keys()).sort((a, b) => a - b);

    for (const rNum of sortedRowNums) {
      const rowPositions = rowMap.get(rNum)!.sort((a, b) => a.x - b.x);

      if (rowPositions.length === 1) {
        const p = rowPositions[0];
        const isPunta = p.orientation === 'PUNTA';
        const centeredX = Number(((usableWidth - p.width) / 2).toFixed(3));
        result.push({
          ...p,
          x: isPunta ? centeredX : Math.max(0, centeredX),
          y: Number(curY.toFixed(3)),
          updatedAt: new Date().toISOString()
        });
        curY = Number((curY + p.length).toFixed(3));
      } else if (rowPositions.length === 2) {
        const p1 = rowPositions[0];
        const p2 = rowPositions[1];

        const p1IsPunta = p1.orientation === 'PUNTA';
        const p2IsPunta = p2.orientation === 'PUNTA';

        if (p1IsPunta && p2IsPunta) {
          // AMBOS PUNTA: SEPARADOS (pegados a paredes exteriores con canal central libre)
          result.push({
            ...p1,
            x: 0.00,
            y: Number(curY.toFixed(3)),
            column: 1,
            updatedAt: new Date().toISOString()
          });
          result.push({
            ...p2,
            x: Number(Math.max(0, usableWidth - p2.width).toFixed(3)),
            y: Number(curY.toFixed(3)),
            column: 2,
            updatedAt: new Date().toISOString()
          });
          curY = Number((curY + Math.max(p1.length, p2.length)).toFixed(3));
        } else if (!p1IsPunta && !p2IsPunta) {
          // AMBOS ESPEJO: JUNTOS longitudinalmente borde con borde en Y (gap = 0)
          result.push({
            ...p1,
            x: 0.00,
            y: Number(curY.toFixed(3)),
            column: 1,
            updatedAt: new Date().toISOString()
          });
          const nextY = Number((curY + p1.length).toFixed(3));
          result.push({
            ...p2,
            x: Number(Math.max(0, usableWidth - p2.width).toFixed(3)),
            y: nextY,
            column: 2,
            updatedAt: new Date().toISOString()
          });
          curY = Number((nextY + p2.length).toFixed(3));
        } else {
          // MIXTO: UNO PUNTA Y UNO ESPEJO (1.00m + 1.20m = 2.20m <= 2.35m) -> JUNTOS borde con borde
          const puntaP = p1IsPunta ? p1 : p2;
          const espejoP = p1IsPunta ? p2 : p1;

          result.push({
            ...puntaP,
            x: 0.00,
            y: Number(curY.toFixed(3)),
            column: 1,
            updatedAt: new Date().toISOString()
          });
          result.push({
            ...espejoP,
            x: Number(puntaP.width.toFixed(3)),
            y: Number(curY.toFixed(3)),
            column: 2,
            updatedAt: new Date().toISOString()
          });
          curY = Number((curY + Math.max(puntaP.length, espejoP.length)).toFixed(3));
        }
      } else {
        let curX = 0.00;
        let maxRowLen = 0;
        for (const p of rowPositions) {
          if (curX + p.width > usableWidth + 0.005) {
            curY = Number((curY + maxRowLen).toFixed(3));
            curX = 0.00;
            maxRowLen = 0;
          }
          result.push({
            ...p,
            x: Number(curX.toFixed(3)),
            y: Number(curY.toFixed(3)),
            updatedAt: new Date().toISOString()
          });
          curX = Number((curX + p.width).toFixed(3));
          maxRowLen = Math.max(maxRowLen, p.length);
        }
        curY = Number((curY + maxRowLen).toFixed(3));
      }
    }

    return this.resolveOverlaps(result, usableWidth, usableLength);
  }


  // ==========================================================================
  // DISPATCH STOWAGE PLAN SNAPSHOT (HISTORICAL IMMUTABILITY)
  // ==========================================================================

  /**
   * Instantiates a StowagePlan on a Dispatch by DEEP COPYING the template.
   * Preserves templateId, templateVersion, and templateName so future template edits
   * NEVER mutate existing historical dispatches.
   */
  public createStowagePlanFromTemplate(
    dispatch: Dispatch,
    template: StowageTemplate,
    author: string = 'Operador'
  ): StowagePlan {
    const now = new Date().toISOString();
    const planId = `stowage-${dispatch.id}`;

    // Deep copy positions and bind to dispatch pallets if matching slots exist
    const pallets = dispatch.pallets || [];

    const clonedPositions: StowagePosition[] = (template.positions || []).map(pos => {
      // Find matching pallet by slotNumber or position code
      const slotNum = parseInt(pos.positionCode.replace(/\D/g, ''), 10);
      const matchedPallet = pallets.find(p => p.slotNumber === slotNum || p.stowagePositionCode === pos.positionCode);

      let status = pos.status || 'VACIA';
      if (matchedPallet) {
        if (dispatch.finalValidationCompleted) {
          status = 'VALIDADA';
        } else if (matchedPallet.physicallyScanned) {
          status = 'CARGADA';
        } else {
          status = 'ASIGNADA';
        }
      }

      return {
        ...pos,
        id: `pos-${dispatch.id}-${pos.positionCode}`,
        stowagePlanId: planId,
        stowageTemplateId: template.id,
        palletId: matchedPallet?.id,
        palletFolio: matchedPallet?.folio,
        status,
        createdAt: now,
        updatedAt: now,
        createdBy: author,
        updatedBy: author
      };
    });

    // Build thermographs from template positions
    const thermographs: StowageThermograph[] = (template.thermographPositions || []).map((tp, idx) => {
      let code = 'NO REGISTRADO';
      if (idx === 0 && dispatch.termografo1?.numero) {
        code = dispatch.termografo1.numero;
      } else if (idx === 1 && dispatch.termografo2?.numero) {
        code = dispatch.termografo2.numero;
      }

      return {
        id: `tg-${dispatch.id}-${idx + 1}`,
        type: tp.type,
        code,
        positionCode: tp.positionCode,
        notes: tp.description
      };
    });

    const stowagePlan: StowagePlan = {
      id: planId,
      dispatchId: dispatch.id,
      containerId: dispatch.numeroContenedor,
      containerNumber: dispatch.numeroContenedor,
      name: `Plano Estiba ${dispatch.correlativo} - ${template.name}`,
      templateId: template.id,
      templateVersion: template.version,
      templateName: template.name,
      containerType: template.containerType,
      length: template.containerLength,
      width: template.containerWidth,
      palletTypes: JSON.parse(JSON.stringify(template.palletTypes || [])),
      orientationMode: template.orientationMode,
      status: 'CONFIGURADO',
      positions: clonedPositions,
      thermographs,
      thermographPositions: JSON.parse(JSON.stringify(template.thermographPositions || [])),
      floorBoardConfiguration: template.floorBoardConfiguration ? JSON.parse(JSON.stringify(template.floorBoardConfiguration)) : undefined,
      cartonPisoPresente: template.floorBoardConfiguration?.presente ?? true,
      cartonPisoVerificado: template.floorBoardConfiguration?.verificado ?? true,
      cartonPisoObservacion: template.floorBoardConfiguration?.observacion,
      createdAt: now,
      updatedAt: now,
      createdBy: author,
      updatedBy: author
    };

    auditService.log(
      author,
      'ASIGNAR_PLANO_ESTIBA',
      `Asignada plantilla "${template.name}" v${template.version} (${clonedPositions.length} posiciones) a despacho ${dispatch.correlativo}`,
      'Dispatch',
      dispatch.id
    );

    return stowagePlan;
  }

  // ==========================================================================
  // REAL PALLET FORMAT VALIDATION (CONCILIACIÓN FÍSICA)
  // ==========================================================================

  /**
   * Checks if an assigned real pallet conforms to the expected PalletType of the position.
   */
  public checkPalletFormatDifference(
    position: StowagePosition,
    pallet: {
      palletTypeId?: string;
      palletTypeName?: string;
      palletLength?: number;
      palletWidth?: number;
      posicion?: 'PUNTA' | 'ESPEJO';
    }
  ): PalletFormatCheckResult {
    const expectedType = this.getPalletTypeById(position.palletTypeId || '');
    
    // If no pallet type is specified on real pallet, check if dimensions are available
    const realLength = pallet.palletLength;
    const realWidth = pallet.palletWidth;
    const expectedLength = expectedType?.length || position.length;
    const expectedWidth = expectedType?.width || position.width;

    let typeDiff = false;
    if (pallet.palletTypeId && position.palletTypeId && pallet.palletTypeId !== position.palletTypeId) {
      typeDiff = true;
    }

    let dimDiff = false;
    if (realLength && realWidth && expectedLength && expectedWidth) {
      const dL = Math.abs(realLength - expectedLength);
      const dW = Math.abs(realWidth - expectedWidth);
      if (dL > 0.03 || dW > 0.03) {
        dimDiff = true;
      }
    }

    let orientDiff = false;
    if (pallet.posicion && pallet.posicion !== position.orientation) {
      orientDiff = true;
    }

    const hasDiff = typeDiff || dimDiff || orientDiff;

    return {
      hasDifference: hasDiff,
      typeDifference: typeDiff,
      dimensionDifference: dimDiff,
      orientationDifference: orientDiff,
      message: hasDiff ? 'DIFERENCIA DE FORMATO DE PALLET' : undefined,
      expectedType: expectedType?.name || 'Estándar',
      actualType: pallet.palletTypeName || (typeDiff ? 'No coincide' : expectedType?.name),
      expectedDimensions: `${expectedLength.toFixed(2)} x ${expectedWidth.toFixed(2)} m`,
      actualDimensions: (realLength && realWidth) ? `${realLength.toFixed(2)} x ${realWidth.toFixed(2)} m` : undefined
    };
  }
}

export const stowageConfigService = StowageConfigService.getInstance();
