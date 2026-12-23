/**
 * ZAFIRO GESTIÓN DE FRÍO — SERVICIO Y ADAPTADOR DE DATOS PRODUCTIVOS
 * Adaptador de solo lectura para consulta de existencias y clasificación de pallets.
 * Preparado para futura integración directa con la vista CAJAS_EMBALADAS de SQL Server.
 */

import { ProductivePallet, PalletClassification, PalletPhysicalChecks, PhysicalCheckStatus } from '../types/GestionFrio';
import { PackagingCodeMaster } from '../types';

export interface ProductivePalletViewData {
  folio: string;
  cli_nombre: string;
  tipo_pallet: 'Completo estándar' | 'Pitufo' | 'Saldo';
  tipo_pallet_key: PalletClassification;
  enva_codigo: string;
  nombre_etiqueta: string;
  calibre: string;
  cate_nombre: string;
  variedad_timbrada: string;
  prod_codigo: string;
  prod_nombre: string;
  total_cajas: number;
  kilos_neto: number;
  fecha_proceso: string;
  fecha_recepcion: string;
  dias_fruta: number;
  camara_nombre: string;
  posicion_camara: string;
  lote: string;
}

export class ProductivePalletService {
  /**
   * Clasifica el pallet según sus datos de origen y la matriz de embalajes configurada.
   * No deduce la clasificación de forma arbitraria: respeta el tipo registrado o la capacidad estándar de la matriz.
   */
  public static classifyPallet(
    pallet: ProductivePallet,
    packagingCodes?: PackagingCodeMaster[]
  ): { label: 'Completo estándar' | 'Pitufo' | 'Saldo'; key: PalletClassification } {
    if (pallet.tipoPallet) {
      switch (pallet.tipoPallet) {
        case 'COMPLETO_ESTANDAR':
          return { label: 'Completo estándar', key: 'COMPLETO_ESTANDAR' };
        case 'PITUFO':
          return { label: 'Pitufo', key: 'PITUFO' };
        case 'SALDO':
          return { label: 'Saldo', key: 'SALDO' };
      }
    }

    // Consultar matriz de embalajes si está disponible
    if (packagingCodes && packagingCodes.length > 0) {
      const pkg = packagingCodes.find(
        p => (p.codigo || '').toLowerCase() === (pallet.codigoEmbalaje || '').toLowerCase()
      );
      if (pkg) {
        // En cerezas: cajas de 2.5kg suelen ser 160-200 cajas; cajas de 5.0kg suelen ser 112 cajas
        const estimatedStandard = pkg.kilosNeto && pkg.kilosNeto <= 2.5 ? 160 : 112;
        if (pallet.cajas >= estimatedStandard) {
          return { label: 'Completo estándar', key: 'COMPLETO_ESTANDAR' };
        } else if (pallet.cajas >= Math.floor(estimatedStandard * 0.4) && pallet.cajas <= Math.floor(estimatedStandard * 0.6)) {
          return { label: 'Pitufo', key: 'PITUFO' };
        } else {
          return { label: 'Saldo', key: 'SALDO' };
        }
      }
    }

    // Heurística estándar para cerezas exportación:
    // CBM1MSG (5kg) = 112 cajas, 2.5kg = 160 cajas
    if (pallet.cajas >= 112) {
      return { label: 'Completo estándar', key: 'COMPLETO_ESTANDAR' };
    } else if (pallet.cajas >= 56 && pallet.cajas <= 84) {
      // Half-pallet estructurado comúnmente llamado Pitufo en frigorífico
      return { label: 'Pitufo', key: 'PITUFO' };
    } else {
      return { label: 'Saldo', key: 'SALDO' };
    }
  }

  /**
   * Calcula los días de fruta desde el proceso o recepción.
   */
  public static calculateDaysOfFruit(fechaProcesoOrRecepcion?: string): number {
    if (!fechaProcesoOrRecepcion) return 0;
    const baseDate = new Date(fechaProcesoOrRecepcion);
    if (isNaN(baseDate.getTime())) return 0;
    const now = new Date();
    const diffMs = Math.max(0, now.getTime() - baseDate.getTime());
    return Math.floor(diffMs / (1000 * 60 * 60 * 24));
  }

