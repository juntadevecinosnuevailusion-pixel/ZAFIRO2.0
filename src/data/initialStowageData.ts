import { PalletType } from '../types/PalletType';
import { ContainerType, ContainerRestrictedZone } from '../types/ContainerType';
import { StowageTemplate } from '../types/StowageTemplate';
import { StowagePosition } from '../types';

// ============================================================================
// INITIAL CONTAINER TYPES (NORMAS ISO REEFER & INTERIOR ÚTIL)
// ============================================================================
export const INITIAL_CONTAINER_TYPES: ContainerType[] = [
  {
    id: 'ct-40-hc-rf',
    name: "Contenedor 40' High Cube Reefer",
    code: '40-HC-RF',
    containerCategory: 'HIGH_CUBE_REEFER',
    length: 12.19,
    width: 2.44,
    height: 2.89,
    usableLength: 12.03,
    usableWidth: 2.35,
    usableHeight: 2.50,
    doorWidth: 2.29,
    doorHeight: 2.56,
    stowageTolerance: 0.0,
    active: true,
    description: 'Contenedor refrigerado marítimo 40 pies High Cube estándar para fruta de exportación (12.03 x 2.35 m interior útil)',
    createdAt: '2026-01-01T08:00:00.000Z',
    updatedAt: '2026-01-01T08:00:00.000Z',
    createdBy: 'Sistema ZAFIRO',
    updatedBy: 'Sistema ZAFIRO'
  },
  {
    id: 'ct-40-std-rf',
    name: "Contenedor 40' Standard Reefer",
    code: '40-STD-RF',
    containerCategory: 'REEFER',
    length: 12.19,
    width: 2.44,
    height: 2.59,
    usableLength: 11.58,
    usableWidth: 2.29,
    usableHeight: 2.25,
    doorWidth: 2.29,
    doorHeight: 2.26,
    stowageTolerance: 0.0,
    active: true,
    description: 'Contenedor refrigerado estándar 40 pies (11.58 x 2.29 m interior útil)',
    createdAt: '2026-01-01T08:00:00.000Z',
    updatedAt: '2026-01-01T08:00:00.000Z',
    createdBy: 'Sistema ZAFIRO',
    updatedBy: 'Sistema ZAFIRO'
  },
  {
    id: 'ct-20-std-rf',
    name: "Contenedor 20' Standard Reefer",
    code: '20-STD-RF',
    containerCategory: 'REEFER',
    length: 6.06,
    width: 2.44,
    height: 2.59,
    usableLength: 5.45,
    usableWidth: 2.29,
    usableHeight: 2.25,
    doorWidth: 2.29,
    doorHeight: 2.26,
    stowageTolerance: 0.0,
    active: true,
    description: 'Contenedor refrigerado 20 pies para envíos parciales (5.45 x 2.29 m interior útil)',
    createdAt: '2026-01-01T08:00:00.000Z',
    updatedAt: '2026-01-01T08:00:00.000Z',
    createdBy: 'Sistema ZAFIRO',
    updatedBy: 'Sistema ZAFIRO'
  }
];

export const INITIAL_CONTAINER_RESTRICTED_ZONES: ContainerRestrictedZone[] = [
  {
    id: 'crz-40hc-motor-buffer',
    containerTypeId: 'ct-40-hc-rf',
    name: 'Deflector de Ventilación Frontal Motor',
    x: 0.0,
    y: 0.0,
    width: 2.35,
    length: 0.05,
    reason: 'Espacio técnico de pared frontal reservado para flujo de retorno de aire frío',
    active: true,
    createdAt: '2026-01-01T08:00:00.000Z',
    updatedAt: '2026-01-01T08:00:00.000Z'
  }
];

