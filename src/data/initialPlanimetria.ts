// ============================================================================
// ZAFIRO — INITIAL PLANIMETRY & COLD ROOMS DATA
// ============================================================================

import { FrigoCamera, CameraFloor, CameraSector, CameraElement } from '../types/planimetria';

export const INITIAL_CAMERAS: FrigoCamera[] = [
  {
    id: 'cam-01',
    clientId: 'cli-01',
    plantId: 'plt-curico',
    code: 'CAM-01',
    name: 'Cámara Frigorífica 1 (Fruta Fresca)',
    cameraType: 'FRIGORIFICA_POSITIVA',
    description: 'Cámara principal de almacenamiento de fruta fresca y cerezas con temperatura controlada a 0.5°C.',
    lengthMeters: 30,
    widthMeters: 15,
    unitOfMeasure: 'METROS',
    floorsCount: 2,
    status: 'ACTIVE',
    createdAt: '2026-10-01T08:00:00Z',
    createdBy: 'Admin Zafiro',
    updatedAt: '2026-11-01T08:00:00Z',
    updatedBy: 'Admin Zafiro'
  },
  {
    id: 'cam-02',
    clientId: 'cli-01',
    plantId: 'plt-curico',
    code: 'CAM-02',
    name: 'Cámara Frigorífica 2 (Arándanos & Carozos)',
    cameraType: 'FRIGORIFICA_POSITIVA',
    description: 'Cámara secundaria para arándanos y carozos con circulación forzada.',
    lengthMeters: 25,
    widthMeters: 12,
    unitOfMeasure: 'METROS',
    floorsCount: 1,
    status: 'ACTIVE',
    createdAt: '2026-10-05T10:00:00Z',
    createdBy: 'Admin Zafiro',
    updatedAt: '2026-11-02T09:00:00Z',
    updatedBy: 'Admin Zafiro'
  }
];

export const INITIAL_FLOORS: CameraFloor[] = [
  {
    id: 'floor-01-1',
    cameraId: 'cam-01',
    name: 'Piso 1 - Nivel Suelo',
    floorNumber: 1,
    description: 'Nivel principal con acceso a carretillas y transpaletas',
    active: true
  },
  {
    id: 'floor-01-2',
    cameraId: 'cam-01',
    name: 'Piso 2 - Mezzanine / Rack Superior',
    floorNumber: 2,
    description: 'Nivel superior en altura para estantería pesada',
    active: true
  },
  {
    id: 'floor-02-1',
    cameraId: 'cam-02',
    name: 'Piso 1 - Nivel General',
    floorNumber: 1,
    description: 'Distribución única de piso general',
    active: true
  }
];

export const INITIAL_SECTORS: CameraSector[] = [
  {
    id: 'sec-01-a',
    cameraId: 'cam-01',
    floorId: 'floor-01-1',
    name: 'Sector A - Cerezas Premium',
    color: '#218653'
  },
  {
    id: 'sec-01-b',
    cameraId: 'cam-01',
    floorId: 'floor-01-1',
    name: 'Sector B - Exportación General',
    color: '#1765D1'
  }
];

export const INITIAL_ELEMENTS: CameraElement[] = [
  // Aisle & Obstacles
  {
    id: 'el-aisle-1',
    cameraId: 'cam-01',
    floorId: 'floor-01-1',
    type: 'AISLE',
    name: 'Pasillo Central 1',
    x: 5,
    y: 40,
    width: 90,
    height: 15,
    rotation: 0,
    maxCapacity: 0,
    status: 'LIBRE',
    assignedPalletIds: [],
    createdAt: '2026-10-01T08:00:00Z',
    updatedAt: '2026-10-01T08:00:00Z'
  },
  // Positions with capacities 1, 2, 3, 4
  {
    id: 'pos-a01',
    cameraId: 'cam-01',
    floorId: 'floor-01-1',
    sectorId: 'sec-01-a',
    type: 'POSITION',
    code: 'RACK-A-01-N2',
    name: 'Posición A1',
    x: 10,
    y: 10,
    width: 12,
    height: 18,
    rotation: 0,
    maxCapacity: 2, // Capacity 2 pallets
    status: 'PARCIAL', // Partially occupied by folio 004523
    assignedPalletIds: ['prod-plt-001'], // matches 004523
    createdAt: '2026-10-01T08:00:00Z',
    updatedAt: '2026-11-03T11:00:00Z'
  },
  {
    id: 'pos-a02',
    cameraId: 'cam-01',
    floorId: 'floor-01-1',
    sectorId: 'sec-01-a',
    type: 'POSITION',
    code: 'RACK-A-02-N1',
    name: 'Posición A2',
    x: 25,
    y: 10,
    width: 12,
    height: 18,
    rotation: 0,
    maxCapacity: 1, // Capacity 1 pallet
    status: 'COMPLETA', // Fully occupied by folio 60047
    assignedPalletIds: ['prod-plt-002'], // matches 60047
    createdAt: '2026-10-01T08:00:00Z',
    updatedAt: '2026-11-03T11:30:00Z'
  },
  {
    id: 'pos-a03',
    cameraId: 'cam-01',
    floorId: 'floor-01-1',
    sectorId: 'sec-01-b',
    type: 'POSITION',
    code: 'RACK-B-03-N1',
    name: 'Posición A3',
    x: 40,
    y: 10,
    width: 12,
    height: 18,
    rotation: 0,
    maxCapacity: 3, // Capacity 3 pallets
    status: 'LIBRE',
    assignedPalletIds: [],
    createdAt: '2026-10-01T08:00:00Z',
    updatedAt: '2026-10-01T08:00:00Z'
  },
  {
    id: 'pos-a04',
    cameraId: 'cam-01',
    floorId: 'floor-01-1',
    sectorId: 'sec-01-b',
    type: 'POSITION',
    code: 'RACK-B-04-N4',
    name: 'Posición A4 (Alta Capacidad)',
    x: 55,
    y: 10,
    width: 12,
    height: 18,
    rotation: 0,
    maxCapacity: 4, // Capacity 4 pallets
    status: 'BLOQUEADA',
    observation: 'Mantenimiento preventivo de estructura metálica',
    assignedPalletIds: [],
    createdAt: '2026-10-01T08:00:00Z',
    updatedAt: '2026-11-03T12:00:00Z'
  }
];
