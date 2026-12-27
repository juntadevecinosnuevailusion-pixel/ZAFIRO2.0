import React, { useState } from 'react';
import {
  ScanLine,
  FileText,
  Plus,
  Trash2,
  RotateCcw,
  CheckCircle2,
  Save,
  Sliders
} from 'lucide-react';
import {
  JumboLabelProfile,
  DEFAULT_JUMBO_PROFILES,
  getJumboLabelProfiles,
  saveJumboLabelProfiles
} from '../../services/ocr/jumboLabelProfiles';
import {
  InstructivoProfile,
  DEFAULT_INSTRUCTIVO_PROFILES,
  getInstructivoProfiles,
  saveInstructivoProfiles
} from '../../services/ocr/instructivoProfiles';

export const OcrProfilesManager: React.FC = () => {
  const [subTab, setSubTab] = useState<'jumbo' | 'instructivo'>('jumbo');
  const [jumboProfiles, setJumboProfiles] = useState<JumboLabelProfile[]>(() => getJumboLabelProfiles());
  const [instProfiles, setInstProfiles] = useState<InstructivoProfile[]>(() => getInstructivoProfiles());
  const [toast, setToast] = useState<string | null>(null);

  // Form nuevo perfil Ventana Jumbo
  const [newJumboName, setNewJumboName] = useState('');
  const [newJumboExporters, setNewJumboExporters] = useState('');
  const [newJumboDesc, setNewJumboDesc] = useState('');
  const [newJumboFolioRx, setNewJumboFolioRx] = useState(
    '(?:FOLIO|TARJA|PALLET\\s*ID)\\s*[:.#-]?\\s*(0*[A-Z0-9-]{4,18})'
  );
  const [newJumboCajasRx, setNewJumboCajasRx] = useState(
    '(?:CAJAS|CJS|BOXES)\\s*[:.#-]?\\s*(\\d{1,4})\\b'
  );

  // Form nuevo perfil Instructivo
  const [newInstName, setNewInstName] = useState('');
  const [newInstKeywords, setNewInstKeywords] = useState('');
  const [newInstDesc, setNewInstDesc] = useState('');
  const [newInstNumberRx, setNewInstNumberRx] = useState(
    '(?:INSTRUCTIVO|ORDEN\\s*DE\\s*DESPACHO|REF)\\s*[:.#-]?\\s*([A-Z0-9/_-]{3,22})'
  );

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  const handleAddJumboProfile = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newJumboName.trim()) return;

    const base = DEFAULT_JUMBO_PROFILES[0];
    const created: JumboLabelProfile = {
      ...base,
      id: `jumbo-custom-${Date.now()}`,
      name: newJumboName.trim(),
      description: newJumboDesc.trim() || 'Perfil personalizado de etiqueta Ventana Jumbo',
      exporterMatch: newJumboExporters
        .split(',')
        .map(s => s.trim().toUpperCase())
        .filter(Boolean),
      folioRegexes: newJumboFolioRx.trim()
        ? [newJumboFolioRx.trim(), ...base.folioRegexes]
        : [...base.folioRegexes],
      cajasRegexes: newJumboCajasRx.trim()
        ? [newJumboCajasRx.trim(), ...base.cajasRegexes]
        : [...base.cajasRegexes],
      active: true
    };

    const next = [...jumboProfiles, created];
    setJumboProfiles(next);
    saveJumboLabelProfiles(next);
    setNewJumboName('');
    setNewJumboExporters('');
    setNewJumboDesc('');
    notify(`Perfil Ventana Jumbo "${created.name}" guardado.`);
  };

  const handleToggleJumbo = (id: string) => {
    const next = jumboProfiles.map(p => (p.id === id ? { ...p, active: !p.active } : p));
    setJumboProfiles(next);
    saveJumboLabelProfiles(next);
  };

  const handleDeleteJumbo = (id: string) => {
    const next = jumboProfiles.filter(p => p.id !== id);
    if (next.length === 0) return;
    setJumboProfiles(next);
    saveJumboLabelProfiles(next);
    notify('Perfil Ventana Jumbo eliminado.');
  };

  const handleResetJumbo = () => {
    setJumboProfiles(DEFAULT_JUMBO_PROFILES);
    saveJumboLabelProfiles(DEFAULT_JUMBO_PROFILES);
    notify('Perfiles Ventana Jumbo restaurados a valores base.');
  };

  const handleAddInstProfile = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newInstName.trim()) return;

    const base = DEFAULT_INSTRUCTIVO_PROFILES[0];
    const created: InstructivoProfile = {
      ...base,
      id: `inst-custom-${Date.now()}`,
      name: newInstName.trim(),
      description: newInstDesc.trim() || 'Perfil personalizado de instructivo de exportación',
      exporterKeywords: newInstKeywords
        .split(',')
        .map(s => s.trim().toUpperCase())
        .filter(Boolean),
      fieldRegexes: {
        ...base.fieldRegexes,
        numeroInstructivo: newInstNumberRx.trim()
          ? [newInstNumberRx.trim(), ...base.fieldRegexes.numeroInstructivo]
          : [...base.fieldRegexes.numeroInstructivo]
      },
      active: true
    };

    const next = [...instProfiles, created];
    setInstProfiles(next);
    saveInstructivoProfiles(next);
    setNewInstName('');
    setNewInstKeywords('');
    setNewInstDesc('');
    notify(`Perfil Instructivo "${created.name}" guardado.`);
  };

  const handleToggleInst = (id: string) => {
    const next = instProfiles.map(p => (p.id === id ? { ...p, active: !p.active } : p));
    setInstProfiles(next);
    saveInstructivoProfiles(next);
  };

  const handleDeleteInst = (id: string) => {
    const next = instProfiles.filter(p => p.id !== id);
    if (next.length === 0) return;
    setInstProfiles(next);
    saveInstructivoProfiles(next);
    notify('Perfil de Instructivo eliminado.');
  };

  const handleResetInst = () => {
    setInstProfiles(DEFAULT_INSTRUCTIVO_PROFILES);
    saveInstructivoProfiles(DEFAULT_INSTRUCTIVO_PROFILES);
    notify('Perfiles de Instructivos restaurados a valores base.');
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="bg-white border border-[#A8B5C4] rounded-2xl p-5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#004DB3]/10 text-[#004DB3] border border-[#004DB3]/20 flex items-center justify-center shrink-0">
            <Sliders className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-black text-slate-900">
              Perfiles Configurables PaddleOCR (Ventana Jumbo & Instructivos)
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              Adapte patrones de extracción por exportadora o planta sin modificar código. Conserva ceros iniciales y marca campos ilegibles sin inventar datos.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl border border-slate-200">
          <button
            type="button"
            onClick={() => setSubTab('jumbo')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition cursor-pointer ${
              subTab === 'jumbo' ? 'bg-[#004DB3] text-white' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <ScanLine className="w-3.5 h-3.5" />
            <span>Ventana Jumbo ({jumboProfiles.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab('instructivo')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition cursor-pointer ${
              subTab === 'instructivo' ? 'bg-[#004DB3] text-white' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Instructivos ({instProfiles.length})</span>
          </button>
        </div>
      </div>

      {toast && (
        <div className="bg-emerald-50 border border-emerald-300 text-emerald-900 rounded-xl px-4 py-2.5 text-xs font-bold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      {subTab === 'jumbo' ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {/* Lista de perfiles Jumbo */}
          <div className="lg:col-span-2 bg-white border border-[#A8B5C4] rounded-2xl p-5 space-y-3">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-xs font-black uppercase tracking-wider text-slate-800">
                Perfiles de Etiquetas Ventana Jumbo
              </h3>
              <button
                type="button"
                onClick={handleResetJumbo}
                className="text-xs font-bold text-slate-600 hover:text-[#004DB3] flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Restaurar base
              </button>
            </div>

            <div className="space-y-2.5">
              {jumboProfiles.map(p => (
                <div
                  key={p.id}
                  className="p-3.5 rounded-xl border border-slate-200 bg-slate-50 flex flex-col sm:flex-row sm:items-start justify-between gap-3"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-sm text-slate-900">{p.name}</span>
                      <span
                        className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded ${
                          p.active
                            ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                            : 'bg-slate-200 text-slate-600'
                        }`}
                      >
                        {p.active ? 'ACTIVO' : 'INACTIVO'}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600">{p.description}</p>
                    {p.exporterMatch && p.exporterMatch.length > 0 && (
                      <div className="flex flex-wrap gap-1 pt-1">
                        {p.exporterMatch.map(exp => (
                          <span
                            key={exp}
                            className="text-[10px] font-mono bg-blue-50 text-[#004DB3] border border-blue-200 px-1.5 py-0.5 rounded"
                          >
                            {exp}
                          </span>
                        ))}
                      </div>
                    )}
                    <p className="text-[10px] font-mono text-slate-500 break-all pt-1">
                      Regex Folio: {p.folioRegexes[0]}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleToggleJumbo(p.id)}
                      className="px-2.5 py-1.5 text-xs font-bold rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 cursor-pointer"
                    >
                      {p.active ? 'Desactivar' : 'Activar'}
                    </button>
                    {p.id.startsWith('jumbo-custom-') && (
                      <button
                        type="button"
                        onClick={() => handleDeleteJumbo(p.id)}
                        className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg border border-rose-200 cursor-pointer"
                        title="Eliminar perfil personalizado"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Crear perfil Jumbo */}
          <form
            onSubmit={handleAddJumboProfile}
            className="bg-white border border-[#A8B5C4] rounded-2xl p-5 space-y-3 h-fit"
          >
            <div className="flex items-center gap-2 border-b border-slate-200 pb-2.5">
              <Plus className="w-4 h-4 text-[#004DB3]" />
              <h3 className="text-xs font-black uppercase tracking-wider text-slate-800">
                Nuevo Perfil Ventana Jumbo
              </h3>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                Nombre del Perfil *
              </label>
              <input
                type="text"
                required
                value={newJumboName}
                onChange={e => setNewJumboName(e.target.value)}
                placeholder="Ej: Etiqueta Exportadora Frutícola Sur"
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl bg-white"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                Palabras clave de Exportadora (separadas por coma)
              </label>
              <input
                type="text"
                value={newJumboExporters}
                onChange={e => setNewJumboExporters(e.target.value)}
                placeholder="Ej: FRUTICOLA SUR, EXPORT SUR"
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl bg-white"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                Descripción
              </label>
              <input
                type="text"
                value={newJumboDesc}
                onChange={e => setNewJumboDesc(e.target.value)}
                placeholder="Formato térmico 10x15 con ceros iniciales"
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl bg-white"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                Patrón Regex Folio (grupo 1)
              </label>
              <input
                type="text"
                value={newJumboFolioRx}
                onChange={e => setNewJumboFolioRx(e.target.value)}
                className="w-full px-3 py-2 text-[11px] font-mono border border-slate-300 rounded-xl bg-slate-50"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                Patrón Regex Cajas (grupo 1)
              </label>
              <input
                type="text"
                value={newJumboCajasRx}
                onChange={e => setNewJumboCajasRx(e.target.value)}
                className="w-full px-3 py-2 text-[11px] font-mono border border-slate-300 rounded-xl bg-slate-50"
              />
            </div>

            <button
              type="submit"
              className="w-full py-2.5 bg-[#004DB3] hover:bg-[#003d8f] text-white text-xs font-bold rounded-xl flex items-center justify-center gap-1.5 transition cursor-pointer"
            >
              <Save className="w-4 h-4" />
              <span>Guardar Perfil Ventana Jumbo</span>
            </button>
          </form>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {/* Lista de perfiles Instructivos */}
          <div className="lg:col-span-2 bg-white border border-[#A8B5C4] rounded-2xl p-5 space-y-3">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-xs font-black uppercase tracking-wider text-slate-800">
                Perfiles Adaptables de Instructivos de Despacho
              </h3>
              <button
                type="button"
                onClick={handleResetInst}
                className="text-xs font-bold text-slate-600 hover:text-[#004DB3] flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Restaurar base
              </button>
            </div>

            <div className="space-y-2.5">
              {instProfiles.map(p => (
                <div
                  key={p.id}
                  className="p-3.5 rounded-xl border border-slate-200 bg-slate-50 flex flex-col sm:flex-row sm:items-start justify-between gap-3"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-sm text-slate-900">{p.name}</span>
                      <span
                        className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded ${
                          p.active
                            ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                            : 'bg-slate-200 text-slate-600'
                        }`}
                      >
                        {p.active ? 'ACTIVO' : 'INACTIVO'}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600">{p.description}</p>
                    <div className="flex flex-wrap gap-1 pt-1">
                      {p.exporterKeywords.map(kw => (
                        <span
                          key={kw}
                          className="text-[10px] font-mono bg-blue-50 text-[#004DB3] border border-blue-200 px-1.5 py-0.5 rounded"
                        >
                          {kw}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleToggleInst(p.id)}
                      className="px-2.5 py-1.5 text-xs font-bold rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 cursor-pointer"
                    >
                      {p.active ? 'Desactivar' : 'Activar'}
                    </button>
                    {p.id.startsWith('inst-custom-') && (
                      <button
                        type="button"
                        onClick={() => handleDeleteInst(p.id)}
                        className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg border border-rose-200 cursor-pointer"
                        title="Eliminar perfil personalizado"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Crear perfil Instructivo */}
          <form
            onSubmit={handleAddInstProfile}
            className="bg-white border border-[#A8B5C4] rounded-2xl p-5 space-y-3 h-fit"
          >
            <div className="flex items-center gap-2 border-b border-slate-200 pb-2.5">
              <Plus className="w-4 h-4 text-[#004DB3]" />
              <h3 className="text-xs font-black uppercase tracking-wider text-slate-800">
                Nuevo Perfil de Instructivo
              </h3>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                Nombre del Perfil *
              </label>
              <input
                type="text"
                required
                value={newInstName}
                onChange={e => setNewInstName(e.target.value)}
                placeholder="Ej: Instructivo Exportadora Valle Central"
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl bg-white"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                Palabras clave de detección (coma)
              </label>
              <input
                type="text"
                value={newInstKeywords}
                onChange={e => setNewInstKeywords(e.target.value)}
                placeholder="Ej: VALLE CENTRAL, ORDEN EMBARQUE"
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl bg-white"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                Descripción
              </label>
              <input
                type="text"
                value={newInstDesc}
                onChange={e => setNewInstDesc(e.target.value)}
                placeholder="PDF digital o fotografía con tabla de folios"
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl bg-white"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                Patrón Regex N° Instructivo (grupo 1)
              </label>
              <input
                type="text"
                value={newInstNumberRx}
                onChange={e => setNewInstNumberRx(e.target.value)}
                className="w-full px-3 py-2 text-[11px] font-mono border border-slate-300 rounded-xl bg-slate-50"
              />
            </div>

            <button
              type="submit"
              className="w-full py-2.5 bg-[#004DB3] hover:bg-[#003d8f] text-white text-xs font-bold rounded-xl flex items-center justify-center gap-1.5 transition cursor-pointer"
            >
              <Save className="w-4 h-4" />
              <span>Guardar Perfil Instructivo</span>
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