// ============================================================================
// INITIAL PALLET TYPES (DIMENSIONS IN METERS)
// ============================================================================
export const INITIAL_PALLET_TYPES: PalletType[] = [
  {
    id: 'pt-std-120-100',
    name: 'Pallet Estándar (1.20 x 1.00 m)',
    code: 'STD-120-100',
    length: 1.20,
    width: 1.00,
    description: 'Pallet marítimo estándar universal para fruta fresca (1200 x 1000 mm)',
    active: true,
    createdAt: '2026-01-01T08:00:00.000Z',
    updatedAt: '2026-01-01T08:00:00.000Z',
    createdBy: 'Sistema ZAFIRO',
    updatedBy: 'Sistema ZAFIRO'
  },
  {
    id: 'pt-peq-100-080',
    name: 'Pallet Pequeño / Euro (1.00 x 0.80 m)',
    code: 'PEQ-100-080',
    length: 1.00,
    width: 0.80,
    description: 'Pallet angosto o euro-pallet para estiba de ajuste o remate (1000 x 800 mm)',
    active: true,
    createdAt: '2026-01-01T08:00:00.000Z',
    updatedAt: '2026-01-01T08:00:00.000Z',
    createdBy: 'Sistema ZAFIRO',
    updatedBy: 'Sistema ZAFIRO'
  },
  {
    id: 'pt-ind-117-102',
    name: 'Pallet Industrial Reefer (1.17 x 1.02 m)',
    code: 'IND-117-102',
    length: 1.17,
    width: 1.02,
    description: 'Pallet optimizado para 21 unidades en contenedor 40 HC (1170 x 1020 mm)',
    active: true,
    createdAt: '2026-01-01T08:00:00.000Z',
    updatedAt: '2026-01-01T08:00:00.000Z',
    createdBy: 'Sistema ZAFIRO',
    updatedBy: 'Sistema ZAFIRO'
  },
  {
    id: 'pt-rem-100-090',
    name: 'Pallet Remate / Ajuste (1.00 x 0.90 m)',
    code: 'REM-100-090',
    length: 1.00,
    width: 0.90,
    description: 'Pallet de ajuste o remate en puerta (1.00 x 0.90 m / 0.90 x 1.00 m)',
    active: true,
    createdAt: '2026-01-01T08:00:00.000Z',
    updatedAt: '2026-01-01T08:00:00.000Z',
    createdBy: 'Sistema ZAFIRO',
    updatedBy: 'Sistema ZAFIRO'
  }
];

