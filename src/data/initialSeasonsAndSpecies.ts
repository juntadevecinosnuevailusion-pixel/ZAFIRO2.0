// ============================================================================
// ZAFIRO LOGISTIC & CARGO - SEED DATA: SEASONS & MULTI-SPECIES (FASE 4.1)
// “Logística y trazabilidad de fruta fresca”
// ============================================================================

import { SeasonCycle, Species, Variety, SeasonSpecies } from '../types';

// ----------------------------------------------------------------------------
// 1. SEASON CYCLES (Ciclos de Temporada)
// ----------------------------------------------------------------------------
export const INITIAL_SEASON_CYCLES: SeasonCycle[] = [
  {
    id: 'season-2026-2027',
    name: 'Temporada Fruta Fresca 2026-2027',
    seasonCode: '2026-2027',
    startDate: '2026-10-01',
    endDate: '2027-04-30',
    status: 'ACTIVA',
    clientId: 'cli-01',
    exporterId: 'exp-01',
    plantId: 'plt-curico',
    createdAt: '2026-09-01T00:00:00.000Z',
    updatedAt: '2026-09-01T00:00:00.000Z'
  },
  {
    id: 'season-2025-2026',
    name: 'Temporada Fruta Fresca 2025-2026',
    seasonCode: '2025-2026',
    startDate: '2025-10-01',
    endDate: '2026-04-30',
    status: 'CERRADA',
    clientId: 'cli-01',
    exporterId: 'exp-01',
    plantId: 'plt-curico',
    createdAt: '2025-09-01T00:00:00.000Z',
    updatedAt: '2026-05-01T00:00:00.000Z'
  },
  {
    id: 'season-2027-2028',
    name: 'Temporada Fruta Fresca 2027-2028 (Planificación)',
    seasonCode: '2027-2028',
    startDate: '2027-10-01',
    endDate: '2028-04-30',
    status: 'PLANIFICADA',
    clientId: 'cli-01',
    exporterId: 'exp-01',
    plantId: 'plt-curico',
    createdAt: '2026-09-10T00:00:00.000Z',
    updatedAt: '2026-09-10T00:00:00.000Z'
  }
];

// ----------------------------------------------------------------------------
// 2. SPECIES CATALOG (Catálogo Maestro de Especies)
// ----------------------------------------------------------------------------
export const INITIAL_SPECIES: Species[] = [
  {
    id: 'spc-cereza',
    name: 'Cereza',
    commonName: 'Cerezas Frescas',
    scientificName: 'Prunus avium',
    code: 'CER',
    active: true,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z'
  },
  {
    id: 'spc-arandano',
    name: 'Arándano',
    commonName: 'Arándanos Frescos',
    scientificName: 'Vaccinium corymbosum',
    code: 'ARA',
    active: true,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z'
  },
  {
    id: 'spc-uva',
    name: 'Uva de Mesa',
    commonName: 'Uva de Mesa',
    scientificName: 'Vitis vinifera',
    code: 'UVA',
    active: true,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z'
  },
  {
    id: 'spc-kiwi',
    name: 'Kiwi',
    commonName: 'Kiwi Fresco',
    scientificName: 'Actinidia deliciosa',
    code: 'KWI',
    active: true,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z'
  },
  {
    id: 'spc-manzana',
    name: 'Manzana',
    commonName: 'Manzana Fresca',
    scientificName: 'Malus domestica',
    code: 'MAN',
    active: true,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z'
  },
  {
    id: 'spc-nectarin',
    name: 'Nectarín',
    commonName: 'Nectarines',
    scientificName: 'Prunus persica var. nucipersica',
    code: 'NEC',
    active: true,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z'
  },
  {
    id: 'spc-ciruela',
    name: 'Ciruela',
    commonName: 'Ciruelas Frescas',
    scientificName: 'Prunus domestica',
    code: 'CIR',
    active: true,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z'
  },
  {
    id: 'spc-pera',
    name: 'Pera',
    commonName: 'Pera Fresca',
    scientificName: 'Pyrus communis',
    code: 'PER',
    active: true,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z'
  },
  {
    id: 'spc-durazno',
    name: 'Durazno',
    commonName: 'Durazno Fresco',
    scientificName: 'Prunus persica',
    code: 'DUR',
    active: true,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z'
  }
];

