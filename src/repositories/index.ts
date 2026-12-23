// ============================================================================
// ZAFIRO LOGISTIC & CARGO - REPOSITORIES BARREL & REGISTRY (FASE 2)
// Provides clean inversion of control to swap LocalStorage <-> Database
// ============================================================================

export * from './interfaces/IRepositories';
export { dispatchRepository, LocalStorageDispatchRepository } from './implementations/LocalStorageDispatchRepository';
export { alertRepository, LocalStorageAlertRepository } from './implementations/LocalStorageAlertRepository';
export { userRepository, LocalStorageUserRepository } from './implementations/LocalStorageUserRepository';
export {
  packagingCodeRepository,
  contactRepository,
  LocalStoragePackagingCodeRepository,
  LocalStorageContactRepository
} from './implementations/LocalStorageMasterDataRepositories';
export {
  LocalStorageClientRepository,
  LocalStorageExporterRepository,
  LocalStoragePlantRepository,
  LocalStorageServiceConfigRepository,
  LocalStorageOcrAliasRepository
} from './implementations/LocalStorageOrganizationRepositories';
export {
  LocalStorageSeasonCycleRepository,
  LocalStorageSpeciesRepository,
  LocalStorageVarietyRepository,
  LocalStorageSeasonSpeciesRepository
} from './implementations/LocalStorageSeasonRepositories';
export {
  requestedPalletRepository,
  folioHistoryRepository,
  LocalStorageRequestedPalletRepository,
  LocalStorageFolioHistoryRepository
} from './implementations/LocalStorageRequestedPalletRepository';

import {
  LocalStorageClientRepository,
  LocalStorageExporterRepository,
  LocalStoragePlantRepository,
  LocalStorageServiceConfigRepository,
  LocalStorageOcrAliasRepository
} from './implementations/LocalStorageOrganizationRepositories';
import {
  LocalStorageSeasonCycleRepository,
  LocalStorageSpeciesRepository,
  LocalStorageVarietyRepository,
  LocalStorageSeasonSpeciesRepository
} from './implementations/LocalStorageSeasonRepositories';

export const clientRepository = new LocalStorageClientRepository();
export const exporterRepository = new LocalStorageExporterRepository();
export const plantRepository = new LocalStoragePlantRepository();
export const serviceConfigRepository = new LocalStorageServiceConfigRepository();
export const ocrAliasRepository = new LocalStorageOcrAliasRepository();
export const seasonCycleRepository = new LocalStorageSeasonCycleRepository();
export const speciesRepository = new LocalStorageSpeciesRepository();
export const varietyRepository = new LocalStorageVarietyRepository();
export const seasonSpeciesRepository = new LocalStorageSeasonSpeciesRepository();

// GESTIÓN DE FRÍO (FASE 1)
export {
  productivePalletRepository,
  LocalStorageProductivePalletRepository
} from './implementations/LocalStorageProductivePalletRepository';
export {
  palletValidationRepository,
  LocalStoragePalletValidationRepository
} from './implementations/LocalStoragePalletValidationRepository';
export {
  repalletizationRepository,
  LocalStorageRepalletizationRepository
} from './implementations/LocalStorageRepalletizationRepository';
export {
  precoolRepository,
  LocalStoragePrecoolRepository
} from './implementations/LocalStoragePrecoolRepository';
export {
  palletEventRepository,
  LocalStoragePalletEventRepository
} from './implementations/LocalStoragePalletEventRepository';