// Helper to generate physical coordinates for a template with exact wall alignment and GAP = 0
function generateTemplatePositions(
  templateId: string,
  totalSlots: number,
  palletTypeId: string,
  length: number,
  width: number,
  extraConfig?: {
    lastSlotPalletTypeId?: string;
    lastSlotLength?: number;
    lastSlotWidth?: number;
    orientationOverrides?: Record<number, 'PUNTA' | 'ESPEJO'>;
  }
): StowagePosition[] {
  const positions: StowagePosition[] = [];
  const now = '2026-01-01T08:00:00.000Z';
  const containerWidth = 2.35;
  const containerLength = 12.03;

  // Track progress along length (Y axis) by row pairs
  let currentY = 0.02; // Initial clearance from reefer front motor wall

  for (let i = 0; i < totalSlots; i += 2) {
    const slot1 = i + 1;
    const slot2 = i + 2 <= totalSlots ? i + 2 : null;
    const rowNum = Math.floor(i / 2) + 1;

    // Pallet 1 config
    let p1TypeId = palletTypeId;
    let p1BaseLen = length;
    let p1BaseWid = width;
    let p1Orient: 'PUNTA' | 'ESPEJO' = 'PUNTA';
    if (extraConfig?.orientationOverrides && extraConfig.orientationOverrides[slot1]) {
      p1Orient = extraConfig.orientationOverrides[slot1];
    }
    if (slot1 === totalSlots && extraConfig?.lastSlotPalletTypeId) {
      p1TypeId = extraConfig.lastSlotPalletTypeId;
      p1BaseLen = extraConfig.lastSlotLength ?? length;
      p1BaseWid = extraConfig.lastSlotWidth ?? width;
      p1Orient = extraConfig.orientationOverrides?.[slot1] ?? 'ESPEJO';
    }

    const p1W = p1Orient === 'PUNTA' ? p1BaseWid : p1BaseLen;
    const p1L = p1Orient === 'PUNTA' ? p1BaseLen : p1BaseWid;

    // Pallet 2 config (if exists)
    let p2W = 0;
    let p2L = 0;
    let p2TypeId = palletTypeId;
    let p2BaseLen = length;
    let p2BaseWid = width;
    let p2Orient: 'PUNTA' | 'ESPEJO' = 'PUNTA';

    if (slot2 !== null) {
      if (extraConfig?.orientationOverrides && extraConfig.orientationOverrides[slot2]) {
        p2Orient = extraConfig.orientationOverrides[slot2];
      }
      if (slot2 === totalSlots && extraConfig?.lastSlotPalletTypeId) {
        p2TypeId = extraConfig.lastSlotPalletTypeId;
        p2BaseLen = extraConfig.lastSlotLength ?? length;
        p2BaseWid = extraConfig.lastSlotWidth ?? width;
        p2Orient = extraConfig.orientationOverrides?.[slot2] ?? 'ESPEJO';
      }
      p2W = p2Orient === 'PUNTA' ? p2BaseWid : p2BaseLen;
      p2L = p2Orient === 'PUNTA' ? p2BaseLen : p2BaseWid;
    }

    // Positions placement:
    if (slot2 === null) {
      // Single odd pallet (e.g. 21st pallet in remate door):
      // Centered along container width, touching previous row (gap = 0)
      const code1 = `P${slot1 < 10 ? '0' : ''}${slot1}`;
      const centeredX = Number(((containerWidth - p1W) / 2).toFixed(3));
      positions.push({
        id: `tmpl-pos-${templateId}-${code1}`,
        stowageTemplateId: templateId,
        positionCode: code1,
        palletTypeId: p1TypeId,
        row: rowNum,
        column: 3,
        x: Math.max(0, centeredX),
        y: Number(currentY.toFixed(3)),
        width: Number(p1W.toFixed(3)),
        length: Number(p1L.toFixed(3)),
        orientation: p1Orient,
        status: 'VACIA',
        createdAt: now,
        updatedAt: now
      });
      currentY = Number((currentY + p1L).toFixed(3));
    } else {
      // Pair of pallets:
      // Pallet 1 flush against left wall (x = 0.00m)
      // Pallet 2 flush against right wall (x = containerWidth - p2W)
      const code1 = `P${slot1 < 10 ? '0' : ''}${slot1}`;
      const code2 = `P${slot2 < 10 ? '0' : ''}${slot2}`;

      const p1X = 0.00;
      let p2X = Number(Math.max(0, containerWidth - p2W).toFixed(3));

      // Check if pair fits side by side without overlapping
      if (p1W + p2W <= containerWidth + 0.005) {
        // Fits comfortably side by side:
        // Left pallet at x = 0.00, right pallet at x = 2.35 - p2W
        positions.push({
          id: `tmpl-pos-${templateId}-${code1}`,
          stowageTemplateId: templateId,
          positionCode: code1,
          palletTypeId: p1TypeId,
          row: rowNum,
          column: 1,
          x: p1X,
          y: Number(currentY.toFixed(3)),
          width: Number(p1W.toFixed(3)),
          length: Number(p1L.toFixed(3)),
          orientation: p1Orient,
          status: 'VACIA',
          createdAt: now,
          updatedAt: now
        });

        positions.push({
          id: `tmpl-pos-${templateId}-${code2}`,
          stowageTemplateId: templateId,
          positionCode: code2,
          palletTypeId: p2TypeId,
          row: rowNum,
          column: 2,
          x: p2X,
          y: Number(currentY.toFixed(3)),
          width: Number(p2W.toFixed(3)),
          length: Number(p2L.toFixed(3)),
          orientation: p2Orient,
          status: 'VACIA',
          createdAt: now,
          updatedAt: now
        });

        currentY = Number((currentY + Math.max(p1L, p2L)).toFixed(3));
      } else {
        // Both pallets combined width exceeds container (e.g. two 1.20m mirrors = 2.40m > 2.35m)
        // Stagger sequentially along length (Y) so they NEVER overlap
        positions.push({
          id: `tmpl-pos-${templateId}-${code1}`,
          stowageTemplateId: templateId,
          positionCode: code1,
          palletTypeId: p1TypeId,
          row: rowNum,
          column: 1,
          x: 0.00,
          y: Number(currentY.toFixed(3)),
          width: Number(p1W.toFixed(3)),
          length: Number(p1L.toFixed(3)),
          orientation: p1Orient,
          status: 'VACIA',
          createdAt: now,
          updatedAt: now
        });

        const nextY = Number((currentY + p1L).toFixed(3));
        positions.push({
          id: `tmpl-pos-${templateId}-${code2}`,
          stowageTemplateId: templateId,
          positionCode: code2,
          palletTypeId: p2TypeId,
          row: rowNum + 1,
          column: 2,
          x: p2X,
          y: nextY,
          width: Number(p2W.toFixed(3)),
          length: Number(p2L.toFixed(3)),
          orientation: p2Orient,
          status: 'VACIA',
          createdAt: now,
          updatedAt: now
        });

        currentY = Number((nextY + p2L).toFixed(3));
      }
    }
  }

  return positions;
}


