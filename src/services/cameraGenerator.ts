// ============================================================================
// ZAFIRO — AUTOMATIC CAMERA GENERATOR SERVICE (FASE 1.3)
// ============================================================================

import { FrigoCamera, CameraFloor, CameraElement, CameraBuilderConfig } from '../types/planimetria';

export interface GeneratedCameraResult {
  camera: FrigoCamera;
  floors: CameraFloor[];
  elements: CameraElement[];
}

export class CameraGenerator {
  public static generateCamera(config: CameraBuilderConfig): GeneratedCameraResult {
    const cameraId = `cam-${Date.now()}`;
    const floorId = `floor-${cameraId}-1`;
    const now = new Date().toISOString();

    const camera: FrigoCamera = {
      id: cameraId,
      clientId: config.clientId || 'cli-01',
      plantId: config.plantId || 'plt-curico',
      code: config.code.toUpperCase(),
      name: config.name,
      cameraType: config.cameraType,
      description: config.description,
      lengthMeters: config.lengthMeters,
      widthMeters: config.widthMeters,
      unitOfMeasure: 'METROS',
      floorsCount: config.floorsCount,
      status: 'ACTIVE',
      createdAt: now,
      createdBy: 'Admin Zafiro',
      updatedAt: now,
      updatedBy: 'Admin Zafiro'
    };

    const floors: CameraFloor[] = [
      {
        id: floorId,
        cameraId,
        name: 'Piso 1 - Nivel Principal',
        floorNumber: 1,
        description: 'Nivel principal generado automáticamente',
        active: true
      }
    ];

    if (config.floorsCount > 1) {
      for (let f = 2; f <= config.floorsCount; f++) {
        floors.push({
          id: `floor-${cameraId}-${f}`,
          cameraId,
          name: `Piso ${f} - Nivel Superior`,
          floorNumber: f,
          description: `Nivel superior ${f} generado automáticamente`,
          active: true
        });
      }
    }

    const elements: CameraElement[] = [];
    let startY = 10;

    // Generate positions for each band
    config.bands.forEach((band, bandIndex) => {
      let startX = 10;
      const bandWidth = 8;
      const bandHeight = 12;

      for (let p = 1; p <= band.positionsCount; p++) {
        for (let n = 1; n <= band.levelsCount; n++) {
          const paddedBand = band.code.padStart(3, '0');
          const paddedPos = p.toString().padStart(2, '0');
          const paddedLevel = n.toString().padStart(2, '0');
          const code = `${config.code.toUpperCase()}-${paddedBand}-P${paddedPos}-N${paddedLevel}`;

          elements.push({
            id: `el-${cameraId}-${band.code}-p${p}-n${n}-${Date.now()}`,
            cameraId,
            floorId,
            type: 'POSITION',
            code,
            name: `Banda ${band.code} Pos ${p} Niv ${n}`,
            bandCode: band.code,
            positionNumber: p,
            levelNumber: n,
            x: startX,
            y: startY + (n - 1) * 3, // Slight vertical offset per level
            width: bandWidth,
            height: bandHeight,
            rotation: band.orientation === 'VERTICAL' ? 90 : 0,
            maxCapacity: band.capacityPerPosition,
            status: 'LIBRE',
            assignedPalletIds: [],
            createdAt: now,
            updatedAt: now
          });

          startX += bandWidth + 2;
          if (startX > 85) {
            startX = 10;
            startY += bandHeight + 6;
          }
        }
      }
      startY += bandHeight + 10;
    });

    // Generate Physical Elements (Doors, Aisles, Fans, Obstacles)
    config.physicalElements.forEach((phys, idx) => {
      let typeMapped: any = 'OBSTACLE';
      if (phys.type === 'DOOR') typeMapped = 'DOOR';
      if (phys.type === 'AISLE') typeMapped = 'AISLE';
      if (phys.type === 'FAN') typeMapped = 'FAN';
      if (phys.type === 'OBSTACLE') typeMapped = 'OBSTACLE';

      elements.push({
        id: `phys-${cameraId}-${idx}-${Date.now()}`,
        cameraId,
        floorId,
        type: typeMapped,
        name: phys.name,
        x: phys.x,
        y: phys.y,
        width: phys.width,
        height: phys.height,
        rotation: 0,
        maxCapacity: 0,
        status: 'LIBRE',
        assignedPalletIds: [],
        createdAt: now,
        updatedAt: now
      });
    });

    return { camera, floors, elements };
  }
}
