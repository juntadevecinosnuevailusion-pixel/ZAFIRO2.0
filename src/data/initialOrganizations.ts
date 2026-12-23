// ============================================================================
// ZAFIRO LOGISTIC & CARGO - MULTI-CLIENT / EXPORTER / PLANT SEED DATA (FASE 3)
// “Logística y trazabilidad de fruta fresca”
// ============================================================================

import {
  Client,
  Exporter,
  Plant,
  ServiceConfiguration,
  OcrFieldAlias
} from '../types';

export const INITIAL_CLIENTS: Client[] = [
  {
    id: 'cli-01',
    name: 'FRUTAS DEL VALLE S.A.',
    businessName: 'Frutas del Valle SpA',
    rut: '76.421.890-3',
    email: 'contacto@frutasdelvalle.cl',
    phone: '+56 9 8812 3456',
    address: 'Av. Vitacura 5250, Of. 801, Las Condes, Santiago',
    status: 'ACTIVE',
    createdAt: '2025-08-01T08:00:00Z',
    updatedAt: '2026-01-10T10:00:00Z',
    // Compat aliases
    razonSocial: 'Frutas del Valle SpA',
    nombreFantasia: 'Frutas del Valle',
    contactoPrincipal: 'Ignacio Larraín',
    activo: true
  },
  {
    id: 'cli-02',
    name: 'AGROEXPORTADORA DEL MAULE LTDA.',
    businessName: 'Agroexportadora del Maule Limitada',
    rut: '76.991.332-1',
    email: 'info@agromaule.cl',
    phone: '+56 9 4321 0987',
    address: 'Av. Aníbal León Bustos 910, Linares, Región del Maule',
    status: 'ACTIVE',
    createdAt: '2025-09-15T09:00:00Z',
    updatedAt: '2026-02-01T11:00:00Z',
    razonSocial: 'Agroexportadora del Maule Limitada',
    nombreFantasia: 'AgroMaule',
    contactoPrincipal: 'Eduardo Concha',
    activo: true
  }
];

export const INITIAL_EXPORTERS: Exporter[] = [
  {
    id: 'exp-01',
    clientId: 'cli-01',
    name: 'EXPORTADORA SAN FRANCISCO S.A.',
    businessName: 'Exportadora San Francisco S.A.',
    rut: '76.840.123-K',
    email: 'comex@exportadorasanfrancisco.cl',
    phone: '+56 9 9123 4567',
    address: 'Camino a Romeral Km 4.5, Curicó, Región del Maule',
    logo: 'https://images.unsplash.com/photo-1596524430615-b46475ddff6e?w=200&auto=format&fit=crop&q=80',
    status: 'ACTIVE',
    createdAt: '2025-08-05T08:30:00Z',
    updatedAt: '2026-01-15T12:00:00Z',
    codigoOperativo: 'EXP-771',
    activo: true
  },
  {
    id: 'exp-02',
    clientId: 'cli-01',
    name: 'HUAQUÉN EXPORT SPA',
    businessName: 'Huaquén Export SpA',
    rut: '77.102.450-8',
    email: 'operaciones@huaquen.cl',
    phone: '+56 9 6543 2109',
    address: 'Longitudinal Sur Km 140, San Fernando, Región de O’Higgins',
    status: 'ACTIVE',
    createdAt: '2025-08-10T09:15:00Z',
    updatedAt: '2026-01-18T14:30:00Z',
    codigoOperativo: 'EXP-442',
    activo: true
  },
  {
    id: 'exp-03',
    clientId: 'cli-02',
    name: 'MAULE PREMIUM CHERRIES LTDA.',
    businessName: 'Maule Premium Cherries Limitada',
    rut: '76.991.332-1',
    email: 'contacto@maulepremium.cl',
    phone: '+56 9 3210 9876',
    address: 'Av. Aníbal León Bustos 910, Linares, Región del Maule',
    status: 'ACTIVE',
    createdAt: '2025-09-20T10:00:00Z',
    updatedAt: '2026-02-05T15:00:00Z',
    codigoOperativo: 'EXP-889',
    activo: true
  },
  {
    id: 'exp-x',
    clientId: 'cli-01',
    name: 'EXPORTADORA X',
    businessName: 'Exportadora X SpA',
    rut: '76.999.888-7',
    email: 'contacto@exportadorax.cl',
    phone: '+56 9 8888 7777',
    address: 'Camino Central s/n, Curicó, Región del Maule',
    status: 'ACTIVE',
    createdAt: '2026-01-10T09:00:00Z',
    updatedAt: '2026-02-01T10:00:00Z',
    codigoOperativo: 'EXP-925',
    activo: true
  }
];

