// ============================================================================
// ZAFIRO LOGISTIC & CARGO - SEASON & MULTI-SPECIES BUSINESS SERVICE (FASE 4.1)
// “Logística y trazabilidad de fruta fresca”
// ============================================================================

import {
  SeasonCycle,
  Species,
  Variety,
  SeasonSpecies,
  Dispatch
} from '../../types';
import {
  seasonCycleRepository,
  speciesRepository,
  varietyRepository,
  seasonSpeciesRepository
} from '../../repositories';

export interface SpeciesVolumeItem {
  speciesId: string;
  name: string;
  code: string;
  palletsCount: number;
  boxesCount: number;
  percentage: number;
}

export interface DispatchSpeciesSummary {
  isMixed: boolean;
  primarySpeciesName: string;
  primaryVarietyName?: string;
  speciesNames: string[];
  varietiesNames: string[];
  badgeText: string;
}

export class SeasonService {
  private static instance: SeasonService;

  private constructor() {}

  public static getInstance(): SeasonService {
    if (!SeasonService.instance) {
      SeasonService.instance = new SeasonService();
    }
    return SeasonService.instance;
  }

  // --------------------------------------------------------------------------
  // 1. DATA ACCESS
  // --------------------------------------------------------------------------
  public async getSeasons(): Promise<SeasonCycle[]> {
    return seasonCycleRepository.getAll();
  }

  public async getActiveSeason(): Promise<SeasonCycle | null> {
    return seasonCycleRepository.getActive();
  }

  public async getSpecies(): Promise<Species[]> {
    return speciesRepository.getAll();
  }

  public async getVarieties(): Promise<Variety[]> {
    return varietyRepository.getAll();
  }

  public async getVarietiesBySpecies(speciesId: string): Promise<Variety[]> {
    return varietyRepository.getBySpeciesId(speciesId);
  }

  public async getSeasonSpecies(): Promise<SeasonSpecies[]> {
    return seasonSpeciesRepository.getAll();
  }

  // --------------------------------------------------------------------------
  // 2. DISPATCH SPECIES RESOLUTION & MIXED LOAD DETECTION
  // --------------------------------------------------------------------------

  /**
   * Analyzes a dispatch to determine if it carries a single species or a mixed multi-species load.
   */
  public resolveDispatchSpecies(
    dispatch: Dispatch,
    allSpecies: Species[],
    allVarieties: Variety[]
  ): DispatchSpeciesSummary {
    const pallets = dispatch.pallets || [];

    // Collect distinct species names
    const speciesSet = new Set<string>();
    const varietiesSet = new Set<string>();

    for (const p of pallets) {
      if (p.speciesId) {
        const found = allSpecies.find(s => s.id === p.speciesId);
        if (found) speciesSet.add(found.name);
      } else if (p.especie && p.especie.trim()) {
        speciesSet.add(p.especie.trim());
      }

      if (p.varietyId) {
        const foundVar = allVarieties.find(v => v.id === p.varietyId);
        if (foundVar) varietiesSet.add(foundVar.name);
      } else if (p.variedad && p.variedad.trim()) {
        varietiesSet.add(p.variedad.trim());
      }
    }

    // If pallet list is empty, fallback to dispatch level declarations
    if (speciesSet.size === 0) {
      if (dispatch.speciesId) {
        const found = allSpecies.find(s => s.id === dispatch.speciesId);
        if (found) speciesSet.add(found.name);
      } else if (dispatch.speciesName) {
        speciesSet.add(dispatch.speciesName);
      }
    }

    if (varietiesSet.size === 0) {
      if (dispatch.varietyId) {
        const foundVar = allVarieties.find(v => v.id === dispatch.varietyId);
        if (foundVar) varietiesSet.add(foundVar.name);
      } else if (dispatch.varietyName) {
        varietiesSet.add(dispatch.varietyName);
      }
    }

    const speciesNames = Array.from(speciesSet);
    const varietiesNames = Array.from(varietiesSet);
    const isMixed = dispatch.isMixedLoad === true || speciesNames.length > 1;

    if (speciesNames.length === 0) {
      return {
        isMixed: false,
        primarySpeciesName: 'Cereza', // Natural default for heritage dispatches
        primaryVarietyName: dispatch.varietyName || 'Lapins',
        speciesNames: ['Cereza'],
        varietiesNames: varietiesNames.length > 0 ? varietiesNames : ['Lapins'],
        badgeText: 'Cereza'
      };
    }

    if (isMixed) {
      return {
        isMixed: true,
        primarySpeciesName: speciesNames.join(' + '),
        primaryVarietyName: varietiesNames.join(', '),
        speciesNames,
        varietiesNames,
        badgeText: `Carga Mixta (${speciesNames.join(', ')})`
      };
    }

    const primarySpecies = speciesNames[0];
    const primaryVariety = varietiesNames[0] || dispatch.varietyName || '';
    return {
      isMixed: false,
      primarySpeciesName: primarySpecies,
      primaryVarietyName: primaryVariety,
      speciesNames,
      varietiesNames,
      badgeText: primaryVariety ? `${primarySpecies} (${primaryVariety})` : primarySpecies
    };
  }

