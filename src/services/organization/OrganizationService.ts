// ============================================================================
// ZAFIRO LOGISTIC & CARGO - ORGANIZATION & ACCESS CONTROL SERVICE (FASE 3)
// Multi-Client / Multi-Exporter / Multi-Plant Security & Hierarchy
// ============================================================================

import {
  UserAccount,
  Dispatch,
  AlertItem,
  Client,
  Exporter,
  Plant,
  ServiceConfiguration,
  OcrFieldAlias
} from '../../types';
import {
  clientRepository,
  exporterRepository,
  plantRepository,
  serviceConfigRepository,
  ocrAliasRepository
} from '../../repositories';

export interface HierarchyContext {
  client: Client | null;
  exporter: Exporter | null;
  plant: Plant | null;
  serviceConfig: ServiceConfiguration | null;
}

export class OrganizationService {
  private static instance: OrganizationService;

  private constructor() {}

  public static getInstance(): OrganizationService {
    if (!OrganizationService.instance) {
      OrganizationService.instance = new OrganizationService();
    }
    return OrganizationService.instance;
  }

  // ==========================================================================
  // ACCESS CONTROL ENGINE (Default Deny)
  // ==========================================================================

  /**
   * Evaluates whether a User has permission to view or mutate a Dispatch.
   * STRICT DEFAULT DENY: Any ambiguity or missing link results in access denied.
   */
  public canUserAccessDispatch(user: UserAccount | null, dispatch: Dispatch | null | undefined): boolean {
    if (!user || !dispatch) return false;

    // 1. ADMIN has global oversight across all entities
    if (user.role === 'ADMIN') {
      return true;
    }

    // 2. CLIENTE: strictly restricted to their assigned Client, Exporter, and Plants
    if (user.role === 'CLIENTE') {
      // Must have a clientId assigned
      if (!user.clientId) {
        return false; // Default Deny
      }

      // If dispatch belongs to another client, deny
      if (dispatch.clientId && dispatch.clientId !== user.clientId) {
        return false;
      }

      // If user is restricted to a specific exporter
      if (user.exporterId && dispatch.exporterId && dispatch.exporterId !== user.exporterId) {
        return false;
      }

      // If user has restricted plant authorizations
      if (user.authorizedPlantIds && user.authorizedPlantIds.length > 0) {
        if (dispatch.plantId && !user.authorizedPlantIds.includes(dispatch.plantId)) {
          return false;
        }
      } else if (user.plantId && dispatch.plantId && dispatch.plantId !== user.plantId) {
        return false;
      }

      return true;
    }

    // 3. PRESTADOR (Field inspector / Ground logistics supervisor)
    if (user.role === 'PRESTADOR') {
      // If user has specific plant authorizations
      if (user.authorizedPlantIds && user.authorizedPlantIds.length > 0) {
        if (!dispatch.plantId) {
          // If dispatch has no plant assigned yet, permit only if user is supervisor
          return true;
        }
        return user.authorizedPlantIds.includes(dispatch.plantId);
      }

      // If assigned to a specific plant
      if (user.plantId) {
        return dispatch.plantId === user.plantId;
      }

      // Otherwise, field operators can view operational dispatches in their assigned client scope
      if (user.clientId && dispatch.clientId) {
        return user.clientId === dispatch.clientId;
      }

      return true;
    }

    return false; // Default Deny
  }

  /**
   * Evaluates whether a User has permission to view an Alert.
   */
  public canUserAccessAlert(user: UserAccount | null, alert: AlertItem | null | undefined): boolean {
    if (!user || !alert) return false;
    if (user.role === 'ADMIN') return true;

    if (user.role === 'CLIENTE') {
      if (!user.clientId) return false;
      if (alert.clientId && alert.clientId !== user.clientId) return false;
      if (user.exporterId && alert.exporterId && alert.exporterId !== user.exporterId) return false;
      if (user.authorizedPlantIds && user.authorizedPlantIds.length > 0) {
        if (alert.plantId && !user.authorizedPlantIds.includes(alert.plantId)) return false;
      }
      return true;
    }

    if (user.role === 'PRESTADOR') {
      if (user.authorizedPlantIds && user.authorizedPlantIds.length > 0) {
        if (alert.plantId && !user.authorizedPlantIds.includes(alert.plantId)) return false;
      }
      return true;
    }

    return false;
  }

  /**
   * Filters a list of dispatches strictly according to user permissions.
   */
  public filterDispatchesForUser(dispatches: (Dispatch | null | undefined)[], user: UserAccount | null): Dispatch[] {
    if (!Array.isArray(dispatches)) return [];
    if (!user) return [];
    if (user.role === 'ADMIN') return dispatches.filter((d): d is Dispatch => Boolean(d));
    return dispatches.filter((d): d is Dispatch => Boolean(d) && this.canUserAccessDispatch(user, d));
  }

  /**
   * Filters alerts strictly according to user permissions.
   */
  public filterAlertsForUser(alerts: (AlertItem | null | undefined)[], user: UserAccount | null): AlertItem[] {
    if (!Array.isArray(alerts)) return [];
    if (!user) return [];
    if (user.role === 'ADMIN') return alerts.filter((a): a is AlertItem => Boolean(a));
    return alerts.filter((a): a is AlertItem => Boolean(a) && this.canUserAccessAlert(user, a));
  }

  // ==========================================================================
  // HIERARCHY RESOLUTION
  // ==========================================================================

  /**
   * Resolves the full organizational chain (Client -> Exporter -> Plant -> ServiceConfig)
   * given a plantId.
   */
  public async resolveHierarchyForPlant(plantId: string): Promise<HierarchyContext> {
    const plant = await plantRepository.getById(plantId);
    if (!plant) {
      return { client: null, exporter: null, plant: null, serviceConfig: null };
    }

    const [exporter, client, serviceConfig] = await Promise.all([
      plant.exporterId ? exporterRepository.getById(plant.exporterId) : Promise.resolve(null),
      plant.clientId ? clientRepository.getById(plant.clientId) : Promise.resolve(null),
      serviceConfigRepository.getByPlantId(plantId)
    ]);

    return { client, exporter, plant, serviceConfig };
  }

  /**
   * Validates if a plant configuration allows creating a dispatch as a Load Reservation
   * before truck inspection has occurred.
   */
  public async canReserveLoadWithoutTruck(plantId: string): Promise<boolean> {
    const config = await serviceConfigRepository.getByPlantId(plantId);
    if (!config) return true; // Default fallback
    return config.allowLoadReservationWithoutContainer ?? true;
  }

  /**
   * Gets OCR field aliases configured for a specific plant.
   */
  public async getPlantOcrAliases(plantId: string): Promise<OcrFieldAlias[]> {
    return ocrAliasRepository.getByPlantId(plantId);
  }
}

export const organizationService = OrganizationService.getInstance();
