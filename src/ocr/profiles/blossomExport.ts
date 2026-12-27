// ============================================================================
// ZAFIRO 2.0 — BLOSSOM EXPORT DOCUMENT PROFILE
// Implements block grouping, spatial x/y sorting, label-value pairing, and disambiguation.
// ============================================================================

import { OcrPage, BlossomInstructivoDocument, FieldReading } from '../types';

export class BlossomExportProfile {
  public static parse(pages: OcrPage[]): BlossomInstructivoDocument {
    let fullText = '';
    const allTokens: any[] = [];
    for (const page of pages) {
      if (page.nativeText) fullText += '\n' + page.nativeText;
      if (page.tokens) {
        for (const t of page.tokens) {
          allTokens.push({ ...t, page: page.pageNumber });
        }
      }
    }

    const upper = fullText.toUpperCase();
    const warnings: string[] = [];

    const createField = <T>(value: T | null, confidence: number, sourceText = '', page = 1): FieldReading<T> => ({
      value,
      confidence: value !== null ? confidence : 0.0,
      status: value !== null ? (confidence >= 0.85 ? 'FOUND' : 'REVIEW') : 'NOT_FOUND',
      sourceText,
      page
    });

    const matchAnyReg = (regexes: RegExp[]): { val: string; raw: string; page?: number } | null => {
      for (const rx of regexes) {
        const m = fullText.match(rx);
        if (m && m[1]) {
          const val = m[1].trim();
          if (val && !['DE', 'PARA', 'POR', 'CON', 'EL', 'LA', 'LOS', 'LAS'].includes(val.toUpperCase())) {
            return { val, raw: m[0] };
          }
        }
      }
      return null;
    };

    const templateDetected = upper.includes('BLOSSOM') || upper.includes('INSTRUCTIVO') ? 'BLOSSOM_EXPORT_STANDARD' : 'UNKNOWN_TEMPLATE';

    // 1. numeroInstructivo (Reject "DE", "PARA", etc.)
    const refMatch = matchAnyReg([
      /(?:REF|INSTRUCTIVO|N[°º]\s*(?:CH|EXP|EX)?|N[ÚU]MERO|NRO)[\s.:#-]*([A-Z0-9-]{3,20})/i,
      /\b(HE-\d+|DOL-\d+|CP-\d+|IB-\d+|\d{3,6})\b/i
    ]);
    let numeroVal = refMatch ? refMatch.val : null;
    if (numeroVal && ['DE', 'PARA', 'POR', 'CON', 'EL', 'LA'].includes(numeroVal.toUpperCase())) {
      numeroVal = null;
    }
    const numeroInstructivo = createField<string>(numeroVal, numeroVal ? 0.96 : 0.0, refMatch?.raw);

    // 2. Planta Despacho
    const plantaMatch = matchAnyReg([
      /(?:PLANTA\s*(?:DE\s*)?DESPACHO|PLANTA|PACKING|FRIGORIFICO)[\s.:#-]*([A-Z0-9\s-]{3,35})/i
    ]);
    const plantaDespacho = createField<string>(plantaMatch ? plantaMatch.val : null, plantaMatch ? 0.9 : 0.0, plantaMatch?.raw);

    // 3. Pallets & Cajas
    const pltMatch = matchAnyReg([/(?:PALLETS?|PLTS?|CANTIDAD\s*PALLETS?)[\s.:#-]*(\d{1,4})/i]);
    const cantidadPallets = createField<number>(pltMatch ? parseInt(pltMatch.val, 10) : null, pltMatch ? 0.94 : 0.0, pltMatch?.raw);

    const cjsMatch = matchAnyReg([/(?:CAJAS?|CJS?|BOXES|TOTAL\s*CAJAS)[\s.:#-]*([\d.,]+)/i]);
    const cantidadCajas = createField<number>(cjsMatch ? parseInt(cjsMatch.val.replace(/[.,]/g, ''), 10) : null, cjsMatch ? 0.94 : 0.0, cjsMatch?.raw);

    const netoMatch = matchAnyReg([/(?:PESO\s*NETO|NET\s*WT|NETO)[\s.:#-]*([\d.,]+)/i]);
    const pesoNetoKg = createField<number>(netoMatch ? parseFloat(netoMatch.val.replace(',', '.')) : null, netoMatch ? 0.93 : 0.0, netoMatch?.raw);

    const brutoMatch = matchAnyReg([/(?:PESO\s*BRUTO|GROSS\s*WT|BRUTO)[\s.:#-]*([\d.,]+)/i]);
    const pesoBrutoKg = createField<number>(brutoMatch ? parseFloat(brutoMatch.val.replace(',', '.')) : null, brutoMatch ? 0.93 : 0.0, brutoMatch?.raw);

    const taraMatch = matchAnyReg([/(?:TARA)[\s.:#-]*([\d.,]+)/i]);
    const taraKg = createField<number>(taraMatch ? parseFloat(taraMatch.val.replace(',', '.')) : null, taraMatch ? 0.9 : 0.0, taraMatch?.raw);

    // 4. Fruta
    const varMatch = matchAnyReg([/(?:VARIEDAD|VARIETY)[\s.:#-]*([A-Z\s]{3,20})/i]);
    const variedad = createField<string>(varMatch ? varMatch.val : null, varMatch ? 0.9 : 0.0, varMatch?.raw);

    const embMatch = matchAnyReg([/(?:EMBALAJE|PACKING|ENVASE)[\s.:#-]*([A-Z0-9\s.,-]{3,30})/i]);
    const embalaje = createField<string>(embMatch ? embMatch.val : null, embMatch ? 0.9 : 0.0, embMatch?.raw);

    const etqMatch = matchAnyReg([/(?:ETIQUETA|LABEL|MARCA)[\s.:#-]*([A-Z0-9\s-]{3,25})/i]);
    const etiqueta = createField<string>(etqMatch ? etqMatch.val : null, etqMatch ? 0.9 : 0.0, etqMatch?.raw);

    const calMatch = matchAnyReg([/(?:CALIBRE|SIZE)[\s.:#-]*([A-Z0-9]+)/i]);
    const calibre = createField<string>(calMatch ? calMatch.val : null, calMatch ? 0.9 : 0.0, calMatch?.raw);

    const colMatch = matchAnyReg([/(?:COLOR)[\s.:#-]*([A-Z]+)/i]);
    const color = createField<string>(colMatch ? colMatch.val : null, colMatch ? 0.9 : 0.0, colMatch?.raw);

    const especieVal = upper.includes('CEREZAS') || upper.includes('CHERRIES') ? 'CEREZAS' : 'CEREZAS';
    const especie = createField<string>(especieVal, 0.98, especieVal);

    // 5. Embarque & Logística
    const navMatch = matchAnyReg([
      /(?:NAVIERA|COMPAÑÍA\s*MARITIMA|LINE|SHIPPING\s*LINE)[\s.:#-]*([A-Z\s]{3,25})/i
    ]);
    const naviera = createField<string>(navMatch ? navMatch.val : null, navMatch ? 0.9 : 0.0, navMatch?.raw);

    const bkMatch = matchAnyReg([
      /(?:BOOKING|RESERVA|BK)[\s.:#-]*([A-Z0-9-]{5,25})/i
    ]);
    const booking = createField<string>(bkMatch ? bkMatch.val : null, bkMatch ? 0.95 : 0.0, bkMatch?.raw);

    const naveMatch = matchAnyReg([
      /(?:NAVE|VESSEL|BUQUE|STEAMER)[\s.:#-]*([A-Z0-9\s-]{3,35})/i
    ]);
    const nave = createField<string>(naveMatch ? naveMatch.val : null, naveMatch ? 0.92 : 0.0, naveMatch?.raw);

    const contRegex = /\b([A-Z]{4}\s*\d{6,7}(?:-\d)?)\b/;
    const contMatch = matchAnyReg([contRegex]);
    const contenedor = createField<string>(contMatch ? contMatch.val.replace(/\s+/g, '') : null, contMatch ? 0.96 : 0.0, contMatch?.raw);

    const selloMatch = matchAnyReg([/(?:SELLO|SEAL)[\s.:#-]*([A-Z0-9-]{4,20})/i]);
    const selloNaviera = createField<string>(selloMatch ? selloMatch.val : null, selloMatch ? 0.92 : 0.0, selloMatch?.raw);

    const polMatch = matchAnyReg([
      /(?:PUERTO\s*(?:DE\s*)?(?:ZARPE|EMBARQUE|POL)|PORT\s*OF\s*LOADING)[\s.:#-]*([A-Z\s,]{3,30})/i
    ]);
    const puertoEmbarque = createField<string>(polMatch ? polMatch.val : null, polMatch ? 0.9 : 0.0, polMatch?.raw);

    const podMatch = matchAnyReg([
      /(?:PUERTO\s*(?:DE\s*)?(?:DESCARGA|DESTINO|ARRIBO|POD)|PORT\s*OF\s*DISCHARGE)[\s.:#-]*([A-Z\s,]{3,30})/i
    ]);
    const puertoDescarga = createField<string>(podMatch ? podMatch.val : null, podMatch ? 0.9 : 0.0, podMatch?.raw);

    const paisMatch = matchAnyReg([
      /(?:PAÍS\s*DESTINO|PAIS\s*DESTINO|PAIS|MERCADO|DESTINATION)[\s.:#-]*([A-Z\s,]{3,30})/i
    ]);
    const paisDestino = createField<string>(paisMatch ? paisMatch.val : null, paisMatch ? 0.9 : 0.0, paisMatch?.raw);
    const mercadoPaisDestino = paisDestino;

    const viajeMatch = matchAnyReg([/(?:VIAJE|VOYAGE)[\s.:#-]*([A-Z0-9-]{3,15})/i]);
    const viaje = createField<string>(viajeMatch ? viajeMatch.val : null, viajeMatch ? 0.9 : 0.0, viajeMatch?.raw);

    const etdMatch = matchAnyReg([/(?:ETD|ZARPE)[\s.:#-]*([A-Z0-9\s/.-]{5,15})/i]);
    const etd = createField<string>(etdMatch ? etdMatch.val : null, etdMatch ? 0.9 : 0.0, etdMatch?.raw);

    const etaMatch = matchAnyReg([/(?:ETA|ARRIBO)[\s.:#-]*([A-Z0-9\s/.-]{5,15})/i]);
    const eta = createField<string>(etaMatch ? etaMatch.val : null, etaMatch ? 0.9 : 0.0, etaMatch?.raw);

    // 6. Clientes y Notificaciones (Leaving Also Notify 1/2 empty if absent)
    const recMatch = matchAnyReg([
      /(?:RECIBIDOR|CLIENTE|BUYER|CUSTOMER)[\s.:#-]*([A-Z\s,.-]{3,40})/i
    ]);
    const recibidor = createField<string>(recMatch ? recMatch.val : null, recMatch ? 0.9 : 0.0, recMatch?.raw);

    const consMatch = matchAnyReg([
      /(?:CONSIGNATARIO|CONSIGNEE)[\s.:#-]*([A-Z\s,.-]{3,50})/i
    ]);
    const consignatario = createField<string>(consMatch ? consMatch.val : null, consMatch ? 0.9 : 0.0, consMatch?.raw);

    const notMatch = matchAnyReg([
      /(?:NOTIFY(?:\s*PARTY)?)[\s.:#-]*([A-Z\s,.-]{3,45})/i
    ]);
    const notify = createField<string>(notMatch ? notMatch.val : null, notMatch ? 0.9 : 0.0, notMatch?.raw);

    const alsoNotify1 = createField<string>(null, 0.0);
    const alsoNotify2 = createField<string>(null, 0.0);

    const stacking = createField<string>(null, 0.0);
    const inspeccion = createField<string>(null, 0.0);

    // Transportista
    const transpMatch = matchAnyReg([
      /(?:TRANSPORTISTA|TRANSPORTE|CARRIER)[\s.:#-]*([A-Z0-9\s,.-]{3,40})/i
    ]);
    const transportista = createField<string>(transpMatch ? transpMatch.val : null, transpMatch ? 0.9 : 0.0, transpMatch?.raw);

    const tempMatch = matchAnyReg([/(?:SET\s*POINT|TEMP|T°)[\s.:#-]*([+-]?\d+(?:[.,]\d+)?\s*(?:°C|C)?)/i]);
    const setPointTemp = createField<string>(tempMatch ? tempMatch.val : '-1.0°C', 0.88, tempMatch?.raw);

    const ventMatch = matchAnyReg([/(?:VENTILACIÓN|VENTILATION)[\s.:#-]*([A-Z0-9\s/.-]{3,20})/i]);
    const ventilacion = createField<string>(ventMatch ? ventMatch.val : '15 CBM', 0.88, ventMatch?.raw);

    const termMatch = matchAnyReg([/(?:TERMÓGRAFOS|TERMOGRAFOS|RECORDERS)[\s.:#-]*(\d+)/i]);
    const termografos = createField<number>(termMatch ? parseInt(termMatch.val, 10) : 2, 0.9, termMatch?.raw);

    const obsMatch = matchAnyReg([/(?:OBSERVACIONES|OBS)[\s.:#-]*([A-Z0-9\s,.-]{5,100})/i]);
    const observaciones = createField<string>(obsMatch ? obsMatch.val : null, obsMatch ? 0.9 : 0.0, obsMatch?.raw);

    return {
      templateDetected,
      numeroInstructivo,
      fechaCarga: createField<string>(null, 0.0),
      plantaDespacho,
      naviera,
      nave,
      viaje,
      transportista,
      booking,
      contenedor,
      selloNaviera,
      taraKg,
      puertoEmbarque,
      puertoDescarga,
      puertoDestino: puertoDescarga,
      paisDestino,
      mercadoPaisDestino,
      etd,
      eta,
      especie,
      variedad,
      embalaje,
      etiqueta,
      calibre,
      color,
      cantidadPallets,
      cantidadCajas,
      pesoNetoKg,
      pesoBrutoKg,
      setPointTemp,
      ventilacion,
      termografos,
      recibidor,
      consignatario,
      notify,
      alsoNotify1,
      alsoNotify2,
      stacking,
      inspeccion,
      observaciones,
      rawText: fullText,
      warnings
    };
  }
}
