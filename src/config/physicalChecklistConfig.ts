/**
 * ZAFIRO — CONFIGURACIÓN CENTRAL DE CHECKLISTS DE VALIDACIÓN (FÁS 1)
 * Configurable por ADMIN en el futuro.
 */

export interface ChecklistItemDefinition {
  id: string;
  titulo: string;
  descripcion: string;
  tipo: 'FISICO' | 'DOCUMENTAL';
}

export const PHYSICAL_CHECKLIST_CONFIG: ChecklistItemDefinition[] = [
  {
    id: 'zunchado',
    titulo: 'Sunchado / zunchos en buen estado',
    descripcion: 'Cantidad, tensión y correcta instalación de flejes de seguridad',
    tipo: 'FISICO'
  },
  {
    id: 'cajas',
    titulo: 'Cajas sin roturas, rasgones ni humedad',
    descripcion: 'Estado íntegro de las cajas de cartón, sin abolladuras ni exposición a líquido',
    tipo: 'FISICO'
  },
  {
    id: 'etiquetas',
    titulo: 'Etiquetas legibles y bien adheridas',
    descripcion: 'Presencia, legibilidad, códigos de barra intactos y correspondencia de tarja',
    tipo: 'FISICO'
  },
  {
    id: 'ventana',
    titulo: 'Folio físico coincide con el folio registrado',
    descripcion: 'La información visible en la ventana jumbo coincide exactamente con el sistema',
    tipo: 'FISICO'
  },
  {
    id: 'estructura',
    titulo: 'Pallet estable, bien armado y sin inclinación',
    descripcion: 'Base de madera intacta, estabilidad vertical y correcta disposición de esquineros',
    tipo: 'FISICO'
  },
  {
    id: 'presentacion',
    titulo: 'Cantidad de cajas cuadra con lo declarado en el sistema',
    descripcion: 'Recuento físico exacto de cajas por nivel y total del pallet',
    tipo: 'FISICO'
  }
];

export const DOCUMENTARY_CHECKLIST_CONFIG: ChecklistItemDefinition[] = [
  {
    id: 'doc_datos_pallet',
    titulo: 'Datos del pallet coinciden con el instructivo o documento de la exportadora',
    descripcion: 'Especie, variedad, calibre, color y exportadora coinciden con la orden comercial',
    tipo: 'DOCUMENTAL'
  },
  {
    id: 'doc_embalaje_etiqueta',
    titulo: 'Código de embalaje y etiqueta coinciden con lo solicitado',
    descripcion: 'Verificación contra especificaciones técnicas de la exportadora',
    tipo: 'DOCUMENTAL'
  },
  {
    id: 'doc_cantidad_cajas',
    titulo: 'Cantidad de cajas coincide con el documento',
    descripcion: 'Cuadratura exacta entre físico y documento de respaldo',
    tipo: 'DOCUMENTAL'
  },
  {
    id: 'doc_exportadora',
    titulo: 'Exportadora correcta',
    descripcion: 'Identificación comercial y destino autorizados',
    tipo: 'DOCUMENTAL'
  },
  {
    id: 'doc_documentacion_completa',
    titulo: 'Documentación completa y legible',
    descripcion: 'Tarjas, folios y respaldos operativos verificados',
    tipo: 'DOCUMENTAL'
  }
];