  // --------------------------------------------------------------------------
  // 3. MULTI-SPECIES VOLUME BREAKDOWN
  // --------------------------------------------------------------------------

  /**
   * Computes pallet and box counts grouped by species across a set of dispatches.
   */
  public calculateSpeciesBreakdown(
    dispatches: Dispatch[],
    allSpecies: Species[]
  ): SpeciesVolumeItem[] {
    const tally: Record<string, { pallets: number; boxes: number }> = {};

    let totalPallets = 0;

    for (const d of dispatches) {
      const pallets = d.pallets || [];
      if (pallets.length > 0) {
        for (const p of pallets) {
          let spId = p.speciesId;
          if (!spId && p.especie) {
            const found = allSpecies.find(
              s => s.name.toLowerCase() === p.especie.toLowerCase() || s.code.toLowerCase() === p.especie.toLowerCase()
            );
            if (found) spId = found.id;
          }
          if (!spId) spId = d.speciesId || 'spc-cereza';

          if (!tally[spId]) tally[spId] = { pallets: 0, boxes: 0 };
          tally[spId].pallets += 1;
          tally[spId].boxes += Number(p.cajas) || 0;
          totalPallets += 1;
        }
      } else {
        const spId = d.speciesId || 'spc-cereza';
        if (!tally[spId]) tally[spId] = { pallets: 0, boxes: 0 };
        tally[spId].pallets += Number(d.palletsCount) || 0;
        tally[spId].boxes += Number(d.totalBoxes) || 0;
        totalPallets += Number(d.palletsCount) || 0;
      }
    }

    const result: SpeciesVolumeItem[] = [];

    for (const sp of allSpecies) {
      const data = tally[sp.id] || { pallets: 0, boxes: 0 };
      if (data.pallets > 0) {
        result.push({
          speciesId: sp.id,
          name: sp.name,
          code: sp.code,
          palletsCount: data.pallets,
          boxesCount: data.boxes,
          percentage: totalPallets > 0 ? Math.round((data.pallets / totalPallets) * 100) : 0
        });
      }
    }

    // Sort by pallets descending
    return result.sort((a, b) => b.palletsCount - a.palletsCount);
  }

  // --------------------------------------------------------------------------
  // 4. FILTER DISPATCHES BY SEASON AND SPECIES
  // --------------------------------------------------------------------------

  /**
   * Filters dispatches respecting both season cycle and species selection.
   */
  public filterDispatches(
    dispatches: Dispatch[],
    seasonCycleId: string | 'ALL',
    speciesId: string | 'ALL',
    allSpecies: Species[]
  ): Dispatch[] {
    return dispatches.filter(d => {
      // 1. Season Filter
      if (seasonCycleId && seasonCycleId !== 'ALL') {
        // If dispatch doesn't have seasonCycleId, fallback to active season if year matches or allow if default
        if (d.seasonCycleId) {
          if (d.seasonCycleId !== seasonCycleId) return false;
        } else {
          // If unassigned, only show if selected is active 2026-2027 or 2025-2026 based on dispatch date/correlativo
          if (seasonCycleId !== 'season-2026-2027') return false;
        }
      }

      // 2. Species Filter
      if (speciesId && speciesId !== 'ALL') {
        const targetSpecies = allSpecies.find(s => s.id === speciesId);
        const targetName = targetSpecies ? targetSpecies.name.toLowerCase() : '';
        const targetCode = targetSpecies ? targetSpecies.code.toLowerCase() : '';

        // Check if dispatch primary species matches
        if (d.speciesId === speciesId) return true;

        // Check if any pallet matches
        const pallets = d.pallets || [];
        const hasPalletMatch = pallets.some(p => {
          if (p.speciesId === speciesId) return true;
          if (p.especie) {
            const esp = p.especie.toLowerCase();
            return esp === targetName || esp === targetCode;
          }
          return false;
        });

        if (hasPalletMatch) return true;

        // If no pallets and dispatch.speciesName matches
        if (d.speciesName && d.speciesName.toLowerCase() === targetName) {
          return true;
        }

        // If dispatch has no species declared at all, default to cereza
        if (!d.speciesId && !d.speciesName && pallets.length === 0 && speciesId === 'spc-cereza') {
          return true;
        }

        return false;
      }

      return true;
    });
  }
}

export const seasonService = SeasonService.getInstance();
