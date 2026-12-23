/**
 * ZAFIRO GESTIÓN DE FRÍO - BATERÍA DE PRUEBAS UNITARIAS DE EXTRACCIÓN OCR
 * Test Suite determinista para verificar extracción inteligente de etiquetas de pallets de cerezas
 * Ejecutable mediante: npx tsx scripts/testPalletLabelOcr.ts
 */

import { OcrTextExtractor } from '../src/services/ocr/ocrTextExtractor';
import { PalletLabelOcrResult } from '../src/services/ocr/ocrTypes';

interface TestCase {
  name: string;
  input: string;
  expected: Partial<PalletLabelOcrResult> & {
    folioMustNotEqual?: string[];
  };
}

const testCases: TestCase[] = [
  {
    name: 'Caso 1: Etiqueta estándar completa de cerezas (Santina 3J 112 cajas, CBM1MSG, 5,00 KG, DARK, Folio 60047)',
    input: `ENCABEZADO:
CEREZAS / CHERRIES
VARIEDAD:
SANTINA
PRIMERA FILA:
CALIBRE / SIZE: 3J
N.º CAJAS / N.º BOXES: 112
PACKING / TYPE: CBM1MSG
NET WEIGHT: 5,00 KG
SEGUNDA FILA:
CAT / CAT: DARK
CÓDIGO PALLET / PALLET: 60047
CÓDIGO DE BARRAS: |||||||||||||||||`,
    expected: {
      especie: 'CEREZAS',
      variedad: 'SANTINA',
      calibre: '3J',
      numeroCajas: 112,
      codigoEmbalaje: 'CBM1MSG',
      pesoNeto: 5.00,
      unidadPeso: 'KG',
      categoriaColor: 'DARK',
      folioPallet: '60047',
      codigoBarras: null,
      folioMustNotEqual: ['112', '5', '5,00', '3J', 'CBM1MSG']
    }
  },
  {
    name: 'Caso 2: Conservación estricta de ceros a la izquierda (Folio 004523 como string)',
    input: `EXPORTADORA VALLE CENTRAL
CEREZAS
LAPINS
CALIBRE: 2JD
CAJAS: 160
PESO NETO: 2.5 KG
PACKING: C05
COLOR: D/M
PALLET: 004523`,
    expected: {
      especie: 'CEREZAS',
      variedad: 'LAPINS',
      calibre: '2JD',
      numeroCajas: 160,
      codigoEmbalaje: 'C05',
      pesoNeto: 2.5,
      folioPallet: '004523',
      folioMustNotEqual: ['160', '4523']
    }
  },
  {
    name: 'Caso 3: Número de cajas (112) ubicado al inicio y más visible que el folio (No confundir cajas con folio)',
    input: `112 CAJAS DE EXPORTACION
PESO: 5,00 KG
VARIEDAD: BING
CALIBRE: XL
COLOR: DARK
CÓDIGO PALLET: 98124`,
    expected: {
      variedad: 'BING',
      calibre: 'XL',
      numeroCajas: 112,
      pesoNeto: 5.00,
      folioPallet: '98124',
      folioMustNotEqual: ['112', '5', '5,00']
    }
  },
  {
    name: 'Caso 4: Peso neto decimal con coma (5,00 KG) y calibre múltiple',
    input: `CHERRIES
REGINA
SIZE: 4JD
BOXES: 80
NET WT: 5,00 KG
PACKING: CBM1
CAT: EXTRA
PALLET CODE: 071004`,
    expected: {
      especie: 'CEREZAS',
      variedad: 'REGINA',
      calibre: '4JD',
      numeroCajas: 80,
      pesoNeto: 5.00,
      unidadPeso: 'KG',
      folioPallet: '071004',
      folioMustNotEqual: ['80', '5', '5,00', '71004']
    }
  },
  {
    name: 'Caso 5: Etiqueta con campos ausentes y sin folio explícito (debe requerir revisión manual)',
    input: `CEREZAS SWEETHEART
CALIBRE J
CAJAS: 80
PESO: 2.5 KG`,
    expected: {
      especie: 'CEREZAS',
      variedad: 'SWEETHEART',
      calibre: 'J',
      numeroCajas: 80,
      pesoNeto: 2.5,
      folioPallet: null
    }
  },
  {
    name: 'Caso 6: Etiqueta con clave y valor en líneas separadas (CÓDIGO PALLET en línea 1, número en línea 2)',
    input: `CEREZAS
SANTINA
CALIBRE: 3J
N.º CAJAS: 160
PACKING: CBM1MSG
CÓDIGO PALLET
008129`,
    expected: {
      especie: 'CEREZAS',
      variedad: 'SANTINA',
      calibre: '3J',
      numeroCajas: 160,
      folioPallet: '008129',
      folioMustNotEqual: ['160', '8129']
    }
  },
  {
    name: 'Caso 7: Texto en minúsculas / ruidoso de impresora térmica',
    input: `cherries / cerezas
lapins
size 2jd
cajas: 140
packing type: cbm1msg
net weight: 5.00 kg
cat: dark
pallet: 60047`,
    expected: {
      especie: 'CEREZAS',
      variedad: 'LAPINS',
      calibre: '2JD',
      numeroCajas: 140,
      codigoEmbalaje: 'CBM1MSG',
      pesoNeto: 5.00,
      unidadPeso: 'KG',
      categoriaColor: 'DARK',
      folioPallet: '60047',
      folioMustNotEqual: ['140', '5']
    }
  },
  {
    name: 'Caso 8: Etiqueta real 65414 (Cerezas Lapins, Calibre J, 184 Cajas, CBM1MSG, 5.00 KG, MIX)',
    input: `CEREZAS / CHERRIES
VARIEDAD: LAPINS
CALIBRE / SIZE: J
N.º CAJAS / N.º BOXES: 184
PACKING / TYPE: CBM1MSG
NET WEIGHT: 5,00 KG
CAT / CAT: MIX
CÓDIGO PALLET / PALLET: 65414`,
    expected: {
      especie: 'CEREZAS',
      variedad: 'LAPINS',
      calibre: 'J',
      numeroCajas: 184,
      codigoEmbalaje: 'CBM1MSG',
      pesoNeto: 5.00,
      unidadPeso: 'KG',
      categoriaColor: 'MIX',
      folioPallet: '65414'
    }
  }
];

