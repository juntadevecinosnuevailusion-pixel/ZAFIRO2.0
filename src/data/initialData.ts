import { Dispatch, PackagingCodeMaster, WhatsAppContact, AlertItem, UserAccount } from '../types';

export const INITIAL_PACKAGING_CODES: PackagingCodeMaster[] = [
  { id: 'pkg-123', codigo: '123', nombreEtiqueta: 'Caja 5 kg', kilosNeto: 5.0, especieRecomendada: 'CEREZAS', descripcion: 'Formato estándar exportación Asia' },
  { id: 'pkg-204', codigo: '204', nombreEtiqueta: 'Caja 2.5 kg Cerezos', kilosNeto: 2.5, especieRecomendada: 'CEREZAS', descripcion: 'Embalaje premium retail' },
  { id: 'pkg-301', codigo: '301', nombreEtiqueta: 'Master 8.2 kg', kilosNeto: 8.2, especieRecomendada: 'ARÁNDANOS', descripcion: 'Caja granel atmósfera controlada' },
  { id: 'pkg-410', codigo: '410', nombreEtiqueta: 'Clamshell 10x500g', kilosNeto: 5.0, especieRecomendada: 'ARÁNDANOS', descripcion: 'Pre-empaque directo supermercado' },
  { id: 'pkg-502', codigo: '502', nombreEtiqueta: 'Caja 9 kg Uva de Mesa', kilosNeto: 9.0, especieRecomendada: 'UVAS', descripcion: 'Estándar palletizado marítimo' },
  { id: 'pkg-615', codigo: '615', nombreEtiqueta: 'Caja 4 kg Nectarines', kilosNeto: 4.0, especieRecomendada: 'CAROZOS', descripcion: 'Embalaje especial con alveolo' }
];

export const INITIAL_WHATSAPP_CONTACTS: WhatsAppContact[] = [
  {
    id: 'ct-1',
    nombre: 'Gonzalo Morales',
    cargo: 'Jefe de Operaciones y Frigorífico',
    empresa: 'Exportadora San Francisco S.A.',
    numeroWhatsApp: '+56987654321',
    tipoAlerta: 'TODAS',
    prioridadMinima: 'ADVERTENCIA',
    activo: true
  },
  {
    id: 'ct-2',
    nombre: 'Carolina Valenzuela',
    cargo: 'Encargada de Aseguramiento de Calidad',
    empresa: 'Exportadora San Francisco S.A.',
    numeroWhatsApp: '+56991234567',
    tipoAlerta: 'DIFERENCIAS',
    prioridadMinima: 'IMPORTANTE',
    activo: true
  },
  {
    id: 'ct-3',
    nombre: 'Rodrigo Fuentes',
    cargo: 'Supervisor Terreno Despacho',
    empresa: 'HE SERVICIOS SPA',
    numeroWhatsApp: '+56972345678',
    tipoAlerta: 'CRÍTICAS',
    prioridadMinima: 'CRÍTICA',
    activo: true
  },
  {
    id: 'ct-4',
    nombre: 'Marcela Reyes',
    cargo: 'Gerencia de Comercio Exterior',
    empresa: 'Exportadora San Francisco S.A.',
    numeroWhatsApp: '+56982345679',
    tipoAlerta: 'CIERRE_Y_REPORTE',
    prioridadMinima: 'INFORMACIÓN',
    activo: true
  }
];

// Helper sample pallets for D.0007 (20 pallets)
const samplePalletsD0007 = Array.from({ length: 20 }, (_, idx) => {
  const folios = [
    '70000107', '8000000172', '8000000251', '8000000236',
    '8000000176', '8000000177', '8000000178', '8000000179',
    '8000000180', '8000000181', '8000000182', '8000000183',
    '8000000184', '8000000185', '8000000186', '8000000187',
    '8000000188', '8000000189', '8000000190', '8000000191'
  ];
  const variedades = ['LAPINS', 'SANTINA', 'LAPINS', 'REGINA'];
  const calibres = ['JUMBO', '2JD', '3JD', 'X-LARGE'];
  const colors = ['DARK', 'DARK', 'MAHOGANY', 'DARK'];
  const temps = [1.8, 1.7, 1.9, 1.8, 1.6, 2.0, 1.7, 1.8, 1.9, 1.7, 1.8, 1.6, 1.7, 1.8, 1.9, 1.8, 1.7, 1.8, 1.9, 1.8];

  return {
    id: `plt-${idx + 1}`,
    slotNumber: idx + 1,
    folio: folios[idx],
    especie: 'CEREZAS',
    variedad: variedades[idx % variedades.length],
    calibre: calibres[idx % calibres.length],
    color: colors[idx % colors.length],
    codigoEmbalaje: '123',
    nombreEtiqueta: 'Caja 5 kg',
    cajas: 160,
    temperatura: temps[idx],
    fotoTemperaturaUrl: 'https://images.unsplash.com/photo-1584269600464-37b1b58a9fe7?w=400&auto=format&fit=crop&q=80',
    fotoPalletUrl: 'https://images.unsplash.com/photo-1587049352846-4a222e784d38?w=400&auto=format&fit=crop&q=80',
    posicion: (idx < 14 ? (idx % 2 === 0 ? 'PUNTA' : 'ESPEJO') : undefined) as 'PUNTA' | 'ESPEJO' | undefined,
    clientAssigned: true,
    physicallyScanned: true,
    ocrConfidence: 0.98,
    scannedAt: '2025-11-13 15:15:20',
    needsReview: false
  };
});

