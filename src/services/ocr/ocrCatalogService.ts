// ============================================================================
// ZAFIRO LOGISTIC & CARGO - OCR CATALOG SERVICE (FASE 5)
// “Validación y sugerencias contra catálogos operacionales de fruta fresca”
// ============================================================================

export interface CatalogMatchSuggestion {
  originalText: string;
  matchedValue: string;
  label: string;
  similarityScore: number;
  catalogCategory: 'ESPECIE' | 'VARIEDAD' | 'PUERTO' | 'NAVIERA' | 'MERCADO' | 'CONSIGNATARIO' | 'EMPRESA_TRANSPORTE';
}

export const CATALOG_SPECIES = [
  'CEREZA',
  'ARÁNDANO',
  'UVA DE MESA',
  'KIWI',
  'MANZANA',
  'PERA',
  'CIRUELA',
  'NECTARÍN',
  'DURAZNO',
  'PALTA',
  'CÍTRICOS'
];

export const CATALOG_VARIETIES: Record<string, string[]> = {
  CEREZA: [
    'LAPINS',
    'SANTINA',
    'REGINA',
    'BING',
    'SWEET HEART',
    'KORDIA',
    'SKEENA',
    'RAINIER',
    'ROYAL DAWN',
    'BROOKS',
    'CHEWAN'
  ],
  ARÁNDANO: [
    'DUKE',
    'LEGACY',
    'BLUECROP',
    'VENTURA',
    'BILOXI',
    'EMERALD',
    'BRIGITTA',
    'STAR',
    'TOPPING'
  ],
  'UVA DE MESA': [
    'SWEET GLOBE',
    'AUTUMNCRISP',
    'CRIMSON SEEDLESS',
    'FLAME SEEDLESS',
    'THOMPSON SEEDLESS',
    'SCARLOTTA',
    'COTTON CANDY',
    'ALLISON',
    'RED GLOBE',
    'TIMPSON'
  ],
  KIWI: [
    'HAYWARD',
    'DORI',
    'JINTAO',
    'ZESPRI GOLD',
    'BO-ERICA'
  ],
  MANZANA: [
    'ROYAL GALA',
    'GRANNY SMITH',
    'FUJI',
    'PINK LADY',
    'CRIPPS PINK',
    'RED DELICIOUS'
  ],
  PERA: [
    "PACKHAM'S TRIUMPH",
    'ABATE FETEL',
    "D'ANJOU",
    'FORELLE',
    'BARTLETT'
  ],
  CIRUELA: [
    'ANGELENO',
    'LARRY ANN',
    'BLACK AMBER',
    'FORTUNE',
    'RED BEAUT'
  ],
  NECTARÍN: [
    'AUGUST RED',
    'MAGIQUE',
    'ZEE GLO',
    'SWEET GIANTS',
    'BRITE PEARL'
  ]
};

export const CATALOG_PORTS = [
  'SAN ANTONIO, CHILE',
  'VALPARAÍSO, CHILE',
  'CORONEL, CHILE',
  'SAN VICENTE, CHILE',
  'COQUIMBO, CHILE',
  'AEROPUERTO SCL (SANTIAGO), CHILE',
  'SHANGHAI, CHINA',
  'HONG KONG, CHINA',
  'SHEKOU, CHINA',
  'NANSHA, CHINA',
  'GUANGZHOU, CHINA',
  'SHENZHEN, CHINA',
  'BUSAN, KOREA',
  'YOKOHAMA, JAPÓN',
  'ROTTERDAM, PAÍSES BAJOS',
  'HAMBURGO, ALEMANIA',
  'ALGECIRAS, ESPAÑA',
  'AMBERES, BÉLGICA',
  'PHILADELPHIA, USA',
  'LONG BEACH, USA',
  'LOS ANGELES, USA',
  'MIAMI, USA',
  'SANTOS, BRASIL',
  'CALLAO, PERÚ'
];

export const CATALOG_SHIPPING_LINES = [
  'HAPAG-LLOYD',
  'CMA CGM',
  'MAERSK',
  'MSC',
  'ONE (OCEAN NETWORK EXPRESS)',
  'COSCO SHIPPING',
  'EVERGREEN',
  'ZIM',
  'YANG MING',
  'SEALAND'
];

export const CATALOG_MARKETS = [
  'CHINA / ASIA',
  'ESTADOS UNIDOS / CANADÁ',
  'EUROPA',
  'LATINOAMÉRICA',
  'MEDIO ORIENTE',
  'REINO UNIDO'
];

export const CATALOG_TRANSPORTE = [
  'TRANSPORTES TRANSFRIO SPA',
  'LOGÍSTICA AGROCARGO CHILE S.A.',
  'FRIGOEXPRESS DEL SUR',
  'TRANSPORTES RUTA DEL MAIPO LTDA.',
  'TRANSPORTE REEFER PACÍFICO',
  'CARGO LOGISTICS CHILE'
];