export function runPalletLabelOcrTests(): {
  total: number;
  passed: number;
  failed: number;
  results: Array<{ name: string; success: boolean; details: string[] }>;
} {
  let passed = 0;
  let failed = 0;
  const results: Array<{ name: string; success: boolean; details: string[] }> = [];

  console.log('===============================================================');
  console.log('ZAFIRO GESTIÓN DE FRÍO - TEST SUITE: EXTRACCIÓN OCR ETIQUETAS');
  console.log('===============================================================\n');

  for (const tc of testCases) {
    const extracted = OcrTextExtractor.extractPalletLabelData(tc.input);
    const errors: string[] = [];

    // Verificaciones
    if (tc.expected.especie !== undefined && extracted.especie !== tc.expected.especie) {
      errors.push(`Especie esperada "${tc.expected.especie}", obtenida: "${extracted.especie}"`);
    }

    if (tc.expected.variedad !== undefined && extracted.variedad !== tc.expected.variedad) {
      errors.push(`Variedad esperada "${tc.expected.variedad}", obtenida: "${extracted.variedad}"`);
    }

    if (tc.expected.calibre !== undefined && extracted.calibre !== tc.expected.calibre) {
      errors.push(`Calibre esperado "${tc.expected.calibre}", obtenido: "${extracted.calibre}"`);
    }

    if (tc.expected.numeroCajas !== undefined && extracted.numeroCajas !== tc.expected.numeroCajas) {
      errors.push(`N.º Cajas esperado ${tc.expected.numeroCajas}, obtenido: ${extracted.numeroCajas}`);
    }

    if (tc.expected.codigoEmbalaje !== undefined && extracted.codigoEmbalaje !== tc.expected.codigoEmbalaje) {
      errors.push(`Embalaje esperado "${tc.expected.codigoEmbalaje}", obtenido: "${extracted.codigoEmbalaje}"`);
    }

    if (tc.expected.pesoNeto !== undefined && extracted.pesoNeto !== tc.expected.pesoNeto) {
      errors.push(`Peso Neto esperado ${tc.expected.pesoNeto}, obtenido: ${extracted.pesoNeto}`);
    }

    if (tc.expected.unidadPeso !== undefined && extracted.unidadPeso !== tc.expected.unidadPeso) {
      errors.push(`Unidad Peso esperada "${tc.expected.unidadPeso}", obtenida: "${extracted.unidadPeso}"`);
    }

    if (tc.expected.categoriaColor !== undefined && extracted.categoriaColor !== tc.expected.categoriaColor) {
      errors.push(`Categoría/Color esperada "${tc.expected.categoriaColor}", obtenida: "${extracted.categoriaColor}"`);
    }

    if (tc.expected.folioPallet !== undefined && extracted.folioPallet !== tc.expected.folioPallet) {
      errors.push(`Folio Pallet esperado "${tc.expected.folioPallet}", obtenido: "${extracted.folioPallet}"`);
    }

    if (tc.expected.codigoBarras !== undefined && extracted.codigoBarras !== tc.expected.codigoBarras) {
      errors.push(`Código de barras esperado "${tc.expected.codigoBarras}", obtenido: "${extracted.codigoBarras}"`);
    }

    if (tc.expected.folioMustNotEqual) {
      for (const forbidden of tc.expected.folioMustNotEqual) {
        if (extracted.folioPallet === forbidden) {
          errors.push(`CONFUSIÓN CRÍTICA: Folio "${extracted.folioPallet}" coincide con valor prohibido "${forbidden}"`);
        }
      }
    }

    // Regla estricta: si folioPallet no es null, debe ser string
    if (extracted.folioPallet !== null && typeof extracted.folioPallet !== 'string') {
      errors.push(`Folio Pallet no es de tipo string: ${typeof extracted.folioPallet}`);
    }

    const isSuccess = errors.length === 0;
    if (isSuccess) {
      passed++;
      console.log(`✅ [PASS] ${tc.name}`);
      console.log(`   └─ Folio: "${extracted.folioPallet}" | Cajas: ${extracted.numeroCajas} | Peso: ${extracted.pesoNeto} ${extracted.unidadPeso || ''} | Variedad: ${extracted.variedad} | Calibre: ${extracted.calibre}`);
    } else {
      failed++;
      console.log(`❌ [FAIL] ${tc.name}`);
      errors.forEach(e => console.log(`   └─ ERROR: ${e}`));
    }

    results.push({
      name: tc.name,
      success: isSuccess,
      details: isSuccess ? ['Extracción 100% precisa'] : errors
    });
  }

  console.log('\n---------------------------------------------------------------');
  console.log(`RESUMEN: ${passed}/${testCases.length} Pruebas superadas (${Math.round((passed / testCases.length) * 100)}% de efectividad)`);
  console.log('---------------------------------------------------------------\n');

  return {
    total: testCases.length,
    passed,
    failed,
    results
  };
}

// Ejecutar si se llama directamente
if (process.argv[1]?.endsWith('testPalletLabelOcr.ts')) {
  const summary = runPalletLabelOcrTests();
  if (summary.failed > 0) {
    process.exit(1);
  }
}