export const INITIAL_DISPATCHES: Dispatch[] = [
  {
    id: 'dsp-0025',
    correlativo: 'D.0025',
    registrationName: 'D.0025-EXPX-025-MSKU749201-9',
    status: 'En proceso',
    clientId: 'cli-01',
    clientName: 'EXPORTADORA X S.A.',
    exporterId: 'exp-x',
    exporterName: 'Exportadora X',
    speciesName: 'Cereza',
    plantId: 'plt-curico',
    plantName: 'PLANTA CENTRAL CURICÓ',
    plantCode: 'PLT-1102',
    scheduledDate: '2026-09-20',
    scheduledTime: '10:30',
    fechaProgramada: '2026-09-20',
    palletsCount: 20,
    totalBoxes: 480,
    responsable: 'Operador Terreno ZAFIRO',
    empresaControl: 'ZAFIRO CONTROL',
    temporada: 'TEMPORADA DE CEREZAS 2026-2027',
    observaciones: 'Despacho de Cerezas Exportadora X en proceso de estiba en andén.',
    
    // 01 Instructivo (Completado)
    numeroInstructivo: 'EXPX-025',
    tipoDespacho: 'MARÍTIMO',
    exportadora: 'Exportadora X',
    consignatario: 'SHANGHAI FRESH FRUIT LOGISTICS CO.',
    nave: 'MAERSK MC-KINNEY MOLLER',
    naviera: 'MAERSK LINE',
    puertoZarpe: 'SAN ANTONIO, CHILE',
    puertoArribo: 'SHANGHAI, CHINA',
    documentoInstructivo: {
      nombre: 'Instructivo_EXPX-025.pdf',
      subidoEl: '2026-09-20 08:30',
      tamano: '1.2 MB'
    },

    // 02 Transporte (Completado)
    empresaTransporte: 'TRANSPORTES CORDILLERA SPA',
    numeroContenedor: 'MSKU749201-9',
    nombreConductor: 'ROBERTO SILVA',
    rutConductor: '12.458.932-1',
    patenteCamion: 'KJLP-88',
    patenteCarro: 'JH-4390',
    guiaSII: '5.120',
    observacionesTransporte: 'Camión verificado en portería, contenedor operativo.',
    transporteConfirmadoTerreno: true,

    // 03 Carga (En proceso: 8 de 20 pallets escaneados)
    pallets: samplePalletsD0007.slice(0, 20).map((p, idx) => ({
      ...p,
      cajas: 24, // 20 * 24 = 480 cajas
      especie: 'CEREZAS',
      folio: idx < 8 ? p.folio : '',
      temperatura: idx < 8 ? p.temperatura : 0,
      posicion: idx < 8 ? (idx % 2 === 0 ? 'PUNTA' : 'ESPEJO') : undefined,
      physicallyScanned: idx < 8
    })),

    // 04 Termógrafos (Pendiente)
    // 05 Contenedor (Pendiente)

    // Estiba
    stowageTemplateId: 'template-20p-v3',

    // Archivos / Documentos (3 documentos)
    archivosCarpeta: [
      {
        id: 'doc-0025-1',
        nombre: 'Instructivo_EXPX-025.pdf',
        categoria: 'INSTRUCTIVO',
        tamano: '1.2 MB',
        fechaSubida: '2026-09-20 08:30',
        subidoPor: 'Exportadora X',
        tipo: 'pdf',
        exportadora: 'Exportadora X',
        numeroDespacho: 'D.0025'
      },
      {
        id: 'doc-0025-2',
        nombre: 'Packing_List_EXPX-025.xlsx',
        categoria: 'PACKING_LIST',
        tamano: '340 KB',
        fechaSubida: '2026-09-20 08:45',
        subidoPor: 'Exportadora X',
        tipo: 'excel',
        exportadora: 'Exportadora X',
        numeroDespacho: 'D.0025'
      },
      {
        id: 'doc-0025-3',
        nombre: 'Certificado_Control_Calidad.pdf',
        categoria: 'CONTROL_CALIDAD',
        tamano: '980 KB',
        fechaSubida: '2026-09-20 09:15',
        subidoPor: 'Control Calidad Frigorífico',
        tipo: 'pdf',
        exportadora: 'Exportadora X',
        numeroDespacho: 'D.0025'
      }
    ],

    // 2 Alertas registradas
    auditLogs: [
      {
        id: 'aud-0025-1',
        timestamp: '2026-09-20 10:15:00',
        user: 'Sensor Andén',
        action: 'ALERTA: Temperatura pallet #03 supera umbral recomendado (+2.4°C)',
        newValue: 'Pendiente estabilización térmica'
      },
      {
        id: 'aud-0025-2',
        timestamp: '2026-09-20 10:22:15',
        user: 'Control Andén',
        action: 'ALERTA: Discrepancia menor en guía de despacho SII vs instructivo',
        newValue: 'En revisión por supervisor'
      }
    ]
  },
  {
    id: 'dsp-0007',
    correlativo: 'D.0007',
    registrationName: 'D.0007-HE-329-HLBU953573-3',
    status: 'En proceso',
    clientId: 'cli-01',
    clientName: 'FRUTAS DEL VALLE S.A.',
    exporterId: 'exp-02',
    exporterName: 'HUAQUÉN EXPORT SPA',
    plantId: 'plt-sanfernando',
    plantName: 'PLANTA SAN FERNANDO - PACKING EL TAMBO',
    plantCode: 'PLT-2204',
    serviceConfigurationId: 'srv-sanfernando-maritimo',
    scheduledDate: '2025-11-13',
    scheduledTime: '14:55',
    palletsCount: 20,
    totalBoxes: 3200,
    responsable: 'Cristian Araya (HE Servicios)',
    empresaControl: 'HE SERVICIOS',
    temporada: 'TEMPORADA DE CEREZAS 2025-2026',
    observaciones: 'Despacho realizado conforme a protocolo de exportación marítima China 2025-2026. Sellos de seguridad y Naviera instalados según normativa.',
    
    // 01 Instructivo
    numeroInstructivo: 'HE-329',
    tipoDespacho: 'MARÍTIMO',
    exportadora: 'Huaquén Export SpA',
    consignatario: 'SHENZHEN OHENG IMPORT & EXPORT CO., LTD.',
    nave: 'HMM BLESSING',
    naviera: 'HAPAG LLOYD',
    puertoZarpe: 'VALPARAÍSO, CHILE',
    puertoArribo: 'SHENZHEN, CHINA',
    documentoInstructivo: {
      nombre: 'Instructivo_HE-329_Huaquen.pdf',
      subidoEl: '2025-11-13 14:00',
      tamano: '1.4 MB'
    },

    // 02 Transporte
    empresaTransporte: 'TH LARRAGUIBEL LIMITADA',
    numeroContenedor: 'HLBU953573-3',
    nombreConductor: 'ESTEBAN PACHECO',
    rutConductor: '10.852.162-7',
    patenteCamion: 'YG9274',
    patenteCarro: 'GRDF-21',
    guiaSII: '2.973',
    observacionesTransporte: 'Contenedor en óptimas condiciones, chofer con documentación de transporte y guías al día.',

    // 03 Carga
    pallets: samplePalletsD0007,

    // 04 Termógrafos
    termografo1: {
      numero: 'CDAP7058',
      folioAsociado: '8000000236',
      fotoUrl: 'https://images.unsplash.com/photo-1584269600464-37b1b58a9fe7?w=600&auto=format&fit=crop&q=80',
      fechaHora: '13-11-2025 15:10:00'
    },
    termografo2: {
      numero: 'CDAP7059',
      folioAsociado: '8000000236',
      fotoUrl: 'https://images.unsplash.com/photo-1584269600464-37b1b58a9fe7?w=600&auto=format&fit=crop&q=80',
      fechaHora: '13-11-2025 15:12:00'
    },
    fotoEtiquetaUrl: 'https://images.unsplash.com/photo-1550989460-0adf9ea622e2?w=600&auto=format&fit=crop&q=80',
    fotoEstibaUrl: 'https://images.unsplash.com/photo-1586528116311-ad8dd3c8310d?w=600&auto=format&fit=crop&q=80',

    // 05 Revisión Contenedor
    revisionContenedor: {
      horaIngreso: '14:40:00',
      fotoFrenteCamionUrl: 'https://images.unsplash.com/photo-1601584115197-04ecc0da31d7?w=600&auto=format&fit=crop&q=80',
      numeroSelloTapon: 'HLBU-991',
      fotoSelloTaponUrl: 'https://images.unsplash.com/photo-1587293852726-70cdb56c2866?w=600&auto=format&fit=crop&q=80',
      fotoSeteoUrl: 'https://images.unsplash.com/photo-1584269600464-37b1b58a9fe7?w=600&auto=format&fit=crop&q=80',
      fotoPlacaAnoUrl: 'https://images.unsplash.com/photo-1587293852726-70cdb56c2866?w=600&auto=format&fit=crop&q=80',
      fotoTraseraCtnUrl: 'https://images.unsplash.com/photo-1586528116311-ad8dd3c8310d?w=600&auto=format&fit=crop&q=80',
      unidadPresentaDanos: false,
      tara: '4.480 kg',
      fecha: '13-11-2025'
    },

    // 06 Inicio Despacho
    inicioDespacho: {
      horaInicio: '13-11-2025 14:55:00',
      preEnfriado: true,
      ctnPresentaMalOlor: false,
      unidadSeEncuentraLimpia: true,
      fotoContenedorAbiertoUrl: 'https://images.unsplash.com/photo-1586528116311-ad8dd3c8310d?w=600&auto=format&fit=crop&q=80'
    },

    // 08 Cierre Puertas
    cierrePuertas: {
      fotoCargaTerminadaUrl: 'https://images.unsplash.com/photo-1586528116311-ad8dd3c8310d?w=600&auto=format&fit=crop&q=80',
      selloSeguridad: '000296',
      selloSAG: '000296',
      fotoSelloSeguridadUrl: 'https://images.unsplash.com/photo-1587293852726-70cdb56c2866?w=600&auto=format&fit=crop&q=80',
      fotoSelloSAGUrl: 'https://images.unsplash.com/photo-1587293852726-70cdb56c2866?w=600&auto=format&fit=crop&q=80',
      horaTermino: '13-11-2025 15:34:00'
    },

    // 09 Packing List & Conciliación
    packingListDocument: {
      nombre: 'PackingList_Oficial_HE-329.xlsx',
      subidoEl: '2026-09-12 10:10',
      folios: samplePalletsD0007.map(p => ({ folio: p.folio, cajas: p.cajas, variedad: p.variedad, calibre: p.calibre }))
    },
    reconciliation: {
      totalPackingList: 20,
      totalZafiro: 20,
      matchingFolios: samplePalletsD0007.map(p => p.folio),
      missingInZafiro: [],
      extraInZafiro: [],
      unassignedFolios: [],
      duplicates: [],
      isReconciled: true
    },

    finalValidationCompleted: false,
    validationChecklist: {
      instructivoCreado: true,
      transporteAsignado: true,
      contenedorRegistrado: true,
      cargaAsignada: true,
      palletsRegistrados: true,
      foliosValidados: true,
      temperaturasRegistradas: true,
      termografosRegistrados: true,
      revisionContenedorRealizada: true,
      inicioRegistrado: true,
      ubicacionPalletsRegistrada: false,
      packingListCargado: true,
      packingListConciliado: true,
      fotosRequeridasCargadas: true,
      cierrePuertasRealizado: false,
      selloSeguridadRegistrado: false,
      selloSAGRegistrado: false,
      horaTerminoRegistrada: false,
      alertasCriticasResueltas: true
    },

    notificationsSent: [],
    auditTrail: [
      {
        id: 'aud-1',
        timestamp: '2026-09-12 09:20:15',
        user: 'Gonzalo Morales (Exportadora)',
        action: 'Creación de Instructivo',
        newValue: 'HE-329 / 20 Pallets Cerezas'
      },
      {
        id: 'aud-2',
        timestamp: '2026-09-12 10:48:02',
        user: 'Cristian Araya (HE Servicios)',
        action: 'Revisión Contenedor',
        newValue: 'Contenedor HLBU953573-3 verificado sin daños'
      },
      {
        id: 'aud-3',
        timestamp: '2026-09-12 11:15:30',
        user: 'Cristian Araya (HE Servicios)',
        action: 'Inicio de Despacho',
        newValue: 'Pre-enfriado OK, Unidad limpia'
      }
    ]
  },
  {
    id: 'dsp-0006',
    correlativo: 'D.0006',
    registrationName: 'D.0006-SF-112-CMAU884920-1',
    status: 'Cerrado',
    clientId: 'cli-01',
    clientName: 'FRUTAS DEL VALLE S.A.',
    exporterId: 'exp-01',
    exporterName: 'EXPORTADORA SAN FRANCISCO S.A.',
    plantId: 'plt-curico',
    plantName: 'PLANTA CURICÓ - CENTRAL FRUTÍCOLA',
    plantCode: 'PLT-1102',
    serviceConfigurationId: 'srv-curico-maritimo',
    scheduledDate: '2026-09-11',
    scheduledTime: '15:30',
    palletsCount: 20,
    totalBoxes: 3200,
    responsable: 'Cristian Araya (HE Servicios)',
    empresaControl: 'HE SERVICIOS',
    numeroInstructivo: 'SF-112',
    tipoDespacho: 'MARÍTIMO',
    exportadora: 'Exportadora San Francisco S.A.',
    consignatario: 'GUANGZHOU FRUIT WHOLESALE MARKET',
    nave: 'MAERSK MC-KINNEY MOLLER',
    naviera: 'MAERSK LINE',
    puertoZarpe: 'VALPARAÍSO, CHILE',
    puertoArribo: 'NANSHA, CHINA',
    empresaTransporte: 'TRANS-ANDES CARGO S.A.',
    numeroContenedor: 'CMAU884920-1',
    nombreConductor: 'Héctor Tapia Godoy',
    rutConductor: '12.441.802-K',
    patenteCamion: 'HG-5510',
    patenteCarro: 'JL-9021',
    guiaSII: '554010',
    pallets: samplePalletsD0007.map((p, i) => ({
      ...p,
      id: `plt-c6-${i}`,
      folio: `80000000${10 + i}`,
      posicion: (i % 2 === 0 ? 'PUNTA' : 'ESPEJO') as 'PUNTA' | 'ESPEJO'
    })),
    termografo1: {
      numero: 'TG-981044',
      folioAsociado: '8000000010',
      fotoUrl: 'https://images.unsplash.com/photo-1584269600464-37b1b58a9fe7?w=400&auto=format&fit=crop&q=80',
      fechaHora: '2026-09-11 16:10'
    },
    termografo2: {
      numero: 'TG-981045',
      folioAsociado: '8000000029',
      fotoUrl: 'https://images.unsplash.com/photo-1584269600464-37b1b58a9fe7?w=400&auto=format&fit=crop&q=80',
      fechaHora: '2026-09-11 16:15'
    },
    revisionContenedor: {
      horaIngreso: '15:10',
      fotoFrenteCamionUrl: 'https://images.unsplash.com/photo-1601584115197-04ecc0da31d7?w=400&auto=format&fit=crop&q=80',
      numeroSelloTapon: 'CMA-884102',
      fotoSelloTaponUrl: 'https://images.unsplash.com/photo-1587293852726-70cdb56c2866?w=400&auto=format&fit=crop&q=80',
      unidadPresentaDanos: false,
      tara: '4,520 kg',
      fecha: '2026-09-11'
    },
    inicioDespacho: {
      horaInicio: '15:40',
      preEnfriado: true,
      ctnPresentaMalOlor: false,
      unidadSeEncuentraLimpia: true
    },
    cierrePuertas: {
      selloSeguridad: 'SEG-CL-2026-77192',
      selloSAG: 'SEG-CL-2026-77192',
      horaTermino: '17:25',
      cerradoPor: 'Cristian Araya'
    },
    reconciliation: {
      totalPackingList: 20,
      totalZafiro: 20,
      matchingFolios: samplePalletsD0007.map((_, i) => `80000000${10 + i}`),
      missingInZafiro: [],
      extraInZafiro: [],
      unassignedFolios: [],
      duplicates: [],
      isReconciled: true
    },
    finalValidationCompleted: true,
    reportGeneratedAt: '2026-09-11 17:30',
    reportVerificationCode: 'ZAF-2026-09-D0006-VALIDATED',
    notificationsSent: [
      {
        id: 'nt-01',
        dispatchId: 'dsp-0006',
        contactName: 'Gonzalo Morales',
        phoneNumber: '+56987654321',
        message: '✅ DESPACHO CERRADO: D.0006-SF-112-CMAU884920-1 validado con éxito. Reporte PDF adjunto disponible.',
        sentAt: '2026-09-11 17:35',
        status: 'DELIVERED',
        triggerType: 'CIERRE_Y_REPORTE'
      }
    ],
    auditTrail: [
      {
        id: 'aud-c6-1',
        timestamp: '2026-09-11 17:25:00',
        user: 'Cristian Araya (HE Servicios)',
        action: 'Cierre y Validación Final',
        newValue: 'Despacho cerrado exitosamente'
      }
    ]
  },
  {
    id: 'dsp-0008',
    correlativo: '', // Sin N° de Despacho oficial hasta que se inicie la carga física
    registrationName: 'PENDIENTE-HE-335-MSKU401924-8',
    status: 'Programado',
    clientId: 'cli-01',
    clientName: 'FRUTAS DEL VALLE S.A.',
    exporterId: 'exp-01',
    exporterName: 'EXPORTADORA SAN FRANCISCO S.A.',
    plantId: 'plt-romeral',
    plantName: 'PLANTA ROMERAL - PACKING SUR',
    plantCode: 'PLT-1108',
    serviceConfigurationId: 'srv-romeral-multimodal',
    scheduledDate: '2026-09-13',
    scheduledTime: '14:00',
    palletsCount: 21,
    totalBoxes: 3360,
    responsable: 'Cristian Araya (HE Servicios)',
    empresaControl: 'HE SERVICIOS',
    numeroInstructivo: 'HE-335',
    tipoDespacho: 'MARÍTIMO',
    exportadora: 'Exportadora San Francisco S.A.',
    consignatario: 'HONG KONG CITRUS & STONE FRUITS CO.',
    nave: 'MSC JEWEL',
    naviera: 'MSC MEDITERRANEAN SHIPPING CO.',
    puertoZarpe: 'SAN ANTONIO, CHILE',
    puertoArribo: 'HONG KONG',
    empresaTransporte: 'TRANSPORTES TRANSFRUTA LTDA.',
    numeroContenedor: 'MSKU401924-8',
    nombreConductor: 'Claudio Garrido Pinto',
    rutConductor: '15.932.109-8',
    patenteCamion: 'LP-3390',
    patenteCarro: 'KP-8812',
    pallets: [],
    termografo1: { numero: '', folioAsociado: '' },
    termografo2: { numero: '', folioAsociado: '' },
    revisionContenedor: {
      horaIngreso: '',
      numeroSelloTapon: '',
      unidadPresentaDanos: false,
      tara: '',
      fecha: '2026-09-13'
    },
    inicioDespacho: {
      horaInicio: '',
      preEnfriado: false,
      ctnPresentaMalOlor: false,
      unidadSeEncuentraLimpia: true
    },
    cierrePuertas: {
      selloSeguridad: '',
      selloSAG: '',
      horaTermino: ''
    },
    reconciliation: {
      totalPackingList: 0,
      totalZafiro: 0,
      matchingFolios: [],
      missingInZafiro: [],
      extraInZafiro: [],
      unassignedFolios: [],
      duplicates: [],
      isReconciled: false
    },
    finalValidationCompleted: false,
    notificationsSent: [],
    auditTrail: [
      {
        id: 'aud-c8-1',
        timestamp: '2026-09-12 08:30:00',
        user: 'Gonzalo Morales (Exportadora)',
        action: 'Programación de Despacho',
        newValue: 'Programado para 2026-09-13 14:00 (21 Pallets)'
      }
    ]
  },
  {
    id: 'dsp-0005',
    correlativo: 'D.0005',
    registrationName: 'D.0005-SF-098-TGHU661902-4',
    status: 'Cerrado',
    clientId: 'cli-01',
    clientName: 'FRUTAS DEL VALLE S.A.',
    exporterId: 'exp-01',
    exporterName: 'EXPORTADORA SAN FRANCISCO S.A.',
    plantId: 'plt-curico',
    plantName: 'PLANTA CURICÓ - CENTRAL FRUTÍCOLA',
    plantCode: 'PLT-1102',
    serviceConfigurationId: 'srv-curico-maritimo',
    scheduledDate: '2026-09-09',
    fechaProgramada: '2026-09-09',
    scheduledTime: '16:00',
    palletsCount: 20,
    totalBoxes: 3200,
    responsable: 'Cristian Araya (HE Servicios)',
    empresaControl: 'HE SERVICIOS',
    numeroInstructivo: 'SF-098',
    tipoDespacho: 'MARÍTIMO',
    exportadora: 'Exportadora San Francisco S.A.',
    consignatario: 'SHANGHAI HUANSHENG FRUIT TRADING',
    nave: 'CMA CGM CHILE',
    naviera: 'CMA CGM',
    puertoZarpe: 'VALPARAÍSO, CHILE',
    puertoArribo: 'SHANGHAI',
    empresaTransporte: 'TRANSPORTES TRANSFRUTA LTDA.',
    numeroContenedor: 'TGHU661902-4',
    nombreConductor: 'Patricio Muñoz Venegas',
    rutConductor: '14.502.918-3',
    patenteCamion: 'KJ-9944',
    patenteCarro: 'JH-1102',
    pallets: [],
    auditTrail: [
      {
        id: 'aud-c5-1',
        timestamp: '2026-09-09 18:30:00',
        user: 'Cristian Araya (HE Servicios)',
        action: 'Cierre de Despacho',
        newValue: 'Faena cerrada y precintada con sellos de Seguridad y Naviera'
      }
    ]
  },
  {
    id: 'dsp-0009',
    correlativo: '', // Sin N° de Despacho oficial hasta que se inicie la carga física
    registrationName: 'PENDIENTE-CH-501-ONEU771829-0',
    status: 'Programado',
    clientId: 'cli-01',
    clientName: 'FRUTAS DEL VALLE S.A.',
    exporterId: 'exp-01',
    exporterName: 'EXPORTADORA SAN FRANCISCO S.A.',
    plantId: 'plt-curico',
    plantName: 'PLANTA CURICÓ - CENTRAL FRUTÍCOLA',
    plantCode: 'PLT-1102',
    serviceConfigurationId: 'srv-curico-maritimo',
    scheduledDate: '2026-11-20',
    fechaProgramada: '2026-11-20',
    scheduledTime: '10:00',
    palletsCount: 21,
    totalBoxes: 3360,
    responsable: 'Matías Alarcón (ZAFIRO)',
    empresaControl: 'ZAFIRO LOGÍSTIC',
    numeroInstructivo: 'CH-501',
    tipoDespacho: 'MARÍTIMO',
    exportadora: 'Exportadora San Francisco S.A.',
    consignatario: 'GUANGZHOU PREMIUM CHERRIES IMP & EXP',
    nave: 'ONE OLYMPUS (CHERRY EXPRESS)',
    naviera: 'OCEAN NETWORK EXPRESS (ONE)',
    puertoZarpe: 'SAN ANTONIO, CHILE',
    puertoArribo: 'GUANGZHOU, CHINA',
    empresaTransporte: 'TRANSPORTES PACÍFICO SUR SPA',
    numeroContenedor: 'ONEU771829-0',
    nombreConductor: 'Felipe Morales Rivas',
    rutConductor: '16.711.024-5',
    patenteCamion: 'RR-8821',
    patenteCarro: 'LL-3301',
    pallets: [],
    auditTrail: [
      {
        id: 'aud-c9-1',
        timestamp: '2026-09-12 12:00:00',
        user: 'Camila Henríquez (Exportadora)',
        action: 'Reserva Cherry Express',
        newValue: 'Programado para Semana Juliana 47 - Cut Off San Antonio'
      }
    ]
  }
];