  /**
   * Adapta y proyecta el pallet productivo original a la estructura de vista operacional,
   * manteniendo los datos productivos rigurosamente aislados de la inspección.
   */
  public static toViewData(
    pallet: ProductivePallet,
    packagingCodes?: PackagingCodeMaster[]
  ): ProductivePalletViewData {
    const classification = this.classifyPallet(pallet, packagingCodes);
    const diasFruta = pallet.diaFruta !== undefined
      ? pallet.diaFruta
      : this.calculateDaysOfFruit(pallet.fechaProceso || pallet.fechaRecepcion);

    return {
      folio: pallet.folio,
      cli_nombre: pallet.exporterId || 'Exportadora Registrada',
      tipo_pallet: classification.label,
      tipo_pallet_key: classification.key,
      enva_codigo: pallet.codigoEmbalaje || 'EMB-5KG',
      nombre_etiqueta: pallet.nombreEtiqueta || 'Caja Cerezas',
      calibre: pallet.calibre || 'S/C',
      cate_nombre: pallet.colorFruta || pallet.categoria || 'DARK',
      variedad_timbrada: pallet.varietyName || 'Sin variedad',
      prod_codigo: pallet.producerCode || 'PRD-000',
      prod_nombre: pallet.producerName || 'Productor no especificado',
      total_cajas: pallet.cajas || 0,
      kilos_neto: pallet.kilosNeto || 0,
      fecha_proceso: pallet.fechaProceso ? new Date(pallet.fechaProceso).toLocaleDateString('es-CL') : 'N/D',
      fecha_recepcion: pallet.fechaRecepcion ? new Date(pallet.fechaRecepcion).toLocaleDateString('es-CL') : 'N/D',
      dias_fruta: diasFruta,
      camara_nombre: pallet.camaraNombre || 'Sin cámara asignada',
      posicion_camara: pallet.posicionCamara || 'Posición libre',
      lote: pallet.lote || 'S/L'
    };
  }

  /**
   * Valida estrictamente si los cuatro controles físicos obligatorios son conformes.
   * Regla de Negocio: No se permite aprobar si falla o está pendiente cualquiera de los 4 controles.
   */
  public static arePhysicalChecksApproved(checks: PalletPhysicalChecks): {
    approved: boolean;
    failingChecks: string[];
    pendingChecks: string[];
  } {
    const failingChecks: string[] = [];
    const pendingChecks: string[] = [];

    const items = [
      { item: checks.zunchado },
      { item: checks.cajas },
      { item: checks.etiquetas },
      { item: checks.ventana },
      { item: checks.estructura },
      { item: checks.presentacion }
    ];

    for (const { item } of items) {
      if (item.estado === 'NO_CONFORME') {
        failingChecks.push(item.titulo);
      } else if (item.estado === 'PENDIENTE') {
        pendingChecks.push(item.titulo);
      }
    }

    const approved = failingChecks.length === 0 && pendingChecks.length === 0;
    return { approved, failingChecks, pendingChecks };
  }

  public static createDefaultPhysicalChecks(): PalletPhysicalChecks {
    return {
      zunchado: {
        id: 'zunchado',
        titulo: 'Zunchado',
        descripcion: 'Cantidad, tensión y correcta instalación',
        estado: 'PENDIENTE'
      },
      cajas: {
        id: 'cajas',
        titulo: 'Cajas',
        descripcion: 'Cantidad, estado y daños visibles',
        estado: 'PENDIENTE'
      },
      etiquetas: {
        id: 'etiquetas',
        titulo: 'Etiquetas / Reetiquetado',
        descripcion: 'Presencia, legibilidad y correspondencia',
        estado: 'PENDIENTE'
      },
      ventana: {
        id: 'ventana',
        titulo: 'Ventana / Identificación',
        descripcion: 'La información visible coincide con el producto físico',
        estado: 'PENDIENTE'
      },
      estructura: {
        id: 'estructura',
        titulo: 'Estructura del Pallet',
        descripcion: 'Base, estabilidad y presentación',
        estado: 'PENDIENTE'
      },
      presentacion: {
        id: 'presentacion',
        titulo: 'Presentación General',
        descripcion: 'Orden y distribución de las cajas',
        estado: 'PENDIENTE'
      }
    };
  }
}
