// ============================================================================
// ZAFIRO LOGISTIC & CARGO - REPOSITORY INTERFACES (FASE 2)
// ============================================================================

import {
  Dispatch,
  AlertItem,
  UserAccount,
  PackagingCodeMaster,
  WhatsAppContact,
  Client,
  Exporter,
  Plant,
  ServiceConfiguration,
  OcrFieldAlias,
  SeasonCycle,
  Species,
  Variety,
  SeasonSpecies,
  RequestedPallet,
  FolioHistoryEntry
} from '../../types';

export interface IDispatchRepository {
  getAll(): Promise<Dispatch[]>;
  getById(id: string): Promise<Dispatch | null>;
  getByCorrelativo(correlativo: string): Promise<Dispatch | null>;
  getByClient?(clientId: string): Promise<Dispatch[]>;
  getByExporter?(exporterId: string): Promise<Dispatch[]>;
  getByPlant?(plantId: string): Promise<Dispatch[]>;
  create(dispatch: Dispatch): Promise<Dispatch>;
  update(id: string, updates: Partial<Dispatch>): Promise<Dispatch>;
  delete(id: string): Promise<boolean>;
  saveAll(dispatches: Dispatch[]): Promise<void>;
}

export interface IAlertRepository {
  getAll(): Promise<AlertItem[]>;
  getById(id: string): Promise<AlertItem | null>;
  getByDispatchId(dispatchId: string): Promise<AlertItem[]>;
  getByPlant?(plantId: string): Promise<AlertItem[]>;
  getByExporter?(exporterId: string): Promise<AlertItem[]>;
  create(alert: AlertItem): Promise<AlertItem>;
  update(id: string, updates: Partial<AlertItem>): Promise<AlertItem>;
  resolve(id: string, resolutionNotes?: string): Promise<AlertItem>;
  delete(id: string): Promise<boolean>;
  saveAll(alerts: AlertItem[]): Promise<void>;
}

export interface IUserRepository {
  getAll(): Promise<UserAccount[]>;
  getById(id: string): Promise<UserAccount | null>;
  getByEmail(email: string): Promise<UserAccount | null>;
  create(user: UserAccount): Promise<UserAccount>;
  update(id: string, updates: Partial<UserAccount>): Promise<UserAccount>;
  getCurrentUser(): Promise<UserAccount | null>;
  setCurrentUser(user: UserAccount | null): Promise<void>;
  saveAll(users: UserAccount[]): Promise<void>;
}

export interface IPackagingCodeRepository {
  getAll(): Promise<PackagingCodeMaster[]>;
  getByCodigo(codigo: string): Promise<PackagingCodeMaster | null>;
  create(code: PackagingCodeMaster): Promise<PackagingCodeMaster>;
  update(codigo: string, updates: Partial<PackagingCodeMaster>): Promise<PackagingCodeMaster>;
  saveAll(codes: PackagingCodeMaster[]): Promise<void>;
}

export interface IContactRepository {
  getAll(): Promise<WhatsAppContact[]>;
  getById(id: string): Promise<WhatsAppContact | null>;
  create(contact: WhatsAppContact): Promise<WhatsAppContact>;
  update(id: string, updates: Partial<WhatsAppContact>): Promise<WhatsAppContact>;
  delete(id: string): Promise<boolean>;
  saveAll(contacts: WhatsAppContact[]): Promise<void>;
}

export interface IClientRepository {
  getAll(): Promise<Client[]>;
  getById(id: string): Promise<Client | null>;
  create(client: Client): Promise<Client>;
  update(id: string, updates: Partial<Client>): Promise<Client>;
  delete(id: string): Promise<boolean>;
  saveAll(clients: Client[]): Promise<void>;
}

export interface IExporterRepository {
  getAll(): Promise<Exporter[]>;
  getById(id: string): Promise<Exporter | null>;
  getByClientId(clientId: string): Promise<Exporter[]>;
  create(exporter: Exporter): Promise<Exporter>;
  update(id: string, updates: Partial<Exporter>): Promise<Exporter>;
  delete(id: string): Promise<boolean>;
  saveAll(exporters: Exporter[]): Promise<void>;
}

export interface IPlantRepository {
  getAll(): Promise<Plant[]>;
  getById(id: string): Promise<Plant | null>;
  getByExporterId(exporterId: string): Promise<Plant[]>;
  getByClientId(clientId: string): Promise<Plant[]>;
  create(plant: Plant): Promise<Plant>;
  update(id: string, updates: Partial<Plant>): Promise<Plant>;
  delete(id: string): Promise<boolean>;
  saveAll(plants: Plant[]): Promise<void>;
}

