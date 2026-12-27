import React, { useState, useEffect } from 'react';
import { Navbar } from './components/Navbar';
import { DispatchFlowNav, DispatchStepId } from './components/DispatchFlowNav';
import { DashboardView } from './components/views/DashboardView';
import { CalendarioView } from './components/views/CalendarioView';
import { DespachosListView } from './components/views/DespachosListView';
import { InstructivosView } from './components/views/InstructivosView';
import { ReportesView } from './components/views/ReportesView';
import { DocumentosView } from './components/views/DocumentosView';
import { AlertasView } from './components/views/AlertasView';
import { ConfiguracionView } from './components/views/ConfiguracionView';
import { SettingsModal } from './components/modals/SettingsModal';
import { UserProfileModal } from './components/modals/UserProfileModal';
import { AuthPortal } from './components/auth/AuthPortal';

// 8-Stage Operational Workflow Components (ZAFIRO 2.0)
import { Step01CrearOperacion } from './components/steps/Step01CrearOperacion';
import { Step02RecepcionContenedor } from './components/steps/Step02RecepcionContenedor';
import { Step01Instructivo } from './components/steps/Step01Instructivo';
import { Step04RecepcionPallets } from './components/steps/Step04RecepcionPallets';
import { Step07Ubicacion } from './components/steps/Step07Ubicacion';
import { Step08Cierre } from './components/steps/Step08Cierre';
import { Step09Validacion } from './components/steps/Step09Validacion';
import { Step08ReporteFinal } from './components/steps/Step08ReporteFinal';
import {
  STAGE_SEQUENCE,
  canAccessStage,
  normalizeLegacyStageId,
  buildStageMetadataUpdate
} from './services/workflowStageService';
import { offlineSyncService } from './services/storage/offlineSyncService';
import { indexedDbService } from './services/storage/indexedDbService';

import {
  Dispatch,
  AlertItem,
  UserRole,
  PackagingCodeMaster,
  WhatsAppContact,
  AlertStatus,
  UserAccount,
  Client,
  Exporter,
  Plant,
  ServiceConfiguration,
  SeasonCycle,
  Species
} from './types';
import {
  INITIAL_DISPATCHES,
  INITIAL_ALERTS,
  INITIAL_PACKAGING_CODES,
  INITIAL_WHATSAPP_CONTACTS,
  INITIAL_USERS
} from './data/initialData';
import {
  INITIAL_CLIENTS,
  INITIAL_EXPORTERS,
  INITIAL_PLANTS,
  INITIAL_SERVICE_CONFIGURATIONS
} from './data/initialOrganizations';
import {
  INITIAL_SEASON_CYCLES,
  INITIAL_SPECIES
} from './data/initialSeasonsAndSpecies';

// Repositories & Services Architecture (FASE 2 & FASE 3)
import { storageService, STORAGE_KEYS } from './services/storage/storageService';
import {
  dispatchRepository,
  alertRepository,
  userRepository,
  packagingCodeRepository,
  contactRepository,
  clientRepository,
  exporterRepository,
  plantRepository,
  serviceConfigRepository
} from './repositories';
import { auditService } from './services/auditService';
import { alertService } from './services/alertService';
import { organizationService } from './services/organization/OrganizationService';
import { seasonService } from './services/season/seasonService';
import { OrganizationSelector } from './components/organization/OrganizationSelector';
import { Sidebar } from './components/navigation/Sidebar';
import { MobileBottomNav } from './components/navigation/MobileBottomNav';
import { UniversalSpotlightSearch } from './components/modals/UniversalSpotlightSearch';
import { TerrenoAndenView } from './components/views/TerrenoAndenView';
import { FolioHistoryQueryModal } from './components/requestedPallets/FolioHistoryQueryModal';
import { OcrFolioScannerModal, ScannedFolioResult } from './components/modals/OcrFolioScannerModal';
import { InstructivoOcrModal } from './components/steps/InstructivoOcrModal';
import { InstructivoOcrData } from './services/ocr/ocrTypes';
import { AdminOcrDiagnosticModal } from './components/ocr/AdminOcrDiagnosticModal';