export const INITIAL_PLANTS: Plant[] = [
  {
    id: 'plt-curico',
    exporterId: 'exp-01',
    clientId: 'cli-01',
    name: 'PLANTA CURICÓ - CENTRAL FRUTÍCOLA',
    code: 'PLT-1102',
    address: 'Ruta 5 Sur Km 189',
    commune: 'Curicó',
    city: 'Curicó',
    contactName: 'Gonzalo Morales',
    contactPhone: '+56 9 8765 4321',
    status: 'ACTIVE',
    createdAt: '2025-08-06T09:00:00Z',
    updatedAt: '2026-01-20T10:00:00Z',
    activo: true
  },
  {
    id: 'plt-romeral',
    exporterId: 'exp-01',
    clientId: 'cli-01',
    name: 'PLANTA ROMERAL - PACKING SUR',
    code: 'PLT-1108',
    address: 'Camino Los Niches Km 2.5',
    commune: 'Romeral',
    city: 'Curicó',
    contactName: 'Patricio Miranda',
    contactPhone: '+56 9 7654 3210',
    status: 'ACTIVE',
    createdAt: '2025-08-08T10:30:00Z',
    updatedAt: '2026-01-22T11:00:00Z',
    activo: true
  },
  {
    id: 'plt-sanfernando',
    exporterId: 'exp-02',
    clientId: 'cli-01',
    name: 'PLANTA SAN FERNANDO - PACKING EL TAMBO',
    code: 'PLT-2204',
    address: 'Camino El Tambo Lote B',
    commune: 'San Fernando',
    city: 'San Fernando',
    contactName: 'Cristian Araya',
    contactPhone: '+56 9 5432 1098',
    status: 'ACTIVE',
    createdAt: '2025-08-12T11:00:00Z',
    updatedAt: '2026-01-25T14:00:00Z',
    activo: true
  },
  {
    id: 'plt-linares',
    exporterId: 'exp-03',
    clientId: 'cli-02',
    name: 'PLANTA LINARES - PACKING LOS COPIHUES',
    code: 'PLT-3309',
    address: 'Camino Real Km 8, Sector Los Copihues',
    commune: 'Linares',
    city: 'Linares',
    contactName: 'Eduardo Concha',
    contactPhone: '+56 9 2109 8765',
    status: 'ACTIVE',
    createdAt: '2025-09-25T11:30:00Z',
    updatedAt: '2026-02-10T16:00:00Z',
    activo: true
  }
];

