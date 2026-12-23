/**
 * ZAFIRO 2.0 — SERVICIO DE PATIO Y RECEPCIÓN DE CONTENEDORES
 */

export interface PatioReceptionRecord {
  id: string;
  plantId: string;
  containerNumber: string;
  transportCompany: string;
  driverName: string;
  driverRut: string;
  truckPlate: string;
  trailerPlate: string;
  sealNumber: string;
  tareWeight: number;
  grossWeight: number;
  netWeight?: number;
  setPointTemp: number;
  inspectionState: 'CONFORME' | 'OBSERVADO' | 'RECHAZADO';
  cleanliness: 'LIMPIO' | 'SUCIO' | 'RESTOS_MATERIAL';
  odors: 'SIN_OLOR' | 'OLOR_EXTRAÑO' | 'QUÍMICO';
  damages: string;
  photos: string[];
  observations: string;
  registeredAt: string;
  registeredBy: string;
  userId: string;
  status: 'EN_RECEPCION' | 'EN_ANDEN' | 'CARGANDO' | 'CERRADO';
}

const PATIO_STORAGE_KEY = 'zafiro_patio_receptions_v1';

export const patioReceptionService = {
  getReceptions(plantId?: string): PatioReceptionRecord[] {
    try {
      const raw = localStorage.getItem(PATIO_STORAGE_KEY);
      if (!raw) return [];
      const list: PatioReceptionRecord[] = JSON.parse(raw);
      if (!plantId || plantId === 'ALL' || plantId === 'plt-all') return list;
      return list.filter((r: PatioReceptionRecord) => r.plantId === plantId);
    } catch {
      return [];
    }
  },

  getReceptionById(id: string): PatioReceptionRecord | undefined {
    const list = this.getReceptions('ALL');
    return list.find((r: PatioReceptionRecord) => r.id === id);
  },

  checkDuplicateContainer(containerNumber: string, plantId: string, excludeId?: string): { isDuplicate: boolean; existing?: PatioReceptionRecord } {
    const cleanNum = containerNumber.trim().toUpperCase();
    if (!cleanNum) return { isDuplicate: false };
    const list = this.getReceptions('ALL');
    const existing = list.find((r: PatioReceptionRecord) => 
      r.plantId === plantId && 
      r.containerNumber.trim().toUpperCase() === cleanNum && 
      r.id !== excludeId &&
      r.status !== 'CERRADO'
    );
    return {
      isDuplicate: Boolean(existing),
      existing
    };
  },

  saveReception(record: PatioReceptionRecord): { success: boolean; message: string; record?: PatioReceptionRecord } {
    const cleanContainer = record.containerNumber.trim().toUpperCase();
    if (!cleanContainer) {
      return { success: false, message: 'El número de contenedor es obligatorio.' };
    }

    const dupCheck = this.checkDuplicateContainer(cleanContainer, record.plantId, record.id);
    if (dupCheck.isDuplicate) {
      return {
        success: false,
        message: `Ya existe una recepción activa para el contenedor ${cleanContainer} en esta planta, registrada por ${dupCheck.existing?.registeredBy || 'otro usuario'}.`,
        record: dupCheck.existing
      };
    }

    const list = this.getReceptions('ALL');
    const index = list.findIndex((r: PatioReceptionRecord) => r.id === record.id);

    const updatedRecord: PatioReceptionRecord = {
      ...record,
      containerNumber: cleanContainer,
      netWeight: (record.grossWeight && record.tareWeight) ? Number((record.grossWeight - record.tareWeight).toFixed(2)) : undefined
    };

    if (index >= 0) {
      list[index] = updatedRecord;
    } else {
      list.unshift(updatedRecord);
    }

    try {
      localStorage.setItem(PATIO_STORAGE_KEY, JSON.stringify(list));
      return { success: true, message: 'Recepción de contenedor guardada exitosamente en Patio.', record: updatedRecord };
    } catch {
      return { success: false, message: 'Error al persistir la recepción en almacenamiento local.' };
    }
  }
};