export const INITIAL_ALERTS: AlertItem[] = [
  {
    id: 'alt-1',
    type: 'ALERTA',
    priority: 'IMPORTANTE',
    dispatchId: 'dsp-0007',
    correlativo: 'D.0007',
    clientId: 'cli-01',
    exporterId: 'exp-02',
    plantId: 'plt-sanfernando',
    instructivoNumber: 'HE-329',
    containerNumber: 'HLBU953573-3',
    folio: '8000000185',
    fecha: '2026-09-12',
    hora: '11:40',
    user: 'Cristian Araya',
    description: 'Pallets pendientes de estiba física: Faltan registrar 6 posiciones en estiba de contenedor.',
    responsible: 'Cristian Araya (HE Servicios)',
    status: 'En revisión'
  },
  {
    id: 'alt-2',
    type: 'ERROR',
    priority: 'CRÍTICA',
    dispatchId: 'dsp-0007',
    correlativo: 'D.0007',
    clientId: 'cli-01',
    exporterId: 'exp-02',
    plantId: 'plt-sanfernando',
    instructivoNumber: 'HE-329',
    containerNumber: 'HLBU953573-3',
    folio: '8000000191',
    fecha: '2026-09-12',
    hora: '11:45',
    user: 'Sistema ZAFIRO',
    description: 'Temperatura en límite superior (2.0°C) registrada en pallet 8000000191. Requiere confirmación de pre-enfriado.',
    responsible: 'Gonzalo Morales / Supervisor Frío',
    status: 'Pendiente'
  },
  {
    id: 'alt-3',
    type: 'ALERTA',
    priority: 'INFORMACIÓN',
    dispatchId: 'dsp-0008',
    correlativo: 'D.0008',
    clientId: 'cli-01',
    exporterId: 'exp-01',
    plantId: 'plt-romeral',
    instructivoNumber: 'HE-335',
    containerNumber: 'MSKU401924-8',
    fecha: '2026-09-12',
    hora: '09:00',
    user: 'Sistema Calendario',
    description: 'Despacho programado para mañana 14:00 hrs. Transporte confirmado pendiente de arribo a planta.',
    responsible: 'Patricio Miranda (Transporte)',
    status: 'Pendiente'
  }
];

