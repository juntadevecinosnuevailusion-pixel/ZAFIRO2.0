/**
 * Normaliza nombres de empresas/exportadoras a formato Título (Title Case).
 * Convierte textos en mayúsculas cerradas (ej. "EXPORTADORA SAN FRANCISCO S.A.")
 * a formato legible (ej. "Exportadora San Francisco S.A."), respetando acrónimos
 * legales chilenos e internacionales (S.A., SpA, Ltda., EIRL, etc.) y preposiciones.
 */
export function formatExporterName(name?: string): string {
  if (!name) return '-';

  const trimmed = name.trim();

  // Mapeos canónicos de alta precisión para las exportadoras del sistema
  const knownMappings: Record<string, string> = {
    'HUAQUEN EXPORT SPA': 'Huaquén Export SpA',
    'HUAQUÉN EXPORT SPA': 'Huaquén Export SpA',
    'EXPORTADORA SAN FRANCISCO S.A.': 'Exportadora San Francisco S.A.',
    'EXPORTADORA SAN FRANCISCO SA': 'Exportadora San Francisco S.A.',
    'MAULE PREMIUM CHERRIES LTDA.': 'Maule Premium Cherries Ltda.',
    'MAULE PREMIUM CHERRIES LTDA': 'Maule Premium Cherries Ltda.',
    'FRUTAS DEL VALLE S.A.': 'Frutas del Valle S.A.',
    'FRUTAS DEL VALLE SA': 'Frutas del Valle S.A.',
    'AGROEXPORTADORA DEL MAULE LTDA.': 'Agroexportadora del Maule Ltda.',
    'AGROEXPORTADORA DEL MAULE LTDA': 'Agroexportadora del Maule Ltda.'
  };

  if (knownMappings[trimmed]) {
    return knownMappings[trimmed];
  }

  // Si ya tiene caracteres en minúsculas y no es estrictamente MAYÚSCULAS CERRADAS, devolverlo
  const isAllUpper = trimmed === trimmed.toUpperCase() && /[A-Z]/.test(trimmed);
  if (!isAllUpper) {
    return trimmed;
  }

  const lowercaseWords = new Set(['de', 'del', 'la', 'las', 'el', 'los', 'y', 'en', 'e', 'para', 'por']);
  const specialSuffixes: Record<string, string> = {
    'sa': 'S.A.',
    's.a.': 'S.A.',
    'spa': 'SpA',
    's.p.a.': 'SpA',
    'ltda': 'Ltda.',
    'ltda.': 'Ltda.',
    'eirl': 'E.I.R.L.',
    'e.i.r.l.': 'E.I.R.L.',
    'inc': 'Inc.',
    'inc.': 'Inc.',
    'ltd': 'Ltd.',
    'ltd.': 'Ltd.',
    'co': 'Co.',
    'co.': 'Co.'
  };

  const words = trimmed.toLowerCase().split(/\s+/);
  return words
    .map((word, idx) => {
      const clean = word.replace(/[.,]/g, '').toLowerCase();
      const rawLower = word.toLowerCase();

      if (specialSuffixes[rawLower]) return specialSuffixes[rawLower];
      if (specialSuffixes[clean]) return specialSuffixes[clean];

      if (idx > 0 && lowercaseWords.has(rawLower)) {
        return rawLower;
      }

      return word.charAt(0).toUpperCase() + word.slice(1);
    })
    .join(' ');
}