// ============================================================================
// INITIAL STOWAGE TEMPLATES (CONFIGURACIONES REALES INICIALES)
// ============================================================================
export const INITIAL_STOWAGE_TEMPLATES: StowageTemplate[] = [
  {
    id: 'tmpl-20-std',
    name: '20 Pallets Estándar (1.20 x 1.00 m)',
    code: 'EST-20-STD',
    version: 1,
    description: 'Estiba tradicional de 20 pallets en 10 filas pareadas orientadas de punta (1.20 x 1.00 m)',
    containerType: "40' High Cube Reefer",
    containerLength: 12.03,
    containerWidth: 2.35,
    palletTypes: [
      {
        id: 'tpt-20-std-1',
        stowageTemplateId: 'tmpl-20-std',
        palletTypeId: 'pt-std-120-100',
        quantity: 20,
        defaultOrientation: 'PUNTA',
        sequence: 1
      }
    ],
    positions: generateTemplatePositions('tmpl-20-std', 20, 'pt-std-120-100', 1.20, 1.00),
    thermographPositions: [
      { id: 'tg-pos-1', positionCode: 'P01', type: 'SENSITECH', description: 'Termógrafo de Punta / Pared Frente Motor' },
      { id: 'tg-pos-2', positionCode: 'P20', type: 'CONVENCIONAL', description: 'Termógrafo de Puerta / Espejo Trasero' }
    ],
    floorBoardConfiguration: {
      presente: true,
      verificado: true,
      tipoCarton: 'Cartón Kraft Corrugado 3mm de Piso Completo',
      observacion: 'Instalado cubriendo piso T-bar desde pared motor a puerta'
    },
    orientationMode: 'SOLO_PUNTA',
    status: 'ACTIVA',
    createdAt: '2026-01-01T08:00:00.000Z',
    updatedAt: '2026-01-01T08:00:00.000Z',
    createdBy: 'Administración Central',
    updatedBy: 'Administración Central'
  },
  {
    id: 'tmpl-20-1-mixta',
    name: '20 + 1 Pallets Mixta (20 × 1.20x1.00 + 1 × 1.00x0.80)',
    code: 'EST-20-1-MIX',
    version: 1,
    description: 'Estiba optimizada de 21 bultos con 20 pallets estándar más 1 pallet euro en remate transversal',
    containerType: "40' High Cube Reefer",
    containerLength: 12.03,
    containerWidth: 2.35,
    palletTypes: [
      {
        id: 'tpt-20-1-mix-1',
        stowageTemplateId: 'tmpl-20-1-mixta',
        palletTypeId: 'pt-std-120-100',
        quantity: 20,
        defaultOrientation: 'PUNTA',
        sequence: 1
      },
      {
        id: 'tpt-20-1-mix-2',
        stowageTemplateId: 'tmpl-20-1-mixta',
        palletTypeId: 'pt-peq-100-080',
        quantity: 1,
        defaultOrientation: 'ESPEJO',
        sequence: 2
      }
    ],
    positions: generateTemplatePositions('tmpl-20-1-mixta', 21, 'pt-std-120-100', 1.20, 1.00, {
      lastSlotPalletTypeId: 'pt-peq-100-080',
      lastSlotLength: 1.00,
      lastSlotWidth: 0.80,
      orientationOverrides: { 21: 'ESPEJO' }
    }),
    thermographPositions: [
      { id: 'tg-pos-3', positionCode: 'P01', type: 'SENSITECH', description: 'Termógrafo Digital Sensitech Frente Motor' },
      { id: 'tg-pos-4', positionCode: 'P21', type: 'CONVENCIONAL', description: 'Termógrafo de Registro en Remate Puerta' }
    ],
    floorBoardConfiguration: {
      presente: true,
      verificado: true,
      tipoCarton: 'Cartón Kraft Corrugado 3mm',
      observacion: 'Cartón continuo para sellado aerodinámico T-bar'
    },
    orientationMode: 'MIXTO',
    status: 'ACTIVA',
    createdAt: '2026-01-01T08:00:00.000Z',
    updatedAt: '2026-01-01T08:00:00.000Z',
    createdBy: 'Administración Central',
    updatedBy: 'Administración Central'
  },
  {
    id: 'tmpl-21-ind',
    name: '21 Pallets Industrial (1.17 x 1.02 m)',
    code: 'EST-21-IND',
    version: 1,
    description: 'Estiba completa de 21 pallets industriales con formato ajustado de 1.17 x 1.02 m',
    containerType: "40' High Cube Reefer",
    containerLength: 12.03,
    containerWidth: 2.35,
    palletTypes: [
      {
        id: 'tpt-21-ind-1',
        stowageTemplateId: 'tmpl-21-ind',
        palletTypeId: 'pt-ind-117-102',
        quantity: 21,
        defaultOrientation: 'PUNTA',
        sequence: 1
      }
    ],
    positions: generateTemplatePositions('tmpl-21-ind', 21, 'pt-ind-117-102', 1.17, 1.02),
    thermographPositions: [
      { id: 'tg-pos-5', positionCode: 'P01', type: 'SENSITECH', description: 'Sensitech Motor' },
      { id: 'tg-pos-6', positionCode: 'P21', type: 'CONVENCIONAL', description: 'Convencional Puerta' }
    ],
    floorBoardConfiguration: {
      presente: true,
      verificado: true,
      tipoCarton: 'Cartón Piso Fitosanitario SAG'
    },
    orientationMode: 'SOLO_PUNTA',
    status: 'ACTIVA',
    createdAt: '2026-01-01T08:00:00.000Z',
    updatedAt: '2026-01-01T08:00:00.000Z',
    createdBy: 'Administración Central',
    updatedBy: 'Administración Central'
  },
  {
    id: 'tmpl-20-1-remate-09',
    name: '20 Pallets (1.00x1.20 m) + 1 Pallet Remate (0.90x1.00 m)',
    code: 'EST-20-1-R09',
    version: 1,
    description: 'Estiba mixta de 21 bultos: 20 pallets estándar de 1.00x1.20 m más 1 pallet de remate de 0.90x1.00 m en puerta',
    containerType: "40' High Cube Reefer",
    containerLength: 12.03,
    containerWidth: 2.35,
    palletTypes: [
      {
        id: 'tpt-20-1-r09-1',
        stowageTemplateId: 'tmpl-20-1-remate-09',
        palletTypeId: 'pt-std-120-100',
        quantity: 20,
        defaultOrientation: 'PUNTA',
        sequence: 1
      },
      {
        id: 'tpt-20-1-r09-2',
        stowageTemplateId: 'tmpl-20-1-remate-09',
        palletTypeId: 'pt-rem-100-090',
        quantity: 1,
        defaultOrientation: 'PUNTA',
        sequence: 2
      }
    ],
    positions: generateTemplatePositions('tmpl-20-1-remate-09', 21, 'pt-std-120-100', 1.20, 1.00, {
      lastSlotPalletTypeId: 'pt-rem-100-090',
      lastSlotLength: 1.00,
      lastSlotWidth: 0.90,
      orientationOverrides: { 21: 'PUNTA' }
    }),
    thermographPositions: [
      { id: 'tg-pos-7', positionCode: 'P01', type: 'SENSITECH', description: 'Sensitech Motor Frente' },
      { id: 'tg-pos-8', positionCode: 'P21', type: 'CONVENCIONAL', description: 'Convencional Remate Puerta' }
    ],
    floorBoardConfiguration: {
      presente: true,
      verificado: true,
      tipoCarton: 'Cartón Kraft Corrugado 3mm'
    },
    orientationMode: 'MIXTO',
    status: 'ACTIVA',
    createdAt: '2026-01-01T08:00:00.000Z',
    updatedAt: '2026-01-01T08:00:00.000Z',
    createdBy: 'Administración Central',
    updatedBy: 'Administración Central'
  }
];