export const INITIAL_SERVICE_CONFIGURATIONS: ServiceConfiguration[] = [
  {
    id: 'srv-curico-maritimo',
    plantId: 'plt-curico',
    exporterId: 'exp-01',
    serviceName: 'DESPACHO MARÍTIMO & AÉREO ASIA (CURICÓ)',
    serviceType: 'MARÍTIMO_AÉREO_EXPORTACION',
    active: true,
    allowedDispatchTypes: ['MARÍTIMO', 'AÉREO'],
    requiresLoadReservation: true,
    requiresContainer: true,
    requiresThermograph: true,
    requiresContainerInspection: true,
    requiresPalletOCR: true,
    requiresInstructionOCR: true,
    requiresTransportAssignment: true,
    requiresValidation: true,
    requiresReport: true,
    requiresClientNotification: true,
    gpsEnabled: false,
    temperatureMonitoringEnabled: false,
    whatsappEnabled: false,
    tipoDespachoDefault: 'MARÍTIMO',
    toleranciaDiferenciaCajas: 0,
    ocrMinConfidence: 0.85
  },
  {
    id: 'srv-romeral-multimodal',
    plantId: 'plt-romeral',
    exporterId: 'exp-01',
    serviceName: 'DESPACHO MULTIMODAL (ROMERAL)',
    serviceType: 'MULTIMODAL_EXPORTACION',
    active: true,
    allowedDispatchTypes: ['MARÍTIMO', 'TERRESTRE'],
    requiresLoadReservation: false,
    requiresContainer: true,
    requiresThermograph: true,
    requiresContainerInspection: true,
    requiresPalletOCR: true,
    requiresInstructionOCR: true,
    requiresTransportAssignment: true,
    requiresValidation: true,
    requiresReport: true,
    requiresClientNotification: true,
    gpsEnabled: false,
    temperatureMonitoringEnabled: false,
    whatsappEnabled: false,
    tipoDespachoDefault: 'MARÍTIMO',
    toleranciaDiferenciaCajas: 0,
    ocrMinConfidence: 0.85
  },
  {
    id: 'srv-sanfernando-maritimo',
    plantId: 'plt-sanfernando',
    exporterId: 'exp-02',
    serviceName: 'DESPACHO MARÍTIMO PREMIUM CHINA (SAN FERNANDO)',
    serviceType: 'MARÍTIMO_CHERRY_EXPRESS',
    active: true,
    allowedDispatchTypes: ['MARÍTIMO'],
    requiresLoadReservation: true,
    requiresContainer: true,
    requiresThermograph: true,
    requiresContainerInspection: true,
    requiresPalletOCR: true,
    requiresInstructionOCR: true,
    requiresTransportAssignment: true,
    requiresValidation: true,
    requiresReport: true,
    requiresClientNotification: true,
    gpsEnabled: false,
    temperatureMonitoringEnabled: false,
    whatsappEnabled: false,
    tipoDespachoDefault: 'MARÍTIMO',
    toleranciaDiferenciaCajas: 0,
    ocrMinConfidence: 0.90
  },
  {
    id: 'srv-linares-regional',
    plantId: 'plt-linares',
    exporterId: 'exp-03',
    serviceName: 'DESPACHO TERRESTRE Y MARÍTIMO (LINARES)',
    serviceType: 'TERRESTRE_MARÍTIMO',
    active: true,
    allowedDispatchTypes: ['TERRESTRE', 'MARÍTIMO'],
    requiresLoadReservation: false,
    requiresContainer: true,
    requiresThermograph: true,
    requiresContainerInspection: true,
    requiresPalletOCR: true,
    requiresInstructionOCR: true,
    requiresTransportAssignment: true,
    requiresValidation: true,
    requiresReport: true,
    requiresClientNotification: true,
    gpsEnabled: false,
    temperatureMonitoringEnabled: false,
    whatsappEnabled: false,
    tipoDespachoDefault: 'TERRESTRE',
    toleranciaDiferenciaCajas: 0,
    ocrMinConfidence: 0.80
  }
];

export const INITIAL_OCR_ALIASES: OcrFieldAlias[] = [
  // Planta Curicó
  { id: 'ocr-alias-1', plantId: 'plt-curico', field: 'CONSIGNEE', alias: 'CONSIGNATARIO', active: true },
  { id: 'ocr-alias-2', plantId: 'plt-curico', field: 'SHIPPER', alias: 'EXPORTADORA', active: true },
  { id: 'ocr-alias-3', plantId: 'plt-curico', field: 'VESSEL', alias: 'NAVE', active: true },
  { id: 'ocr-alias-4', plantId: 'plt-curico', field: 'PORT_OF_LOADING', alias: 'PUERTO ZARPE', active: true },
  { id: 'ocr-alias-5', plantId: 'plt-curico', field: 'PORT_OF_DISCHARGE', alias: 'PUERTO DESTINO', active: true },
  // Planta Romeral
  { id: 'ocr-alias-6', plantId: 'plt-romeral', field: 'CONSIGNEE', alias: 'IMPORTADOR', active: true },
  { id: 'ocr-alias-7', plantId: 'plt-romeral', field: 'SHIPPER', alias: 'EMBARCADOR', active: true },
  { id: 'ocr-alias-8', plantId: 'plt-romeral', field: 'VESSEL', alias: 'VAPOR', active: true },
  // Planta San Fernando
  { id: 'ocr-alias-9', plantId: 'plt-sanfernando', field: 'CONSIGNEE', alias: 'BUYER', active: true },
  { id: 'ocr-alias-10', plantId: 'plt-sanfernando', field: 'SHIPPER', alias: 'SHIPPER / EXPORTER', active: true },
  { id: 'ocr-alias-11', plantId: 'plt-sanfernando', field: 'CONTAINER_NUMBER', alias: 'EQUIPMENT NO', active: true },
  // Planta Linares
  { id: 'ocr-alias-12', plantId: 'plt-linares', field: 'CONSIGNEE', alias: 'CONSIGNATARIO FINAL', active: true },
  { id: 'ocr-alias-13', plantId: 'plt-linares', field: 'SHIPPER', alias: 'PRODUCTOR / EXPORTADOR', active: true }
];