// ----------------------------------------------------------------------------
// 3. VARIETIES (Variedades por Especie)
// ----------------------------------------------------------------------------
export const INITIAL_VARIETIES: Variety[] = [
  // CEREZA
  { id: 'var-lapins', speciesId: 'spc-cereza', name: 'Lapins', code: 'LAP', active: true },
  { id: 'var-santina', speciesId: 'spc-cereza', name: 'Santina', code: 'SAN', active: true },
  { id: 'var-regina', speciesId: 'spc-cereza', name: 'Regina', code: 'REG', active: true },
  { id: 'var-sweetheart', speciesId: 'spc-cereza', name: 'Sweetheart', code: 'SWH', active: true },
  { id: 'var-bing', speciesId: 'spc-cereza', name: 'Bing', code: 'BIN', active: true },
  { id: 'var-kordia', speciesId: 'spc-cereza', name: 'Kordia', code: 'KOR', active: true },

  // ARÁNDANO
  { id: 'var-ventura', speciesId: 'spc-arandano', name: 'Ventura', code: 'VEN', active: true },
  { id: 'var-sekoya', speciesId: 'spc-arandano', name: 'Sekoya Pop', code: 'SEK', active: true },
  { id: 'var-emerald', speciesId: 'spc-arandano', name: 'Emerald', code: 'EME', active: true },
  { id: 'var-duke', speciesId: 'spc-arandano', name: 'Duke', code: 'DUK', active: true },
  { id: 'var-legacy', speciesId: 'spc-arandano', name: 'Legacy', code: 'LEG', active: true },

  // UVA DE MESA
  { id: 'var-sweet-celebration', speciesId: 'spc-uva', name: 'Sweet Celebration', code: 'SWC', active: true },
  { id: 'var-autumn-crisp', speciesId: 'spc-uva', name: 'Autumn Crisp', code: 'ATC', active: true },
  { id: 'var-thompson', speciesId: 'spc-uva', name: 'Thompson Seedless', code: 'TMS', active: true },
  { id: 'var-crimson', speciesId: 'spc-uva', name: 'Crimson Seedless', code: 'CRM', active: true },
  { id: 'var-red-globe', speciesId: 'spc-uva', name: 'Red Globe', code: 'RDG', active: true },

  // KIWI
  { id: 'var-hayward', speciesId: 'spc-kiwi', name: 'Hayward', code: 'HAY', active: true },
  { id: 'var-dori', speciesId: 'spc-kiwi', name: 'Dori (Amarillo)', code: 'DOR', active: true },

  // MANZANA
  { id: 'var-gala', speciesId: 'spc-manzana', name: 'Royal Gala', code: 'RGL', active: true },
  { id: 'var-fuji', speciesId: 'spc-manzana', name: 'Fuji Raku Raku', code: 'FUJ', active: true },
  { id: 'var-pink-lady', speciesId: 'spc-manzana', name: 'Cripps Pink (Pink Lady)', code: 'PNK', active: true },
  { id: 'var-granny', speciesId: 'spc-manzana', name: 'Granny Smith', code: 'GRS', active: true },

  // NECTARÍN
  { id: 'var-arctic-snow', speciesId: 'spc-nectarin', name: 'Arctic Snow', code: 'ASN', active: true },
  { id: 'var-bright-pearl', speciesId: 'spc-nectarin', name: 'Bright Pearl', code: 'BPR', active: true }
];

// ----------------------------------------------------------------------------
// 4. SEASON-SPECIES MAPPINGS (Especies habilitadas por ciclo)
// ----------------------------------------------------------------------------
export const INITIAL_SEASON_SPECIES: SeasonSpecies[] = [
  // 2026-2027
  { id: 'ss-2627-cer', seasonCycleId: 'season-2026-2027', speciesId: 'spc-cereza', active: true, startDate: '2026-10-15', endDate: '2027-02-15' },
  { id: 'ss-2627-ara', seasonCycleId: 'season-2026-2027', speciesId: 'spc-arandano', active: true, startDate: '2026-11-01', endDate: '2027-03-15' },
  { id: 'ss-2627-uva', seasonCycleId: 'season-2026-2027', speciesId: 'spc-uva', active: true, startDate: '2026-12-15', endDate: '2027-04-30' },
  { id: 'ss-2627-kwi', seasonCycleId: 'season-2026-2027', speciesId: 'spc-kiwi', active: true, startDate: '2027-03-01', endDate: '2027-05-30' },
  { id: 'ss-2627-man', seasonCycleId: 'season-2026-2027', speciesId: 'spc-manzana', active: true, startDate: '2027-02-15', endDate: '2027-05-15' },
  { id: 'ss-2627-nec', seasonCycleId: 'season-2026-2027', speciesId: 'spc-nectarin', active: true, startDate: '2026-11-20', endDate: '2027-02-28' },

  // 2025-2026 (Cerrada)
  { id: 'ss-2526-cer', seasonCycleId: 'season-2025-2026', speciesId: 'spc-cereza', active: false },
  { id: 'ss-2526-ara', seasonCycleId: 'season-2025-2026', speciesId: 'spc-arandano', active: false },
  { id: 'ss-2526-uva', seasonCycleId: 'season-2025-2026', speciesId: 'spc-uva', active: false }
];
