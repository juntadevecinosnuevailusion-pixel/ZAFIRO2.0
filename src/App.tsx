import React, { useState, useEffect } from 'react';
import { Navbar } from './components/Navbar';
import { DispatchFlowNav, DispatchStepId } from './components/DispatchFlowNav';
import { DashboardView } from './components/views/DashboardView';
import { DespachosListView } from './components/views/DespachosListView';
import { DespachosPorPlantaView } from './components/views/DespachosPorPlantaView';
import { CalendarioPorPlantaView } from './components/views/CalendarioPorPlantaView';
import { FichaDespachoView } from './components/views/FichaDespachoView';
import { PlantPortalView } from './components/views/PlantPortalView';
import { InstructivosView } from './components/views/InstructivosView';
import { ReportesView } from './components/views/ReportesView';
import { DocumentosView } from './components/views/DocumentosView';
import { AlertasView } from './components/views/AlertasView';
import { ConfiguracionView } from './components/views/ConfiguracionView';
import { FunctionSelectorView } from './components/views/FunctionSelectorView';
import { PatioReceptionModule } from './components/views/PatioReceptionModule';
import { AndenValidationModule } from './components/views/AndenValidationModule';
import { CargaConsolidacionModule } from './components/views/CargaConsolidacionModule';
import { DespachosTabbedView } from './components/views/DespachosTabbedView';
import { ExpedientesReportesView } from './components/views/ExpedientesReportesView';
import { SettingsModal } from './components/modals/SettingsModal';
import { UserProfileModal } from './components/modals/UserProfileModal';
import { AuthPortal } from './components/auth/AuthPortal';

// Step components
import { Step01Instructivo } from './components/steps/Step01Instructivo';
import { Step02Transporte } from './components/steps/Step02Transporte';
import { Step03Carga } from './components/steps/Step03Carga';
import { Step04Termografos } from './components/steps/Step04Termografos';
import { Step05Contenedor } from './components/steps/Step05Contenedor';
import { Step06Inicio } from './components/steps/Step06Inicio';
import { Step07Ubicacion } from './components/steps/Step07Ubicacion';
import { Step08Cierre } from './components/steps/Step08Cierre';
import { Step09Validacion } from './components/steps/Step09Validacion';
import { Step10Reporte } from './components/steps/Step10Reporte';
import { Step11Envio } from './components/steps/Step11Envio';
import { Step12Archivo } from './components/steps/Step12Archivo';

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
import { Breadcrumbs } from './components/navigation/Breadcrumbs';
import { MobileBottomNav } from './components/navigation/MobileBottomNav';
import { UniversalSpotlightSearch } from './components/modals/UniversalSpotlightSearch';
import { TerrenoAndenView } from './components/views/TerrenoAndenView';
import { FolioHistoryQueryModal } from './components/requestedPallets/FolioHistoryQueryModal';
import { OcrFolioScannerModal, ScannedFolioResult } from './components/modals/OcrFolioScannerModal';
import { InstructivoOcrModal } from './components/steps/InstructivoOcrModal';
import { InstructivoOcrData } from './services/ocr/ocrTypes';
import { AdminOcrDiagnosticModal } from './components/ocr/AdminOcrDiagnosticModal';

