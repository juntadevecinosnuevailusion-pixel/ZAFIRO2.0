import { BrandingSettings } from '../types';
import { ZAFIRO_LOGO } from '../assets/logo';

export const BRANDING_STORAGE_KEY = 'zafiro_branding_settings_v1';

export const DEFAULT_BRANDING_SETTINGS: BrandingSettings = {
  loginImageUrl: ZAFIRO_LOGO,
  loginImageMode: 'contain',
  loginImageScale: 'large',
  brandTitle: 'ZAFIRO Logistic & Cargo',
  brandTagline: 'Logística y trazabilidad de fruta fresca',
  applyToAppNavbar: false,
  lastUpdated: new Date().toISOString(),
  updatedBy: 'Sistema'
};

export interface BrandingPreset {
  id: string;
  name: string;
  description: string;
  imageUrl: string;
  mode: 'contain' | 'cover' | 'banner';
  previewBadge: string;
}

export const BRANDING_PRESETS: BrandingPreset[] = [
  {
    id: 'preset-oficial',
    name: 'Oficial ZAFIRO 3D',
    description: 'Emblema oficial con cereza de exportación, buque portacontenedor, avión y camión.',
    imageUrl: ZAFIRO_LOGO,
    mode: 'contain',
    previewBadge: 'OFICIAL'
  },
  {
    id: 'preset-cherry-export',
    name: 'Consolidación & Exportación',
    description: 'Estilo operativo de terreno enfocado en consolidación de carga y trazabilidad en andén.',
    imageUrl: 'https://images.unsplash.com/photo-1528825871115-3581a5387919?auto=format&fit=crop&w=900&q=80',
    mode: 'cover',
    previewBadge: 'CONSOLIDACIÓN'
  },
  {
    id: 'preset-port-logistics',
    name: 'Terminal Portuario & Reefer',
    description: 'Enfoque en contenedores refrigerados marítimos y logística internacional.',
    imageUrl: 'https://images.unsplash.com/photo-1586528116311-ad8dd3c8310d?auto=format&fit=crop&w=900&q=80',
    mode: 'cover',
    previewBadge: 'MARÍTIMO'
  },
  {
    id: 'preset-tech-dark',
    name: 'Zafiro Deep Tech Blue',
    description: 'Geometría minimalista azul cobalto con simbología de trazabilidad digital.',
    imageUrl: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=900&q=80',
    mode: 'contain',
    previewBadge: 'MINIMALISTA'
  }
];

/**
 * Obtiene la configuración actual de marca desde localStorage o valor por defecto
 */
export function getBrandingSettings(): BrandingSettings {
  try {
    const raw = localStorage.getItem(BRANDING_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        ...DEFAULT_BRANDING_SETTINGS,
        ...parsed,
        loginImageUrl: parsed.loginImageUrl || ZAFIRO_LOGO
      };
    }
  } catch (e) {
    console.warn('Error reading branding settings from localStorage:', e);
  }
  return DEFAULT_BRANDING_SETTINGS;
}

/**
 * Guarda la configuración de marca en localStorage, notifica a listeners y sincroniza con backend
 */
export function saveBrandingSettings(settings: BrandingSettings): boolean {
  try {
    const payload: BrandingSettings = {
      ...settings,
      lastUpdated: new Date().toISOString()
    };

    // Almacenar en localStorage
    try {
      localStorage.setItem(BRANDING_STORAGE_KEY, JSON.stringify(payload));
    } catch (storageError) {
      console.warn('LocalStorage quota limit reached, saving in memory and backend:', storageError);
    }
    
    // Disparar evento en la ventana para sincronización reactiva inmediata en toda la UI
    window.dispatchEvent(new CustomEvent('zafiro_branding_changed', { detail: payload }));

    // Sincronizar en segundo plano con el servidor
    fetch('/api/settings/branding', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    }).catch(err => {
      console.warn('Backend sync branding notice:', err);
    });

    return true;
  } catch (e) {
    console.error('Error saving branding settings:', e);
    return false;
  }
}

/**
 * Restablece la configuración de marca al valor oficial por defecto
 */
export function resetBrandingSettings(user = 'Administrador'): BrandingSettings {
  const reset: BrandingSettings = {
    ...DEFAULT_BRANDING_SETTINGS,
    lastUpdated: new Date().toISOString(),
    updatedBy: user
  };
  saveBrandingSettings(reset);
  return reset;
}