// ----------------------------------------------------------------------------
// FUZZY MATCHING HELPER (Levenshtein Distance)
// ----------------------------------------------------------------------------

function levenshteinDistance(s1: string, s2: string): number {
  const m = s1.length;
  const n = s2.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));

  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = s1[i - 1].toUpperCase() === s2[j - 1].toUpperCase() ? 0 : 1;
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1, // deletion
        dp[i][j - 1] + 1, // insertion
        dp[i - 1][j - 1] + cost // substitution
      );
    }
  }

  return dp[m][n];
}

export function calculateSimilarity(s1: string, s2: string): number {
  if (!s1 || !s2) return 0;
  const clean1 = s1.trim().toUpperCase();
  const clean2 = s2.trim().toUpperCase();
  if (clean1 === clean2) return 1.0;

  const maxLength = Math.max(clean1.length, clean2.length);
  if (maxLength === 0) return 1.0;

  const distance = levenshteinDistance(clean1, clean2);
  return Math.max(0, 1 - distance / maxLength);
}

// ----------------------------------------------------------------------------
// CATALOG SERVICE
// ----------------------------------------------------------------------------

export const ocrCatalogService = {
  /**
   * Finds the best match in a list. Returns suggestion if score >= threshold (default 0.70).
   * Does NOT alter the value silently.
   */
  findBestMatch(
    query: string,
    candidates: string[],
    category: CatalogMatchSuggestion['catalogCategory'],
    threshold = 0.65
  ): CatalogMatchSuggestion | null {
    if (!query || !query.trim()) return null;
    const cleanQuery = query.trim().toUpperCase();

    let bestScore = 0;
    let bestValue = '';

    for (const item of candidates) {
      const cleanItem = item.trim().toUpperCase();
      // Exact match
      if (cleanQuery === cleanItem) {
        return {
          originalText: query,
          matchedValue: item,
          label: item,
          similarityScore: 1.0,
          catalogCategory: category
        };
      }

      // Contains substring bonus
      if (cleanItem.includes(cleanQuery) || cleanQuery.includes(cleanItem)) {
        const score = 0.88;
        if (score > bestScore) {
          bestScore = score;
          bestValue = item;
        }
      }

      const score = calculateSimilarity(cleanQuery, cleanItem);
      if (score > bestScore) {
        bestScore = score;
        bestValue = item;
      }
    }

    if (bestScore >= threshold) {
      return {
        originalText: query,
        matchedValue: bestValue,
        label: bestValue,
        similarityScore: Number(bestScore.toFixed(2)),
        catalogCategory: category
      };
    }

    return null;
  },

  /**
   * Matches species against official agricultural list.
   */
  matchSpecies(query: string): CatalogMatchSuggestion | null {
    return this.findBestMatch(query, CATALOG_SPECIES, 'ESPECIE');
  },

  /**
   * Matches variety optionally scoped to species.
   */
  matchVariety(query: string, speciesName?: string): CatalogMatchSuggestion | null {
    let candidateList: string[] = [];

    if (speciesName) {
      const normalizedSpecies = speciesName.trim().toUpperCase();
      const matchedKey = Object.keys(CATALOG_VARIETIES).find(k => k === normalizedSpecies || normalizedSpecies.includes(k));
      if (matchedKey) {
        candidateList = CATALOG_VARIETIES[matchedKey];
      }
    }

    if (candidateList.length === 0) {
      // Aggregate all varieties
      candidateList = Object.values(CATALOG_VARIETIES).flat();
    }

    return this.findBestMatch(query, candidateList, 'VARIEDAD');
  },

  /**
   * Matches port.
   */
  matchPort(query: string): CatalogMatchSuggestion | null {
    return this.findBestMatch(query, CATALOG_PORTS, 'PUERTO');
  },

  /**
   * Matches shipping line.
   */
  matchShippingLine(query: string): CatalogMatchSuggestion | null {
    return this.findBestMatch(query, CATALOG_SHIPPING_LINES, 'NAVIERA');
  },

  /**
   * Resolves field aliases according to client / plant standards.
   * E.g. "Buyer", "Consignee", "Importador" -> "consignatario"
   */
  resolveFieldAlias(rawLabel: string): string {
    const clean = rawLabel.trim().toLowerCase();
    const aliasMap: Record<string, string> = {
      buyer: 'consignatario',
      consignee: 'consignatario',
      importador: 'consignatario',
      cliente: 'consignatario',
      shipper: 'exportadora',
      exporter: 'exportadora',
      vessel: 'nave',
      barco: 'nave',
      carrier: 'naviera',
      shipping_line: 'naviera',
      pod: 'puertoArribo',
      port_of_discharge: 'puertoArribo',
      pol: 'puertoZarpe',
      port_of_loading: 'puertoZarpe',
      truck: 'patenteCamion',
      trailer: 'patenteCarro',
      driver: 'nombreConductor',
      boxes: 'cajas',
      box_count: 'cajas'
    };

    return aliasMap[clean] || rawLabel;
  }
};