// ZAFIRO — GESTIÓN DE FRÍO (FASE 1) VIEWS
import { GestionFrioPanel } from './components/gestionFrio/GestionFrioPanel';
import { ValidacionPalletsView } from './components/gestionFrio/ValidacionPalletsView';
import { PalletsObjetadosView } from './components/gestionFrio/PalletsObjetadosView';
import { PrecoolView } from './components/gestionFrio/PrecoolView';
import { HistorialProcesosView } from './components/gestionFrio/HistorialProcesosView';
import {
  FrigoCamera,
  CameraFloor,
  CameraSector,
  CameraElement,
  CameraMovement
} from './types/planimetria';
import {
  INITIAL_CAMERAS,
  INITIAL_FLOORS,
  INITIAL_SECTORS,
  INITIAL_ELEMENTS
} from './data/initialPlanimetria';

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

  const pathname = window.location.pathname;
  if (pathname.startsWith('/planta/')) {
    const token = pathname.split('/planta/')[1];
    return <PlantPortalView token={token} allDispatches={dispatches} />;
  }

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

  // Planimetry & Cold Room States
  const [cameras, setCameras] = useState<FrigoCamera[]>(() => {
    const saved = storageService.getItem<FrigoCamera[]>(STORAGE_KEYS.FRIGO_CAMERAS, INITIAL_CAMERAS);
    return Array.isArray(saved) && saved.length > 0 ? saved : INITIAL_CAMERAS;
  });

  const [floors, setFloors] = useState<CameraFloor[]>(() => {
    const saved = storageService.getItem<CameraFloor[]>(STORAGE_KEYS.CAMERA_FLOORS, INITIAL_FLOORS);
    return Array.isArray(saved) && saved.length > 0 ? saved : INITIAL_FLOORS;
  });

  const [sectors, setSectors] = useState<CameraSector[]>(() => {
    const saved = storageService.getItem<CameraSector[]>(STORAGE_KEYS.CAMERA_SECTORS, INITIAL_SECTORS);
    return Array.isArray(saved) && saved.length > 0 ? saved : INITIAL_SECTORS;
  });

  const [cameraElements, setCameraElements] = useState<CameraElement[]>(() => {
    const saved = storageService.getItem<CameraElement[]>(STORAGE_KEYS.CAMERA_ELEMENTS, INITIAL_ELEMENTS);
    return Array.isArray(saved) && saved.length > 0 ? saved : INITIAL_ELEMENTS;
  });

  const [cameraMovements, setCameraMovements] = useState<CameraMovement[]>(() => {
    const saved = storageService.getItem<CameraMovement[]>(STORAGE_KEYS.CAMERA_MOVEMENTS, []);
    return Array.isArray(saved) ? saved : [];
  });

  // Sync effect to save planimetry states
  useEffect(() => {
    storageService.setItem(STORAGE_KEYS.FRIGO_CAMERAS, cameras);
  }, [cameras]);

  useEffect(() => {
    storageService.setItem(STORAGE_KEYS.CAMERA_FLOORS, floors);
  }, [floors]);

  useEffect(() => {
    storageService.setItem(STORAGE_KEYS.CAMERA_SECTORS, sectors);
  }, [sectors]);

  useEffect(() => {
    storageService.setItem(STORAGE_KEYS.CAMERA_ELEMENTS, cameraElements);
  }, [cameraElements]);

  useEffect(() => {
    storageService.setItem(STORAGE_KEYS.CAMERA_MOVEMENTS, cameraMovements);
  }, [cameraMovements]);

  // Navigation & Role states
  const [activeMacroArea, setActiveMacroArea] = useState<'gestion-frio' | 'despacho'>('despacho');
  const [currentTab, setCurrentTab] = useState<string>('dashboard');
  const [selectedFolioForHistory, setSelectedFolioForHistory] = useState<string>('');
  const [userRole, setUserRole] = useState<UserRole>(() => {
    return currentUser ? currentUser.role : 'PRESTADOR';
  });
  const [selectedDispatchId, setSelectedDispatchId] = useState<string>(dispatches[0]?.id || 'disp-001');
  const [activeFichaDispatchId, setActiveFichaDispatchId] = useState<string | null>(null);
  const [currentFlowStep, setCurrentFlowStep] = useState<DispatchStepId>('01-crear-operacion');
  const [settingsOpen, setSettingsOpen] = useState<boolean>(false);

  const handleOpenFichaDispatch = (dispatchId: string) => {
    setActiveFichaDispatchId(dispatchId);
    setCurrentTab('ficha-despacho');
  };

  // New UI/UX Overhaul states (Sidebar, Universal Spotlight, Terreno Mode, Folio Audit)
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState<boolean>(false);
  const [isSpotlightOpen, setIsSpotlightOpen] = useState<boolean>(false);
  const [auditModalOpen, setAuditModalOpen] = useState<boolean>(false);
  const [auditModalFolio, setAuditModalFolio] = useState<string | undefined>(undefined);
  const [isOcrFolioOpen, setIsOcrFolioOpen] = useState<boolean>(false);
  const [isOcrInstructivoOpen, setIsOcrInstructivoOpen] = useState<boolean>(false);
  const [isAdminOcrDiagOpen, setIsAdminOcrDiagOpen] = useState<boolean>(false);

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

  // Update active dispatch helper with automatic audit trail recording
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
              currentUser
                ? `${currentUser.nombreCompleto} (${currentUser.empresa})`
                : 'Operador de Despacho (Terreno / Andén)',
              userRole,
              auditAction,
              auditValue || 'Modificación registrada',
              { entity: 'Dispatch', entityId: selectedDispatchId }
            );
            updatedLogs.push(newAudit);
          }

          return {
            ...d,
            ...updates,
            auditLogs: updatedLogs,
            auditTrail: updatedLogs
          };
        }
        return d;
      })
    );
  };

  // Create new dispatch handler with Multi-Tenant Assignment (N° Despacho is NOT assigned until Inicio de Carga)
  const handleCreateNewDispatch = () => {
    const newId = `disp-${Date.now()}`;
    const initialInst = `INST-${Math.floor(100 + Math.random() * 900)}`;

    // Resolve target organizational context
    const targetPlantId = selectedPlantId !== 'ALL'
      ? selectedPlantId
      : (currentUser?.authorizedPlantIds?.[0] || currentUser?.plantId || 'plt-curico');
    const plantObj = plants.find(p => p && p.id === targetPlantId) || plants[0];
    const exporterObj = exporters.find(e => e && e.id === plantObj?.exporterId) || exporters[0];
    const clientObj = clients.find(c => c && c.id === plantObj?.clientId) || clients[0];
    const configObj = serviceConfigs.find(s => s && s.plantId === plantObj?.id);

    const newDispatch: Dispatch = {
      id: newId,
      clientId: clientObj?.id || 'cli-01',
      clientName: clientObj?.name || 'FRUTAS DEL VALLE S.A.',
      exporterId: exporterObj?.id || 'exp-01',
      exporterName: exporterObj?.name || 'Exportadora San Francisco S.A.',
      plantId: plantObj?.id || 'plt-curico',
      plantName: plantObj?.name || 'PLANTA CURICÓ',
      plantCode: plantObj?.code || 'PLT-1102',
      serviceConfigurationId: configObj?.id || plantObj?.serviceConfigurationId || 'srv-01',
      correlativo: '', // N° de Despacho no se registra hasta que se dé inicio a este desde Inicio de Carga
      numeroInstructivo: initialInst,
      registrationName: `PENDIENTE-${initialInst}-SIN-CTN`,
      tipoDespacho: 'MARÍTIMO',
      exportadora: exporterObj?.name || 'Exportadora San Francisco S.A.',
      consignatario: 'FRUIT IMPORTERS GLOBAL',
      nave: 'CMA CGM CHEROKEE',
      naviera: 'HAPAG-LLOYD',
      puertoZarpe: 'SAN ANTONIO, CHILE',
      puertoArribo: 'SHANGHAI',
      fechaProgramada: new Date().toISOString().substring(0, 10),
      palletsCount: configObj?.defaultPalletCapacity || 20,
      totalBoxes: (configObj?.defaultPalletCapacity || 20) * 160,
      status: 'Programado',
      pallets: Array.from({ length: configObj?.defaultPalletCapacity || 20 }, (_, i) => ({
        id: `plt-${i + 1}`,
        slotNumber: i + 1,
        folio: '',
        especie: 'CEREZAS',
        variedad: 'LAPINS',
        calibre: '2JD',
        color: 'DARK',
        codigoEmbalaje: '123',
        nombreEtiqueta: 'Caja 5 kg',
        cajas: 160,
        temperatura: 1.8,
        physicallyScanned: false
      })),
      auditLogs: [
        auditService.createAuditLog(
          currentUser
            ? `${currentUser.nombreCompleto} (${currentUser.empresa})`
            : (userRole === 'PRESTADOR' ? 'Operador de Despacho (HE Servicios)' : 'Exportadora San Francisco'),
          userRole,
          'Creación de Instructivo',
          `Instructivo ${initialInst} programado para ${plantObj?.name || 'Planta'} (${plantObj?.code || 'Planta'}). N° de Despacho oficial se asignará formalmente al dar Inicio a la Carga.`,
          { entity: 'Dispatch', entityId: newId }
        )
      ]
    };

    setDispatches(prev => [newDispatch, ...prev]);
    setSelectedDispatchId(newId);
    setCurrentFlowStep('01-crear-operacion');
    setCurrentTab('flujo-despacho');
  };

  // Switch to flow tab when a dispatch is selected from anywhere
  const handleOpenDispatchFlow = (dispatchId: string, initialStep?: DispatchStepId) => {
    setSelectedDispatchId(dispatchId);
    if (initialStep) {
      setCurrentFlowStep(initialStep);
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

  // Step flow advancement (9 Stages Reorganization)
  const flowSequenceAdminOrTerreno: DispatchStepId[] = [
    '01-crear-operacion',
    '02-recepcion-patio',
    '03-asignacion-instructivo',
    '04-recepcion-andhen',
    '05-carga-posicionamiento',
    '06-cierre-contenedor',
    '07-validacion-documental',
    '08-reporte-final'
  ];

  const flowSequenceCliente: DispatchStepId[] = [
    '01-crear-operacion',
    '02-recepcion-patio',
    '03-asignacion-instructivo',
    '04-recepcion-andhen',
    '05-carga-posicionamiento',
    '06-cierre-contenedor',
    '07-validacion-documental',
    '08-reporte-final'
  ];

  const flowSequence = flowSequenceAdminOrTerreno;

  const goToNextStep = () => {
    const currentIndex = flowSequence.indexOf(currentFlowStep);
    if (currentIndex >= 0 && currentIndex < flowSequence.length - 1) {
      setCurrentFlowStep(flowSequence[currentIndex + 1]);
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
    const existing = currentPallets[targetIndex] || {};

    currentPallets[targetIndex] = {
      ...existing,
      id: existing.id || `plt-${slotNum}`,
      slotNumber: slotNum,
      folio: String(result.folio).trim(),
      especie: result.especie || existing.especie || activeDispatch.speciesName || 'CEREZAS',
      variedad: result.variedad || existing.variedad || activeDispatch.varietyName || 'LAPINS',
      calibre: result.calibre || existing.calibre || '2JD',
      color: result.color || existing.color || 'DARK',
      codigoEmbalaje: result.codigoEmbalaje || existing.codigoEmbalaje || '123',
      nombreEtiqueta: result.nombreEtiqueta || existing.nombreEtiqueta || 'Caja 5 kg',
      cajas: Number(result.cajas) || existing.cajas || 160,
      temperatura: result.temperatura !== undefined ? Number(result.temperatura) : (existing.temperatura ?? 1.8),
      fotoPalletUrl: result.fotoUrl || existing.fotoPalletUrl,
      physicallyScanned: true,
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
        boxes: Number(result.cajas) || updatedRequested[reqMatchIdx].boxes,
        codigoEmbalaje: result.codigoEmbalaje || updatedRequested[reqMatchIdx].codigoEmbalaje,
        nombreEtiqueta: result.nombreEtiqueta || updatedRequested[reqMatchIdx].nombreEtiqueta,
        temperatura: result.temperatura !== undefined ? Number(result.temperatura) : updatedRequested[reqMatchIdx].temperatura,
        status: 'CARGADO',
        slotNumber: slotNum,
        physicallyScanned: true,
        reconciliationStatus: 'CARGADO',
        scannedAt: new Date().toISOString()
      };
    } else if (cleanScanFolio) {
      // Auto-register folio in the app even if not previously in the request
      updatedRequested.push({
        id: `rp-${Date.now()}-${Math.random().toString(36).substr(2, 6)}`,
        dispatchId: activeDispatch.id,
        folio: cleanScanFolio,
        speciesName: result.especie || activeDispatch.speciesName || 'CEREZAS',
        varietyName: result.variedad || activeDispatch.varietyName || 'LAPINS',
        caliber: result.calibre || '2JD',
        boxes: Number(result.cajas) || 160,
        codigoEmbalaje: result.codigoEmbalaje || '123',
        nombreEtiqueta: result.nombreEtiqueta || 'Caja 5 kg',
        temperatura: result.temperatura !== undefined ? Number(result.temperatura) : 1.8,
        clientId: activeDispatch.clientId || 'client-default',
        exporterId: activeDispatch.exporterId || '',
        plantId: activeDispatch.plantId || '',
        origin: 'OCR',
        status: 'NUEVO',
        physicallyScanned: true,
        slotNumber: slotNum,
        reconciliationStatus: 'CARGADO',
        scannedAt: new Date().toISOString(),
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      });
    }

    handleUpdateDispatch({
      pallets: currentPallets,
      requestedPallets: updatedRequested,
      totalBoxes: currentPallets.reduce((sum, p) => sum + (p.folio ? (p.cajas || 160) : 0), 0)
    }, 'OCR Folio Registrado', `Folio ${result.folio} asignado en posición Slot #${slotNum}`);

    setIsOcrFolioOpen(false);
  };

  // OCR Instructivo confirmation handler (Structured data extraction without fake data)
  const handleApplyInstructivoOcrData = (
    data: InstructivoOcrData,
    fileInfo: { nombre: string; tamano: string; subidoEl: string; previewUrl?: string }
  ) => {
    if (!activeDispatch) return;

    const updates: Partial<Dispatch> = {};
    if (data.numeroInstructivo) updates.numeroInstructivo = data.numeroInstructivo;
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
      data.temperaturaSetPoint ? `SetPoint Temp: ${data.temperaturaSetPoint}` : '',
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
    <div className="min-h-screen bg-[#F3F6FA] text-[#172B3A] flex flex-col font-sans selection:bg-[#1765D1] selection:text-white overflow-x-hidden">
      {/* Top Navbar: Clean, single horizontal bar */}
      <Navbar
        currentTab={currentTab}
        setCurrentTab={setCurrentTab}
        activeMacroArea={activeMacroArea}
        onChangeMacroArea={setActiveMacroArea}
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
          activeMacroArea={activeMacroArea}
          onChangeMacroArea={setActiveMacroArea}
          dispatches={filteredDispatches}
          alerts={filteredAlerts}
          userRole={userRole}
          currentUser={currentUser}
          isCollapsed={isSidebarCollapsed}
          onToggleCollapse={() => setIsSidebarCollapsed(prev => !prev)}
          activePlantName={plants.find(p => p && p.id === selectedPlantId)?.name || 'Planta Curicó'}
          activePlantCode={plants.find(p => p && p.id === selectedPlantId)?.code || 'PLT-1102'}
          onOpenOcrFolio={() => setIsOcrFolioOpen(true)}
          onOpenOcrInstructivo={() => setIsOcrInstructivoOpen(true)}
        />

        {/* Right Content Column */}
        <div className="flex-1 flex flex-col min-w-0 bg-[#F3F6FA]">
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

          {/* Desktop Breadcrumbs Bar (Requirement 8) */}
          <Breadcrumbs
            currentTab={currentTab}
            onNavigateTab={tab => setCurrentTab(tab)}
            activeMacroArea={activeMacroArea}
            selectedDispatchCorrelativo={
              dispatches.find(d => d.id === selectedDispatchId)?.correlativo
            }
            selectedFolio={selectedFolioForHistory}
            activePlantName={plants.find(p => p && p.id === selectedPlantId)?.name || 'Planta Curicó'}
            activeSeasonCode={seasons.find(s => s && s.id === selectedSeasonId)?.seasonCode}
          />

          {/* Main Content Area: pb-24 on mobile prevents bottom bar from obscuring action buttons */}
          <main className="flex-1 w-full max-w-7xl mx-auto p-2.5 sm:p-5 lg:p-6 pb-24 lg:pb-6 overflow-y-auto overflow-x-hidden">


            {/* VIEW -1: 3 Funciones Operativas Selector */}
            {currentTab === 'function-selector' && (
              <FunctionSelectorView
                currentUser={currentUser}
                activePlant={plants.find(p => p && p.id === selectedPlantId)}
                onSelectFunction={funcId => {
                  if (funcId === 'PATIO_RECEPTION') setCurrentTab('patio-reception');
                  else if (funcId === 'ANDEN_VALIDATION') setCurrentTab('anden-validation');
                  else if (funcId === 'CARGA_ESTIBA') setCurrentTab('carga-consolidacion');
                }}
              />
            )}

            {/* VIEW -2: Patio Reception Module */}
            {currentTab === 'patio-reception' && (
              <PatioReceptionModule
                currentUser={currentUser}
                activePlant={plants.find(p => p && p.id === selectedPlantId)}
                onBackToSelector={() => setCurrentTab('function-selector')}
              />
            )}

            {/* VIEW -3: Anden Validation Module */}
            {currentTab === 'anden-validation' && (
              <AndenValidationModule
                currentUser={currentUser}
                activePlant={plants.find(p => p && p.id === selectedPlantId)}
                onBackToSelector={() => setCurrentTab('function-selector')}
              />
            )}

            {/* VIEW -4: Carga Consolidacion Module */}
            {currentTab === 'carga-consolidacion' && (
              <CargaConsolidacionModule
                currentUser={currentUser}
                activePlant={plants.find(p => p && p.id === selectedPlantId)}
                dispatches={filteredDispatches}
                selectedDispatchId={selectedDispatchId}
                onSelectDispatch={id => setSelectedDispatchId(id)}
                onBackToSelector={() => setCurrentTab('function-selector')}
              />
            )}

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


            {/* VIEW 3: Despachos Consolidados (Lista / Calendario) */}
            {currentTab === 'despachos' && (
              <DespachosTabbedView
                dispatches={filteredDispatches}
                alerts={filteredAlerts}
                userRole={userRole}
                onSelectDispatch={(id, step) => handleOpenDispatchFlow(id, (step as DispatchStepId) || '01-crear-operacion')}
                onNewDispatch={handleCreateNewDispatch}
              />
            )}

            {/* VIEW 4: Instructivos de Carga */}
            {currentTab === 'instructivos' && (
              <InstructivosView
                dispatches={filteredDispatches}
                onSelectDispatch={id => handleOpenDispatchFlow(id, '03-asignacion-instructivo')}
                onNewDispatch={handleCreateNewDispatch}
                onScanInstructivo={() => setIsOcrInstructivoOpen(true)}
              />
            )}

            {/* VIEW 6: Expedientes & Reportes */}
            {currentTab === 'documentos-reportes' && (
              <ExpedientesReportesView
                dispatches={filteredDispatches}
                onSelectDispatch={(id, step) => handleOpenDispatchFlow(id, (step as DispatchStepId) || '01-crear-operacion')}
                onSelectDispatchForReport={id => handleOpenDispatchFlow(id, '08-reporte-final')}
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

            {/* VIEW 9: 11-Step Dispatch Flow Execution */}
            {currentTab === 'flujo-despacho' && activeDispatch && (
          <div key={activeDispatch.id} className="space-y-6">
            {/* Visual Step Navigator */}
            <DispatchFlowNav
              currentStep={currentFlowStep}
              onSelectStep={step => setCurrentFlowStep(step)}
              dispatch={activeDispatch}
              userRole={userRole}
            />

            {/* 8 Operational Stages Flow Components */}
            {currentFlowStep === '01-crear-operacion' && (
              <Step01Instructivo
                dispatch={activeDispatch}
                onUpdateDispatch={handleUpdateDispatch}
                onNext={goToNextStep}
                userRole={userRole}
              />
            )}

            {currentFlowStep === '02-recepcion-patio' && (
              <Step02Transporte
                dispatch={activeDispatch}
                onUpdateDispatch={handleUpdateDispatch}
                onNext={goToNextStep}
                onPrev={goToPrevStep}
                userRole={userRole}
              />
            )}

            {currentFlowStep === '03-asignacion-instructivo' && (
              <Step05Contenedor
                dispatch={activeDispatch}
                onUpdateDispatch={handleUpdateDispatch}
                onNext={goToNextStep}
                onPrev={goToPrevStep}
                userRole={userRole}
              />
            )}

            {currentFlowStep === '04-recepcion-andhen' && (
              <Step03Carga
                dispatch={activeDispatch}
                onUpdateDispatch={handleUpdateDispatch}
                onNext={goToNextStep}
                onPrev={goToPrevStep}
                packagingCodes={packagingCodes}
                userRole={userRole}
              />
            )}

            {currentFlowStep === '05-carga-posicionamiento' && (
              <div className="space-y-6">
                <Step07Ubicacion
                  dispatch={activeDispatch}
                  onUpdateDispatch={handleUpdateDispatch}
                  onNext={() => {}}
                  onPrev={goToPrevStep}
                  userRole={userRole}
                  packagingCodes={packagingCodes}
                />
                <Step04Termografos
                  dispatch={activeDispatch}
                  onUpdateDispatch={handleUpdateDispatch}
                  onNext={goToNextStep}
                  onPrev={() => {}}
                  userRole={userRole}
                />
              </div>
            )}

            {currentFlowStep === '06-cierre-contenedor' && (
              <Step08Cierre
                dispatch={activeDispatch}
                onUpdateDispatch={handleUpdateDispatch}
                onNext={goToNextStep}
                onPrev={goToPrevStep}
                userRole={userRole}
              />
            )}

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

            {currentFlowStep === '08-reporte-final' && (
              <div className="space-y-6">
                <Step10Reporte
                  dispatch={activeDispatch}
                  onUpdateDispatch={handleUpdateDispatch}
                  onNext={() => {}}
                  onPrev={goToPrevStep}
                  userRole={userRole}
                />
                <Step11Envio
                  dispatch={activeDispatch}
                  onUpdateDispatch={handleUpdateDispatch}
                  onNext={() => {}}
                  onPrev={() => {}}
                  contacts={contacts}
                  userRole={userRole}
                />
                <Step12Archivo
                  dispatch={activeDispatch}
                  onPrev={goToNextStep}
                  userRole={userRole}
                />
              </div>
            )}
          </div>
        )}
          </main>

          {/* Footer */}
          <footer className="border-t border-slate-200 bg-white py-3 text-center text-xs text-slate-500 font-mono print:hidden">
            <p>ZAFIRO DESPACHO • Sistema de Logística y Trazabilidad de Fruta Fresca de Exportación • Temporada 2026</p>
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

      {/* Fixed Mobile Bottom Navigation Bar (Operational Mobile-First) */}
      <MobileBottomNav
        currentTab={currentTab}
        setCurrentTab={setCurrentTab}
        activeMacroArea={activeMacroArea}
        onChangeMacroArea={setActiveMacroArea}
        dispatches={filteredDispatches}
        alerts={filteredAlerts}
        currentUser={currentUser}
        onOpenProfile={() => setProfileOpen(true)}
        onOpenSettings={() => setSettingsOpen(true)}
        onLogout={handleLogout}
      />

      {/* Global OCR de Folios Modal (Cámara en Terreno + Selección de Candidatos + Ceros Iniciales) */}
      <OcrFolioScannerModal
        isOpen={isOcrFolioOpen}
        onClose={() => setIsOcrFolioOpen(false)}
        onConfirmFolio={handleConfirmScannedFolio}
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