export const INITIAL_USERS: UserAccount[] = [
  {
    id: 'usr-admin',
    nombreCompleto: 'Administrador Zafiro',
    email: 'admin@zafiro.cl',
    rut: '15.334.821-2',
    telefono: '+56 9 7711 2233',
    empresa: 'ZAFIRO Logistic & Cargo',
    role: 'ADMIN',
    cargo: 'Administrador General de Sistema & Comex',
    status: 'APROBADO',
    createdAt: '2026-01-01T08:00:00Z',
    lastLogin: '2026-09-13T09:00:00Z'
  },
  {
    id: 'usr-1',
    nombreCompleto: 'Matías Alarcón',
    email: 'operaciones@zafiro.cl',
    rut: '16.429.815-K',
    telefono: '+56 9 8452 1930',
    empresa: 'ZAFIRO Logística & Servicios Terreno',
    role: 'PRESTADOR',
    cargo: 'Supervisor Líder de Despacho',
    authorizedPlantIds: ['plt-curico', 'plt-romeral', 'plt-sanfernando'],
    status: 'APROBADO',
    createdAt: '2026-01-10T08:00:00Z',
    lastLogin: '2026-09-12T11:30:00Z'
  },
  {
    id: 'usr-2',
    nombreCompleto: 'Camila Henríquez',
    email: 'terreno.curico@zafiro.cl',
    rut: '17.823.109-4',
    telefono: '+56 9 9123 4567',
    empresa: 'ZAFIRO Control Frigorífico Curicó',
    role: 'PRESTADOR',
    cargo: 'Operadora de Andén & Trazabilidad',
    plantId: 'plt-curico',
    authorizedPlantIds: ['plt-curico', 'plt-romeral'],
    status: 'APROBADO',
    createdAt: '2026-01-15T09:30:00Z',
    lastLogin: '2026-09-12T10:15:00Z'
  },
  {
    id: 'usr-3',
    nombreCompleto: 'Eduardo Concha',
    email: 'supervisor.maule@zafiro.cl',
    rut: '14.882.341-9',
    telefono: '+56 9 4321 0987',
    empresa: 'ZAFIRO Operaciones Maule',
    role: 'PRESTADOR',
    cargo: 'Supervisor Operativo de Terreno',
    plantId: 'plt-linares',
    authorizedPlantIds: ['plt-linares'],
    status: 'APROBADO',
    createdAt: '2026-02-01T08:00:00Z',
    lastLogin: '2026-09-12T09:00:00Z'
  },
  {
    id: 'usr-4',
    nombreCompleto: 'Patricio Miranda',
    email: 'pmiranda@romeralpacking.cl',
    rut: '15.612.980-1',
    telefono: '+56 9 7654 3210',
    empresa: 'ZAFIRO Terreno - Romeral',
    role: 'PRESTADOR',
    cargo: 'Controlador de Despacho Romeral',
    authorizedPlantIds: ['plt-romeral'],
    status: 'APROBADO',
    createdAt: '2026-02-15T08:00:00Z',
    lastLogin: '2026-09-12T08:30:00Z'
  },
  {
    id: 'usr-pending-1',
    nombreCompleto: 'Rodrigo Tapia Soto',
    email: 'rtapia@fruticolaelvalle.cl',
    rut: '16.782.910-3',
    telefono: '+56 9 6633 4455',
    empresa: 'Frutícola El Valle SpA',
    role: 'CLIENTE',
    cargo: 'Coordinador de Embarques',
    clientId: 'cli-01',
    exporterId: 'exp-01',
    plantId: 'plt-curico',
    status: 'PENDIENTE',
    createdAt: '2026-09-14T02:30:00Z'
  }
];