export interface IServiceConfigRepository {
  getAll(): Promise<ServiceConfiguration[]>;
  getById(id: string): Promise<ServiceConfiguration | null>;
  getByPlantId(plantId: string): Promise<ServiceConfiguration | null>;
  create(config: ServiceConfiguration): Promise<ServiceConfiguration>;
  update(id: string, updates: Partial<ServiceConfiguration>): Promise<ServiceConfiguration>;
  delete(id: string): Promise<boolean>;
  saveAll(configs: ServiceConfiguration[]): Promise<void>;
}

export interface IOcrAliasRepository {
  getAll(): Promise<OcrFieldAlias[]>;
  getByPlantId(plantId: string): Promise<OcrFieldAlias[]>;
  create(alias: OcrFieldAlias): Promise<OcrFieldAlias>;
  update(id: string, updates: Partial<OcrFieldAlias>): Promise<OcrFieldAlias>;
  delete(id: string): Promise<boolean>;
  saveAll(aliases: OcrFieldAlias[]): Promise<void>;
}

// ----------------------------------------------------------------------------
// FASE 4.1: SEASON CYCLES & MULTI-SPECIES REPOSITORIES
// ----------------------------------------------------------------------------

export interface ISeasonCycleRepository {
  getAll(): Promise<SeasonCycle[]>;
  getById(id: string): Promise<SeasonCycle | null>;
  getActive(): Promise<SeasonCycle | null>;
  getByClient?(clientId: string): Promise<SeasonCycle[]>;
  create(season: SeasonCycle): Promise<SeasonCycle>;
  update(id: string, updates: Partial<SeasonCycle>): Promise<SeasonCycle>;
  delete(id: string): Promise<boolean>;
  saveAll(seasons: SeasonCycle[]): Promise<void>;
}

export interface ISpeciesRepository {
  getAll(): Promise<Species[]>;
  getById(id: string): Promise<Species | null>;
  getByCode(code: string): Promise<Species | null>;
  create(species: Species): Promise<Species>;
  update(id: string, updates: Partial<Species>): Promise<Species>;
  delete(id: string): Promise<boolean>;
  saveAll(speciesList: Species[]): Promise<void>;
}

export interface IVarietyRepository {
  getAll(): Promise<Variety[]>;
  getById(id: string): Promise<Variety | null>;
  getBySpeciesId(speciesId: string): Promise<Variety[]>;
  create(variety: Variety): Promise<Variety>;
  update(id: string, updates: Partial<Variety>): Promise<Variety>;
  delete(id: string): Promise<boolean>;
  saveAll(varieties: Variety[]): Promise<void>;
}

export interface ISeasonSpeciesRepository {
  getAll(): Promise<SeasonSpecies[]>;
  getBySeasonCycleId(seasonCycleId: string): Promise<SeasonSpecies[]>;
  getBySpeciesId(speciesId: string): Promise<SeasonSpecies[]>;
  create(seasonSpecies: SeasonSpecies): Promise<SeasonSpecies>;
  update(id: string, updates: Partial<SeasonSpecies>): Promise<SeasonSpecies>;
  delete(id: string): Promise<boolean>;
  saveAll(items: SeasonSpecies[]): Promise<void>;
}

// ----------------------------------------------------------------------------
// DETALLE DE PALLETS A DESPACHAR & FOLIO AUDIT
// ----------------------------------------------------------------------------

export interface IRequestedPalletRepository {
  getAll(): Promise<RequestedPallet[]>;
  getById(id: string): Promise<RequestedPallet | null>;
  getByDispatchId(dispatchId: string): Promise<RequestedPallet[]>;
  getByFolio(folio: string, clientId?: string): Promise<RequestedPallet[]>;
  create(pallet: RequestedPallet): Promise<RequestedPallet>;
  update(id: string, updates: Partial<RequestedPallet>): Promise<RequestedPallet>;
  delete(id: string): Promise<boolean>;
  saveAll(pallets: RequestedPallet[]): Promise<void>;
}

export interface IFolioHistoryRepository {
  getAll(): Promise<FolioHistoryEntry[]>;
  getByFolio(folio: string, clientId?: string): Promise<FolioHistoryEntry[]>;
  create(entry: FolioHistoryEntry): Promise<FolioHistoryEntry>;
  saveAll(entries: FolioHistoryEntry[]): Promise<void>;
}