export default function App() {
  // Persistence state using centralized StorageService & Repositories
  const [dispatches, setDispatches] = useState<Dispatch[]>(() => {
    const saved = storageService.getItem<Dispatch[]>(STORAGE_KEYS.DISPATCHES, INITIAL_DISPATCHES);
    return Array.isArray(saved) && saved.length > 0 ? saved : INITIAL_DISPATCHES;
  });

  const [alerts, setAlerts] = useState<AlertItem[]>(() => {
    const saved = storageService.getItem<AlertItem[]>(STORAGE_KEYS.ALERTS, INITIAL_ALERTS);
    return Array.isArray(saved) ? saved : INITIAL_ALERTS;
  });

  // Organizational State (FASE 3: Multi-Client / Multi-Exporter / Multi-Plant)
  const [clients, setClients] = useState<Client[]>(() => {
    const saved = storageService.getItem<Client[]>(STORAGE_KEYS.CLIENTS, INITIAL_CLIENTS);
    return Array.isArray(saved) && saved.length > 0 ? saved : INITIAL_CLIENTS;
  });

  const [exporters, setExporters] = useState<Exporter[]>(() => {
    const saved = storageService.getItem<Exporter[]>(STORAGE_KEYS.EXPORTERS, INITIAL_EXPORTERS);
    return Array.isArray(saved) && saved.length > 0 ? saved : INITIAL_EXPORTERS;
  });

  const [plants, setPlants] = useState<Plant[]>(() => {
    const saved = storageService.getItem<Plant[]>(STORAGE_KEYS.PLANTS, INITIAL_PLANTS);
    return Array.isArray(saved) && saved.length > 0 ? saved : INITIAL_PLANTS;
  });

  const [serviceConfigs, setServiceConfigs] = useState<ServiceConfiguration[]>(() => {
    const saved = storageService.getItem<ServiceConfiguration[]>(
      STORAGE_KEYS.SERVICE_CONFIGS,
      INITIAL_SERVICE_CONFIGURATIONS
    );
    return Array.isArray(saved) && saved.length > 0 ? saved : INITIAL_SERVICE_CONFIGURATIONS;
  });

  // Selected organizational filters
  const [selectedClientId, setSelectedClientId] = useState<string>('ALL');
  const [selectedExporterId, setSelectedExporterId] = useState<string>('ALL');
  const [selectedPlantId, setSelectedPlantId] = useState<string>('ALL');

  // Season & Multi-Species Context (FASE 4.1)
  const [seasons, setSeasons] = useState<SeasonCycle[]>(() => {
    const saved = storageService.getItem<SeasonCycle[]>(STORAGE_KEYS.SEASONS, INITIAL_SEASON_CYCLES);
    return Array.isArray(saved) && saved.length > 0 ? saved : INITIAL_SEASON_CYCLES;
  });

  const [speciesList, setSpeciesList] = useState<Species[]>(() => {
    const saved = storageService.getItem<Species[]>(STORAGE_KEYS.SPECIES, INITIAL_SPECIES);
    return Array.isArray(saved) && saved.length > 0 ? saved : INITIAL_SPECIES;
  });

  const [selectedSeasonId, setSelectedSeasonId] = useState<string>('ALL');
  const [selectedSpeciesId, setSelectedSpeciesId] = useState<string>('ALL');

  const [packagingCodes, setPackagingCodes] = useState<PackagingCodeMaster[]>(() => {
    const saved = storageService.getItem<PackagingCodeMaster[]>(
      STORAGE_KEYS.PACKAGING_CODES,
      INITIAL_PACKAGING_CODES
    );
    return Array.isArray(saved) ? saved : INITIAL_PACKAGING_CODES;
  });

  const [contacts, setContacts] = useState<WhatsAppContact[]>(() => {
    const saved = storageService.getItem<WhatsAppContact[]>(
      STORAGE_KEYS.CONTACTS,
      INITIAL_WHATSAPP_CONTACTS
    );
    return Array.isArray(saved) ? saved : INITIAL_WHATSAPP_CONTACTS;
  });

  // User Accounts & Authentication state
  const [registeredUsers, setRegisteredUsers] = useState<UserAccount[]>(() => {
    const saved = storageService.getItem<UserAccount[]>(STORAGE_KEYS.USERS, INITIAL_USERS);
    return Array.isArray(saved) ? saved : INITIAL_USERS;
  });

  const [currentUser, setCurrentUser] = useState<UserAccount | null>(() => {
    return storageService.getItem<UserAccount | null>(STORAGE_KEYS.CURRENT_USER, null);
  });

  const [profileOpen, setProfileOpen] = useState<boolean>(false);

  // Navigation & Role states
  const [currentTab, setCurrentTab] = useState<string>('dashboard');
  const [userRole, setUserRole] = useState<UserRole>(() => {
    return currentUser ? currentUser.role : 'PRESTADOR';
  });
  const [selectedDispatchId, setSelectedDispatchId] = useState<string>(dispatches[0]?.id || 'dsp-0025');
  const [currentFlowStep, setCurrentFlowStep] = useState<DispatchStepId>('01-crear-operacion');
  const [settingsOpen, setSettingsOpen] = useState<boolean>(false);

  // New UI/UX Overhaul states (Sidebar, Universal Spotlight, Terreno Mode, Folio Audit)
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState<boolean>(false);
  const [isSpotlightOpen, setIsSpotlightOpen] = useState<boolean>(false);
  const [auditModalOpen, setAuditModalOpen] = useState<boolean>(false);
  const [auditModalFolio, setAuditModalFolio] = useState<string | undefined>(undefined);
  const [isOcrFolioOpen, setIsOcrFolioOpen] = useState<boolean>(false);
  const [isOcrInstructivoOpen, setIsOcrInstructivoOpen] = useState<boolean>(false);
  const [isAdminOcrDiagOpen, setIsAdminOcrDiagOpen] = useState<boolean>(false);

  // Initialize IndexedDB offline persistence & non-destructive migration from localStorage
  useEffect(() => {
    let mounted = true;
    (async () => {
      await offlineSyncService.init();
      const idbDispatches = await indexedDbService.getKv<Dispatch[]>(STORAGE_KEYS.DISPATCHES);
      if (mounted && Array.isArray(idbDispatches) && idbDispatches.length > 0) {
        setDispatches(prev => (idbDispatches.length >= prev.length ? idbDispatches : prev));
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  // Keyboard shortcut listener for Universal Spotlight Search (Ctrl+K / Cmd+K)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsSpotlightOpen(prev => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Sync state through Repositories & StorageService
  useEffect(() => {
    userRepository.saveAll(registeredUsers);
  }, [registeredUsers]);

  useEffect(() => {
    userRepository.setCurrentUser(currentUser);
    if (currentUser) {
      setUserRole(currentUser.role);
      // Auto configure organizational scope on user switch
      if (currentUser.role === 'CLIENTE') {
        if (currentUser.clientId) setSelectedClientId(currentUser.clientId);
        if (currentUser.exporterId) setSelectedExporterId(currentUser.exporterId);
        if (currentUser.plantId) setSelectedPlantId(currentUser.plantId);
      } else if (currentUser.role === 'PRESTADOR') {
        if (currentUser.authorizedPlantIds && currentUser.authorizedPlantIds.length > 0) {
          setSelectedPlantId(currentUser.authorizedPlantIds[0]);
        }
      }
    }
  }, [currentUser]);

  useEffect(() => {
    dispatchRepository.saveAll(dispatches);
    offlineSyncService.enqueueDispatchesSync(dispatches, selectedDispatchId).catch(() => {
      // Offline queue fallback
    });
  }, [dispatches]);

  useEffect(() => {
    alertRepository.saveAll(alerts);
  }, [alerts]);

  useEffect(() => {
    packagingCodeRepository.saveAll(packagingCodes);
  }, [packagingCodes]);

  useEffect(() => {
    contactRepository.saveAll(contacts);
  }, [contacts]);

  // Sync organizational repositories (FASE 3)
  useEffect(() => {
    clientRepository.saveAll(clients);
  }, [clients]);

  useEffect(() => {
    exporterRepository.saveAll(exporters);
  }, [exporters]);

  useEffect(() => {
    plantRepository.saveAll(plants);
  }, [plants]);

  useEffect(() => {
    serviceConfigRepository.saveAll(serviceConfigs);
  }, [serviceConfigs]);

  const handleLogin = (user: UserAccount) => {
    setCurrentUser(user);
    setUserRole(user.role);
    if (user.role === 'CLIENTE') {
      if (user.clientId) setSelectedClientId(user.clientId);
      if (user.exporterId) setSelectedExporterId(user.exporterId);
      if (user.plantId) setSelectedPlantId(user.plantId);
    } else if (user.role === 'PRESTADOR') {
      if (user.authorizedPlantIds && user.authorizedPlantIds.length > 0) {
        setSelectedPlantId(user.authorizedPlantIds[0]);
      }
    } else {
      setSelectedClientId('ALL');
      setSelectedExporterId('ALL');
      setSelectedPlantId('ALL');
    }
  };

  const handleRegisterUser = (newUser: UserAccount) => {
    setRegisteredUsers(prev => [newUser, ...prev]);
  };

  const handleLogout = () => {
    setCurrentUser(null);
  };

  const handleUpdateUser = (updatedUser: UserAccount) => {
    setCurrentUser(updatedUser);
    setRegisteredUsers(prev => prev.map(u => (u.id === updatedUser.id ? updatedUser : u)));
    setUserRole(updatedUser.role);
  };

  // MULTI-TENANT ACCESS CONTROL & FILTERING (FASE 3 Default Deny)
  const authorizedDispatches = React.useMemo(() => {
    return organizationService.filterDispatchesForUser(dispatches, currentUser);
  }, [dispatches, currentUser]);

  const filteredDispatches = React.useMemo(() => {
    const orgFiltered = authorizedDispatches.filter(d => {
      if (!d) return false;
      if (selectedClientId !== 'ALL' && d.clientId && d.clientId !== selectedClientId) return false;
      if (selectedExporterId !== 'ALL' && d.exporterId && d.exporterId !== selectedExporterId) return false;
      if (selectedPlantId !== 'ALL' && d.plantId && d.plantId !== selectedPlantId) return false;
      return true;
    });
    return seasonService.filterDispatches(orgFiltered, selectedSeasonId, selectedSpeciesId, speciesList);
  }, [authorizedDispatches, selectedClientId, selectedExporterId, selectedPlantId, selectedSeasonId, selectedSpeciesId, speciesList]);

  const authorizedAlerts = React.useMemo(() => {
    return organizationService.filterAlertsForUser(alerts, currentUser);
  }, [alerts, currentUser]);

  const filteredAlerts = React.useMemo(() => {
    return authorizedAlerts.filter(a => {
      if (!a) return false;
      if (selectedClientId !== 'ALL' && a.clientId && a.clientId !== selectedClientId) return false;
      if (selectedExporterId !== 'ALL' && a.exporterId && a.exporterId !== selectedExporterId) return false;
      if (selectedPlantId !== 'ALL' && a.plantId && a.plantId !== selectedPlantId) return false;
      return true;
    });
  }, [authorizedAlerts, selectedClientId, selectedExporterId, selectedPlantId]);

  const activeDispatch = filteredDispatches.find(d => d && d.id === selectedDispatchId)
    || dispatches.find(d => d && d.id === selectedDispatchId)
    || filteredDispatches[0]
    || dispatches[0]
    || INITIAL_DISPATCHES[0];

  const activeUserName = currentUser
    ? `${currentUser.nombreCompleto} (${currentUser.empresa})`
    : 'Operador de Consolidación (Terreno)';

  // Update active dispatch helper with automatic stage metadata & audit trail recording
  const handleUpdateDispatch = (
    updates: Partial<Dispatch>,
    auditAction?: string,
    auditValue?: string
  ) => {
    setDispatches(prev =>
      prev.map(d => {
        if (d.id === selectedDispatchId) {
          const updatedLogs = [...(d.auditLogs || [])];
          if (auditAction) {
            const newAudit = auditService.createAuditLog(
              activeUserName,
              userRole,
              auditAction,
              auditValue || 'Modificación registrada',
              { entity: 'Dispatch', entityId: selectedDispatchId }
            );
            updatedLogs.push(newAudit);
          }

          const merged: Dispatch = {
            ...d,
            ...updates,
            updatedAt: new Date().toISOString(),
            syncStatus: navigator.onLine ? 'SYNCED' : 'PENDING_SYNC',
            localVersion: (d.localVersion || 0) + 1,
            auditLogs: updatedLogs,
            auditTrail: updatedLogs
          };

          const stageMetaPatch = buildStageMetadataUpdate(merged, currentFlowStep, activeUserName);
          return {
            ...merged,
            stageMetadata: updates.stageMetadata
              ? { ...(stageMetaPatch.stageMetadata || {}), ...updates.stageMetadata }
              : stageMetaPatch.stageMetadata
          };
        }
        return d;
      })
    );
  };

  // Create new consolidation operation (Etapa 01 — sin inventar datos ficticios de pallets)
  const handleCreateNewDispatch = () => {
    const newId = `op-${Date.now()}`;
    const nowIso = new Date().toISOString();

    const targetPlantId = selectedPlantId !== 'ALL'
      ? selectedPlantId
      : (currentUser?.authorizedPlantIds?.[0] || currentUser?.plantId || plants[0]?.id || '');
    const plantObj = plants.find(p => p && p.id === targetPlantId) || plants[0];
    const exporterObj = exporters.find(e => e && e.id === plantObj?.exporterId) || exporters[0];
    const clientObj = clients.find(c => c && c.id === plantObj?.clientId) || clients[0];
    const configObj = serviceConfigs.find(s => s && s.plantId === plantObj?.id);

    const newDispatch: Dispatch = {
      id: newId,
      clientId: clientObj?.id || '',
      clientName: clientObj?.name || '',
      exporterId: exporterObj?.id || '',
      exporterName: exporterObj?.name || '',
      plantId: plantObj?.id || '',
      plantName: plantObj?.name || '',
      plantCode: plantObj?.code || '',
      serviceConfigurationId: configObj?.id || plantObj?.serviceConfigurationId,
      correlativo: '',
      numeroInstructivo: '',
      registrationName: `OP-${nowIso.substring(0, 10)}-NUEVA`,
      tipoDespacho: 'MARÍTIMO',
      exportadora: exporterObj?.name || '',
      consignatario: '',
      nave: '',
      naviera: '',
      puertoZarpe: '',
      puertoArribo: '',
      fechaProgramada: nowIso.substring(0, 10),
      scheduledDate: nowIso.substring(0, 10),
      scheduledTime: new Date().toTimeString().substring(0, 5),
      palletsCount: configObj?.defaultPalletCapacity || 20,
      totalBoxes: 0,
      responsable: activeUserName,
      status: 'Programado',
      currentStageId: '01-crear-operacion',
      updatedAt: nowIso,
      localVersion: 1,
      pallets: [],
      requestedPallets: [],
      auditLogs: [
        auditService.createAuditLog(
          activeUserName,
          userRole,
          'Etapa 01 — Creación de Operación',
          `Nueva operación de consolidación creada para ${plantObj?.name || 'Planta'}`,
          { entity: 'Dispatch', entityId: newId }
        )
      ]
    };

    setDispatches(prev => [newDispatch, ...prev]);
    setSelectedDispatchId(newId);
    setCurrentFlowStep('01-crear-operacion');
    setCurrentTab('flujo-despacho');
  };

  // Switch to flow tab normalizing any legacy step IDs into the 8-stage workflow
  const handleOpenDispatchFlow = (dispatchId: string, initialStep?: string) => {
    setSelectedDispatchId(dispatchId);
    if (initialStep) {
      setCurrentFlowStep(normalizeLegacyStageId(initialStep));
    } else {
      const target = dispatches.find(d => d && d.id === dispatchId);
      setCurrentFlowStep(target?.currentStageId || '01-crear-operacion');
    }
    setCurrentTab('flujo-despacho');
  };

  const handleAddAlert = (alertData: Omit<AlertItem, 'id' | 'createdAt'>) => {
    const targetDisp = dispatches.find(d => d.id === alertData.dispatchId);
    const newAlert = alertService.createAlertItem({
      dispatchId: alertData.dispatchId,
      correlativo: alertData.correlativo,
      description: alertData.description,
      type: alertData.type,
      priority: alertData.priority,
      palletId: alertData.palletId,
      folio: alertData.folio,
      numeroInstructivo: alertData.numeroInstructivo,
      numeroContenedor: alertData.numeroContenedor,
      user: currentUser
        ? `${currentUser.nombreCompleto} (${currentUser.empresa})`
        : (userRole === 'PRESTADOR' ? 'Operador de Despacho' : 'Exportadora'),
      clientId: targetDisp?.clientId,
      exporterId: targetDisp?.exporterId,
      plantId: targetDisp?.plantId
    });
    setAlerts(prev => [newAlert, ...prev]);
  };

  const handleUpdateAlertStatus = (alertId: string, status: AlertStatus, resolutionNote?: string) => {
    setAlerts(prev =>
      prev.map(a => {
        if (a.id === alertId) {
          return {
            ...a,
            status,
            resolutionNotes: resolutionNote || a.resolutionNotes
          };
        }
        return a;
      })
    );
  };

  // 8-Stage Consecutive Operational Flow with Mandatory Requirement Gate
  const flowSequence = STAGE_SEQUENCE;

  const goToNextStep = () => {
    const currentIndex = flowSequence.indexOf(currentFlowStep);
    if (currentIndex >= 0 && currentIndex < flowSequence.length - 1) {
      const nextStage = flowSequence[currentIndex + 1];
      if (activeDispatch) {
        const access = canAccessStage(activeDispatch, nextStage);
        if (!access.allowed && access.blockingStage) {
          alert(
            `No puede avanzar aún: complete los requisitos obligatorios de ${access.blockingStage.code}. ${access.blockingStage.title}:\n- ${access.blockingRequirements.join('\n- ')}\n\nSi requiere continuar por excepción, use el botón de la etapa en el navegador superior para registrar una Excepción Autorizada y Auditada.`
          );
          return;
        }
      }
      setCurrentFlowStep(nextStage);
    }
  };

  const goToPrevStep = () => {
    const currentIndex = flowSequence.indexOf(currentFlowStep);
    if (currentIndex > 0) {
      setCurrentFlowStep(flowSequence[currentIndex - 1]);
    }
  };

  const handleOpenFolioAudit = (folio?: string) => {
    setAuditModalFolio(folio);
    setAuditModalOpen(true);
  };

  // OCR Folio confirmation handler (preserving leading zeros, anti-duplication, assigning to container slot)
  const handleConfirmScannedFolio = (result: ScannedFolioResult) => {
    if (!activeDispatch) return;

    const capacity = activeDispatch.palletsCount || 20;
    const currentPallets = [...(activeDispatch.pallets || [])];

    // Ensure all slots 1..capacity exist
    for (let s = 1; s <= capacity; s++) {
      if (!currentPallets.some(p => p.slotNumber === s)) {
        currentPallets.push({
          id: `plt-${s}`,
          slotNumber: s,
          folio: '',
          especie: activeDispatch.speciesName || 'CEREZAS',
          variedad: activeDispatch.varietyName || 'LAPINS',
          calibre: '2JD',
          color: 'DARK',
          codigoEmbalaje: '123',
          nombreEtiqueta: 'Caja 5 kg',
          cajas: 160,
          temperatura: 1.8,
          physicallyScanned: false
        });
      }
    }

    // Sort by slotNumber
    currentPallets.sort((a, b) => a.slotNumber - b.slotNumber);

    // Find target slot index
    let targetIndex = -1;
    if (result.slotNumber && result.slotNumber > 0) {
      targetIndex = currentPallets.findIndex(p => p.slotNumber === result.slotNumber);
    }

    if (targetIndex === -1) {
      targetIndex = currentPallets.findIndex(p => !p.folio || p.folio.trim() === '');
    }

    if (targetIndex === -1) {
      targetIndex = currentPallets.length;
    }

    const slotNum = currentPallets[targetIndex]?.slotNumber || result.slotNumber || (targetIndex + 1);
    const existing: any = currentPallets[targetIndex] || {};

    currentPallets[targetIndex] = {
      ...existing,
      id: existing.id || `plt-${slotNum}`,
      slotNumber: slotNum,
      folio: String(result.folio).trim(),
      especie: result.especie || existing.especie || '',
      variedad: result.variedad || existing.variedad || '',
      calibre: result.calibre || existing.calibre || '',
      color: result.color || existing.color || '',
      tipoEmbalaje: result.tipoEmbalaje || existing.tipoEmbalaje || '',
      codigoEmbalaje: result.codigoEmbalaje || existing.codigoEmbalaje || '',
      nombreEtiqueta: result.nombreEtiqueta || existing.nombreEtiqueta || '',
      cajas: result.cajas !== undefined ? Number(result.cajas) : (existing.cajas || 0),
      productor: result.productor || existing.productor || '',
      csg: result.csg || existing.csg || '',
      lote: result.lote || existing.lote || '',
      temperatura: result.temperatura !== undefined ? Number(result.temperatura) : existing.temperatura,
      temperaturaPulpaOperador:
        result.temperatura !== undefined ? activeUserName : existing.temperaturaPulpaOperador,
      temperaturaPulpaFechaHora:
        result.temperatura !== undefined ? new Date().toISOString() : existing.temperaturaPulpaFechaHora,
      fotoPalletUrl: result.fotoUrl || existing.fotoPalletUrl,
      estadoFisicoPallet: existing.estadoFisicoPallet || 'OPTIMO',
      recibidoEnAnden: true,
      recibidoEnAndenAt: new Date().toISOString(),
      recibidoPor: activeUserName,
      physicallyScanned: true,
      ocrConfidence: result.ocrConfidence,
      ocrConfirmedBy: activeUserName,
      ocrConfirmedAt: new Date().toISOString(),
      scannedAt: new Date().toISOString()
    };

    // Reconcile with requestedPallets
    let updatedRequested = activeDispatch.requestedPallets ? [...activeDispatch.requestedPallets] : [];
    const cleanScanFolio = String(result.folio).trim().toUpperCase();
    const reqMatchIdx = updatedRequested.findIndex(
      rp => rp.folio && rp.folio.trim().toUpperCase() === cleanScanFolio
    );
    if (reqMatchIdx >= 0) {
      updatedRequested[reqMatchIdx] = {
        ...updatedRequested[reqMatchIdx],
        speciesName: result.especie || updatedRequested[reqMatchIdx].speciesName,
        varietyName: result.variedad || updatedRequested[reqMatchIdx].varietyName,
        caliber: result.calibre || updatedRequested[reqMatchIdx].caliber,
        boxes: result.cajas !== undefined ? Number(result.cajas) : updatedRequested[reqMatchIdx].boxes,
        codigoEmbalaje: result.codigoEmbalaje || updatedRequested[reqMatchIdx].codigoEmbalaje,
        nombreEtiqueta: result.nombreEtiqueta || updatedRequested[reqMatchIdx].nombreEtiqueta,
        temperatura: result.temperatura !== undefined ? Number(result.temperatura) : updatedRequested[reqMatchIdx].temperatura,
        status: 'CARGADO',
        slotNumber: slotNum,
        physicallyScanned: true,
        reconciliationStatus: 'ESCANEADO',
        scannedAt: new Date().toISOString()
      };
    }

    handleUpdateDispatch({
      pallets: currentPallets,
      requestedPallets: updatedRequested,
      totalBoxes: currentPallets.reduce((sum, p) => sum + (p.folio ? (Number(p.cajas) || 0) : 0), 0)
    }, 'OCR Ventana Jumbo Registrado', `Folio ${result.folio} recibido en andén (#${slotNum})`);

    setIsOcrFolioOpen(false);
  };

  // OCR Instructivo confirmation handler (Structured data extraction without cold-chain or fake data)
  const handleApplyInstructivoOcrData = (
    data: InstructivoOcrData,
    fileInfo: { nombre: string; tamano: string; subidoEl: string; previewUrl?: string }
  ) => {
    if (!activeDispatch) return;

    const updates: Partial<Dispatch> = {};
    if (data.numeroInstructivo) updates.numeroInstructivo = data.numeroInstructivo;
    if (data.booking) updates.booking = data.booking;
    if (data.numeroContenedor) updates.numeroContenedor = data.numeroContenedor;
    if (data.tipoDespacho) updates.tipoDespacho = data.tipoDespacho as any;
    if (data.exportadora) updates.exportadora = data.exportadora;
    if (data.cliente) updates.clientName = data.cliente;
    if (data.consignatario) updates.consignatario = data.consignatario;
    if (data.nave) updates.nave = data.nave;
    if (data.naviera) updates.naviera = data.naviera;
    if (data.puertoZarpe) updates.puertoZarpe = data.puertoZarpe;
    if (data.puertoArribo) updates.puertoArribo = data.puertoArribo;
    if (data.planta) updates.plantName = data.planta;
    if (data.codigoPlanta) updates.plantCode = data.codigoPlanta;
    if (data.especie) updates.speciesName = data.especie;
    if (data.variedad) updates.varietyName = data.variedad;
    if (data.palletsSolicitados) updates.palletsCount = Number(data.palletsSolicitados);
    if (data.cajasSolicitadas) updates.totalBoxes = Number(data.cajasSolicitadas);

    const extraNotes = [
      data.booking ? `Booking: ${data.booking}` : '',
      data.mercado ? `Mercado: ${data.mercado}` : '',
      data.observaciones || ''
    ].filter(Boolean).join(' | ');

    if (extraNotes) {
      updates.observacionesTransporte = extraNotes;
    }

    // Link uploaded file record
    if (fileInfo?.nombre) {
      updates.documentoInstructivo = {
        nombre: fileInfo.nombre,
        tamano: fileInfo.tamano || '1.2 MB',
        subidoEl: fileInfo.subidoEl || new Date().toISOString()
      };
    }

    handleUpdateDispatch(
      updates,
      'OCR Instructivo Aplicado',
      `Instructivo ${data.numeroInstructivo || activeDispatch.numeroInstructivo} procesado con OCR`
    );
    setIsOcrInstructivoOpen(false);
  };

  // User Authentication Gate: registration or login required to enter the application
  if (!currentUser) {
    return (
      <AuthPortal
        onLogin={handleLogin}
        registeredUsers={registeredUsers}
        onRegisterUser={handleRegisterUser}
      />
    );
  }

  return (
    <div className="min-h-screen bg-[#F5F7FA] text-[#1F2937] flex flex-col font-sans selection:bg-[#004DB3] selection:text-white overflow-x-hidden">
      {/* Top Navbar: Clean, single horizontal bar */}
      <Navbar
        currentTab={currentTab}
        setCurrentTab={setCurrentTab}
        userRole={userRole}
        setUserRole={newRole => {
          setUserRole(newRole);
          if (currentUser) {
            handleUpdateUser({ ...currentUser, role: newRole });
          }
        }}
        dispatches={filteredDispatches}
        selectedDispatchId={selectedDispatchId}
        onSelectDispatch={id => handleOpenDispatchFlow(id)}
        alerts={filteredAlerts}
        onOpenSettings={() => setSettingsOpen(true)}
        onNewDispatch={handleCreateNewDispatch}
        currentUser={currentUser}
        onOpenProfile={() => setProfileOpen(true)}
        onLogout={handleLogout}
        onOpenSpotlight={() => setIsSpotlightOpen(true)}
        onToggleTerrenoMode={() => setCurrentTab(prev => (prev === 'terreno' ? 'dashboard' : 'terreno'))}
        onOpenOcrFolio={() => setIsOcrFolioOpen(true)}
        onOpenOcrInstructivo={() => setIsOcrInstructivoOpen(true)}
        onOpenAdminOcrDiagnostic={() => setIsAdminOcrDiagOpen(true)}
      />

      {/* Main Structural Body: Sidebar on Left + Content Workspace on Right */}
      <div className="flex flex-1 min-h-[calc(100vh-56px)]">
        {/* Left Navigation Sidebar (Hidden on mobile/tablet, visible on desktop) */}
        <Sidebar
          currentTab={currentTab}
          setCurrentTab={setCurrentTab}
          dispatches={filteredDispatches}
          alerts={filteredAlerts}
          userRole={userRole}
          currentUser={currentUser}
          isCollapsed={isSidebarCollapsed}
          onToggleCollapse={() => setIsSidebarCollapsed(prev => !prev)}
          activePlantName={plants.find(p => p && p.id === selectedPlantId)?.name || 'Planta Curicó'}
          activePlantCode={plants.find(p => p && p.id === selectedPlantId)?.code || 'CSG-1102'}
          onOpenOcrFolio={() => setIsOcrFolioOpen(true)}
          onOpenOcrInstructivo={() => setIsOcrInstructivoOpen(true)}
        />

        {/* Right Content Column */}
        <div className="flex-1 flex flex-col min-w-0 bg-[#F5F7FA]">
          {/* Global Multi-Tenant & Season/Species Scope Filter (Collapsible Accordion) */}
          <OrganizationSelector
            currentUser={currentUser}
            clients={clients}
            exporters={exporters}
            plants={plants}
            seasons={seasons}
            speciesList={speciesList}
            selectedClientId={selectedClientId}
            selectedExporterId={selectedExporterId}
            selectedPlantId={selectedPlantId}
            selectedSeasonId={selectedSeasonId}
            selectedSpeciesId={selectedSpeciesId}
            onSelectClient={setSelectedClientId}
            onSelectExporter={setSelectedExporterId}
            onSelectPlant={setSelectedPlantId}
            onSelectSeason={setSelectedSeasonId}
            onSelectSpecies={setSelectedSpeciesId}
          />

          {/* Main Content Area: pb-28 on mobile prevents 76px bottom bar from obscuring action buttons */}
          <main className="flex-1 w-full max-w-7xl mx-auto p-2.5 sm:p-5 lg:p-6 pb-28 lg:pb-6 overflow-y-auto overflow-x-hidden">
            {/* VIEW 0: Modo Terreno Andén (Alta Visibilidad, Táctil en Terreno) */}
            {currentTab === 'terreno' && (
              <TerrenoAndenView
                dispatches={filteredDispatches}
                selectedDispatchId={selectedDispatchId}
                onSelectDispatch={id => setSelectedDispatchId(id)}
                onUpdateDispatch={handleUpdateDispatch}
                onOpenFlow={(id, step) => handleOpenDispatchFlow(id, (step as DispatchStepId) || '01-instructivo')}
                onExitTerreno={() => setCurrentTab('dashboard')}
                onOpenOcrFolio={() => setIsOcrFolioOpen(true)}
                onOpenOcrInstructivo={() => setIsOcrInstructivoOpen(true)}
              />
            )}

            {/* VIEW 1: Operational Dashboard (Section 39 con KPIs Interactivos) */}
            {currentTab === 'dashboard' && (
              <DashboardView
                dispatches={filteredDispatches}
                alerts={filteredAlerts}
                userRole={userRole}
                onSelectDispatch={(id, step) => handleOpenDispatchFlow(id, (step as DispatchStepId) || '01-instructivo')}
                onNewDispatch={handleCreateNewDispatch}
                onNavigateToTab={tab => setCurrentTab(tab)}
                onOpenFolioAudit={handleOpenFolioAudit}
                onOpenOcrFolio={() => setIsOcrFolioOpen(true)}
                onOpenOcrInstructivo={() => setIsOcrInstructivoOpen(true)}
              />
            )}

            {/* VIEW 2: Operational Calendar */}
            {currentTab === 'calendario' && (
              <CalendarioView
                dispatches={filteredDispatches}
                onSelectDispatch={id => handleOpenDispatchFlow(id)}
                onNewDispatch={handleCreateNewDispatch}
                userRole={userRole}
              />
            )}

            {/* VIEW 3: Dispatches List */}
            {currentTab === 'despachos' && (
              <DespachosListView
                dispatches={filteredDispatches}
                onSelectDispatch={(id, step) => handleOpenDispatchFlow(id, (step as DispatchStepId) || '01-instructivo')}
                onNewDispatch={handleCreateNewDispatch}
                userRole={userRole}
              />
            )}

            {/* VIEW 4: Instructivos */}
            {currentTab === 'instructivos' && (
              <InstructivosView
                dispatches={filteredDispatches}
                onSelectDispatch={id => handleOpenDispatchFlow(id, '03-instructivo')}
                onNewDispatch={handleCreateNewDispatch}
              />
            )}

            {/* VIEW 5: Reportes */}
            {currentTab === 'reportes' && (
              <ReportesView
                dispatches={filteredDispatches}
                onSelectDispatchForReport={id => handleOpenDispatchFlow(id, '08-reporte-final')}
              />
            )}

            {/* VIEW 6: Documentos / Expedientes */}
            {currentTab === 'documentos' && (
              <DocumentosView
                dispatches={filteredDispatches}
                onSelectDispatch={id => handleOpenDispatchFlow(id, '08-reporte-final')}
              />
            )}

            {/* VIEW 7: Alertas y Errores */}
            {currentTab === 'alertas' && (
              <AlertasView
                alerts={filteredAlerts}
                onUpdateAlertStatus={handleUpdateAlertStatus}
                onSelectDispatch={id => handleOpenDispatchFlow(id)}
              />
            )}

            {/* VIEW 8: Admin Configuration & Branding Management */}
            {currentTab === 'configuracion' && (
              <ConfiguracionView
                currentUser={currentUser}
                onUpdateCurrentUser={handleUpdateUser}
                allUsers={registeredUsers}
                onUpdateAllUsers={setRegisteredUsers}
                onLogoutToLoginScreen={() => {
                  setCurrentUser(null);
                }}
              />
            )}

            {/* VIEW 9: 8-Stage Consecutive Consolidation Flow (ZAFIRO 2.0) */}
            {currentTab === 'flujo-despacho' && activeDispatch && (
          <div key={activeDispatch.id} className="space-y-5">
            {/* Visual 8-Stage Navigator with Mandatory Requirement Gate & Audited Exceptions */}
            <DispatchFlowNav
              currentStep={currentFlowStep}
              onSelectStep={step => setCurrentFlowStep(step)}
              dispatch={activeDispatch}
              userRole={userRole}
              currentUserName={activeUserName}
              onAuthorizeException={handleUpdateDispatch}
            />

            {/* 01. CREAR OPERACIÓN */}
            {currentFlowStep === '01-crear-operacion' && (
              <Step01CrearOperacion
                dispatch={activeDispatch}
                onUpdateDispatch={handleUpdateDispatch}
                onNext={goToNextStep}
                userRole={userRole}
                currentUserName={activeUserName}
              />
            )}

            {/* 02. RECEPCIÓN DE CONTENEDOR EN PATIO */}
            {currentFlowStep === '02-recepcion-contenedor' && (
              <Step02RecepcionContenedor
                dispatch={activeDispatch}
                allDispatches={dispatches}
                onUpdateDispatch={handleUpdateDispatch}
                onNext={goToNextStep}
                onPrev={goToPrevStep}
                userRole={userRole}
                currentUserName={activeUserName}
              />
            )}

            {/* 03. ASIGNACIÓN DE INSTRUCTIVO DE DESPACHO */}
            {currentFlowStep === '03-instructivo' && (
              <Step01Instructivo
                dispatch={activeDispatch}
                allDispatches={dispatches}
                onUpdateDispatch={handleUpdateDispatch}
                onNext={goToNextStep}
                onPrev={goToPrevStep}
                userRole={userRole}
              />
            )}

            {/* 04. RECEPCIÓN DE PALLETS EN ANDÉN (OCR Ventana Jumbo + Pulpa + Estado Físico) */}
            {currentFlowStep === '04-recepcion-pallets' && (
              <Step04RecepcionPallets
                dispatch={activeDispatch}
                allDispatches={dispatches}
                packagingCodes={packagingCodes}
                onUpdateDispatch={handleUpdateDispatch}
                onNext={goToNextStep}
                onPrev={goToPrevStep}
                userRole={userRole}
                currentUserName={activeUserName}
              />
            )}

            {/* 05. CARGA Y POSICIONAMIENTO EN CONTENEDOR */}
            {currentFlowStep === '05-carga-estiba' && (
              <Step07Ubicacion
                dispatch={activeDispatch}
                onUpdateDispatch={handleUpdateDispatch}
                onNext={goToNextStep}
                onPrev={goToPrevStep}
                userRole={userRole}
                packagingCodes={packagingCodes}
              />
            )}

            {/* 06. CIERRE DEL CONTENEDOR */}
            {currentFlowStep === '06-cierre-contenedor' && (
              <Step08Cierre
                dispatch={activeDispatch}
                onUpdateDispatch={handleUpdateDispatch}
                onNext={goToNextStep}
                onPrev={goToPrevStep}
                userRole={userRole}
              />
            )}

            {/* 07. VALIDACIÓN DOCUMENTAL */}
            {currentFlowStep === '07-validacion-documental' && (
              <Step09Validacion
                dispatch={activeDispatch}
                onUpdateDispatch={handleUpdateDispatch}
                onNext={goToNextStep}
                onPrev={goToPrevStep}
                onAddAlert={handleAddAlert}
                userRole={userRole}
              />
            )}

            {/* 08. REPORTE FINAL (Comparativo Pre-Salida + Envío + Expediente ZIP) */}
            {currentFlowStep === '08-reporte-final' && (
              <Step08ReporteFinal
                dispatch={activeDispatch}
                contacts={contacts}
                onUpdateDispatch={handleUpdateDispatch}
                onPrev={goToPrevStep}
                userRole={userRole}
                currentUserName={activeUserName}
              />
            )}
          </div>
        )}
          </main>

          {/* Footer */}
          <footer className="border-t border-slate-200 bg-white py-3 text-center text-xs text-slate-500 font-mono print:hidden">
            <p>ZAFIRO 2.0 • Plataforma de Operaciones de Terreno para Consolidación de Carga • Offline-Ready</p>
          </footer>
        </div>
      </div>

      {/* Universal Spotlight Search Modal (Cmd+K / Ctrl+K) */}
      <UniversalSpotlightSearch
        isOpen={isSpotlightOpen}
        onClose={() => setIsSpotlightOpen(false)}
        dispatches={filteredDispatches}
        onSelectDispatch={id => handleOpenDispatchFlow(id)}
        onOpenFolioAudit={handleOpenFolioAudit}
      />

      {/* Direct Folio 7-Point Audit Modal */}
      <FolioHistoryQueryModal
        isOpen={auditModalOpen}
        onClose={() => {
          setAuditModalOpen(false);
          setAuditModalFolio(undefined);
        }}
        clientId={activeDispatch?.clientId || 'client-default'}
        allDispatches={dispatches}
        initialFolio={auditModalFolio}
      />

      {/* Settings Modal (Packaging codes and WhatsApp Contacts) */}
      <SettingsModal
        isOpen={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        packagingCodes={packagingCodes}
        onUpdatePackagingCodes={setPackagingCodes}
        contacts={contacts}
        onUpdateContacts={setContacts}
      />

      {/* User Profile Modal */}
      {currentUser && (
        <UserProfileModal
          isOpen={profileOpen}
          onClose={() => setProfileOpen(false)}
          currentUser={currentUser}
          onUpdateUser={handleUpdateUser}
          onLogout={handleLogout}
        />
      )}

      {/* Fixed Mobile Bottom Navigation Bar (Thumb-Zone Field Ergonomics + 1-Tap OCR Camera) */}
      <MobileBottomNav
        currentTab={currentTab}
        setCurrentTab={setCurrentTab}
        dispatches={filteredDispatches}
        alerts={filteredAlerts}
        currentUser={currentUser}
        onOpenProfile={() => setProfileOpen(true)}
        onOpenSettings={() => setSettingsOpen(true)}
        onOpenOcrFolio={() => setIsOcrFolioOpen(true)}
        onOpenOcrInstructivo={() => setIsOcrInstructivoOpen(true)}
        onNewDispatch={handleCreateNewDispatch}
        onOpenSpotlight={() => setIsSpotlightOpen(true)}
        onLogout={handleLogout}
      />

      {/* Global OCR de Folios Modal (Cámara en Terreno + Selección de Candidatos + Ceros Iniciales) */}
      <OcrFolioScannerModal
        isOpen={isOcrFolioOpen}
        onClose={() => setIsOcrFolioOpen(false)}
        onConfirmFolio={handleConfirmScannedFolio}
        onSwitchToInstructivo={() => {
          setIsOcrFolioOpen(false);
          setIsOcrInstructivoOpen(true);
        }}
        dispatch={activeDispatch}
        allDispatches={dispatches}
        packagingCodes={packagingCodes}
        title="OCR de Folios – Cámara en Terreno y Reconocimiento"
      />

      {/* Global OCR de Instructivos Modal (Extracción Estructurada + Sin Datos Falsos + Validación Previa) */}
      <InstructivoOcrModal
        isOpen={isOcrInstructivoOpen}
        onClose={() => setIsOcrInstructivoOpen(false)}
        onApplyData={handleApplyInstructivoOcrData}
        clients={clients}
        exporters={exporters}
        plants={plants}
        currentInstructivoNumber={activeDispatch?.numeroInstructivo}
      />

      {/* Diagnóstico Técnico PaddleOCR.js (Exclusivo Administrador) */}
      <AdminOcrDiagnosticModal
        isOpen={isAdminOcrDiagOpen}
        onClose={() => setIsAdminOcrDiagOpen(false)}
        userRole={userRole}
      />
    </div>
  );
}
