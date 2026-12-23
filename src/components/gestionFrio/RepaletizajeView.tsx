import React, { useState, useEffect, useMemo } from 'react';
import {
  RefreshCw,
  GitMerge,
  Split,
  Plus,
  Search,
  CheckCircle2,
  AlertCircle,
  Layers,
  ArrowRight,
  PackageCheck,
  FileText,
  Calendar,
  User,
  ShieldCheck,
  XCircle,
  HelpCircle,
  Sparkles,
  Info
} from 'lucide-react';
import {
  ProductivePallet,
  RepalletizationRecord,
  RepalletizationType,
  BlossomCascadeSelection,
  BlossomValidationResult
} from '../../types/GestionFrio';
import { productivePalletRepository, repalletizationRepository, palletEventRepository } from '../../repositories';

interface RepaletizajeViewProps {
  clientId?: string;
  plantId?: string;
  seasonId?: string;
  onNavigateHistorial?: (folio: string) => void;
}

export const RepaletizajeView: React.FC<RepaletizajeViewProps> = ({
  clientId,
  plantId,
  seasonId,
  onNavigateHistorial
}) => {
  const [repalletizations, setRepalletizations] = useState<RepalletizationRecord[]>([]);
  const [availablePallets, setAvailablePallets] = useState<ProductivePallet[]>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [loading, setLoading] = useState(false);

  // Form states
  const [tipo, setTipo] = useState<RepalletizationType>('FUSION');
  const [selectedOrigenFolios, setSelectedOrigenFolios] = useState<string[]>([]);
  const [generatedFoliosInput, setGeneratedFoliosInput] = useState('');
  const [cajasTotales, setCajasTotales] = useState<number>(160);
  const [motivo, setMotivo] = useState('');
  const [responsable, setResponsable] = useState('Jefe de Turno Frigorífico');
  const [observaciones, setObservaciones] = useState('');

  // Blossom Cascade Filter States
  const [blossomCascade, setBlossomCascade] = useState<BlossomCascadeSelection>({
    tipoSaldo: 'SALDO',
    exportadora: 'Exportadora Valle Central',
    codigoEmbalaje: 'EMB-5KG',
    protocoloDestino: 'CHINA'
  });

  const loadData = async () => {
    setLoading(true);
    try {
      const records = await repalletizationRepository.getAll({ clientId, plantId });
      const pallets = await productivePalletRepository.getAll({ clientId, plantId, seasonId });
      setRepalletizations(records);
      // Disponible para repaletizaje si no está despachado ni en prefrío activo
      setAvailablePallets(pallets.filter(p => p.status !== 'DESPACHADO' && p.status !== 'EN_PREFRIO'));
    } catch (e) {
      console.error('Error cargando repaletizajes:', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [clientId, plantId, seasonId]);

  // Selected pallets objects
  const selectedPalletObjects = useMemo(() => {
    return availablePallets.filter(p => selectedOrigenFolios.includes(p.folio));
  }, [availablePallets, selectedOrigenFolios]);

  // Real-time Blossom Validation Cascade Engine
  const blossomValidation: BlossomValidationResult = useMemo(() => {
    if (selectedPalletObjects.length < 2) {
      return {
        admissible: true,
        reason: 'Seleccione 2 o más pallets para validar la compatibilidad de consolidación según el Protocolo Blossom.',
        details: {
          ruleSaldo: { ok: true, message: 'Cantidad de pallets en selección insuficiente para evaluar fusión' },
          ruleExportadora: { ok: true, message: 'Exportadora pendiente de comparación' },
          ruleEmbalaje: { ok: true, message: 'Envase pendiente de comparación' },
          ruleProtocolo: { ok: true, message: 'Protocolo pendiente de comparación' }
        }
      };
    }

    const first = selectedPalletObjects[0];

    // Regla 1: Compatibilidad de Cajas y Altura de Estiba
    const totalCajas = selectedPalletObjects.reduce((sum, p) => sum + (p.cajas || 0), 0);
    const ruleSaldoOk = totalCajas <= 168; // Límite físico estándar por pallet
    const ruleSaldoMsg = ruleSaldoOk
      ? `Suma de cajas (${totalCajas}) compatible con límite de pallet estándar (máx 168 cajas).`
      : `Exceso de cajas acumuladas (${totalCajas} cajas). Un pallet estándar soporta hasta 160-168 cajas.`;

    // Regla 2: Misma Exportadora (Facturación y Guías Comerciales no admiten mezclar exportadoras)
    const distinctExporters = new Set(selectedPalletObjects.map(p => p.exporterId || p.clientId));
    const ruleExportadoraOk = distinctExporters.size === 1;
    const ruleExportadoraMsg = ruleExportadoraOk
      ? 'Exportadora idéntica entre todos los folios seleccionados.'
      : 'RECHAZO OPERACIONAL: No está permitido consolidar folios de distintas Exportadoras en un mismo pallet físico.';

    // Regla 3: Mismo Código de Embalaje y Peso Neto
    const distinctPackaging = new Set(selectedPalletObjects.map(p => p.codigoEmbalaje));
    const ruleEmbalajeOk = distinctPackaging.size === 1;
    const ruleEmbalajeMsg = ruleEmbalajeOk
      ? `Envase compatible: ${first.codigoEmbalaje} (${first.nombreEtiqueta || 'Caja estándar'}).`
      : 'RECHAZO FÍSICO: Incompatibilidad de embalaje. Los folios tienen diferentes formatos de cajas que impiden un amarre seguro.';

    // Regla 4: Variedad y Protocolo Compatible
    const distinctVarieties = new Set(selectedPalletObjects.map(p => p.varietyName));
    const ruleProtocoloOk = distinctVarieties.size === 1;
    const ruleProtocoloMsg = ruleProtocoloOk
      ? `Variedad homogénea: ${first.varietyName}. Protocolo ${blossomCascade.protocoloDestino} aplicable.`
      : 'ADVERTENCIA FITOSANITARIA: Mezcla de distintas variedades en un mismo pallet requiere autorización especial.';

    const allOk = ruleSaldoOk && ruleExportadoraOk && ruleEmbalajeOk && ruleProtocoloOk;

    return {
      admissible: allOk,
      reason: allOk
        ? 'ADMISIBLE: La combinación cumple todos los requisitos del Protocolo Blossom para repaletizaje de saldos.'
        : 'RECHAZADO: La combinación infringe reglas técnicas del Protocolo Blossom.',
      details: {
        ruleSaldo: { ok: ruleSaldoOk, message: ruleSaldoMsg },
        ruleExportadora: { ok: ruleExportadoraOk, message: ruleExportadoraMsg },
        ruleEmbalaje: { ok: ruleEmbalajeOk, message: ruleEmbalajeMsg },
        ruleProtocolo: { ok: ruleProtocoloOk, message: ruleProtocoloMsg }
      }
    };
  }, [selectedPalletObjects, blossomCascade]);

  const handleToggleSelectFolio = (folio: string) => {
    setSelectedOrigenFolios(prev =>
      prev.includes(folio) ? prev.filter(f => f !== folio) : [...prev, folio]
    );
  };

  const handleSubmitRepalletization = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedOrigenFolios.length === 0) {
      alert('Debe seleccionar al menos un folio de origen.');
      return;
    }

    if (tipo === 'FUSION' && !blossomValidation.admissible) {
      if (!confirm(`La combinación seleccionada presenta objeciones técnicas según el Protocolo Blossom:\n\n${blossomValidation.reason}\n\n¿Desea forzar el registro bajo responsabilidad del operador?`)) {
        return;
      }
    }

    const genFolios = generatedFoliosInput
      .split(',')
      .map(s => s.trim())
      .filter(Boolean);

    if (genFolios.length === 0) {
      alert('Debe ingresar al menos un folio generado o resultante.');
      return;
    }

    try {
      const newRecord: RepalletizationRecord = {
        id: `rep-${Date.now()}`,
        codigoOperacion: `REP-${Date.now().toString().slice(-6)}`,
        clientId: clientId && clientId !== 'ALL' ? clientId : 'cli-01',
        plantId: plantId && plantId !== 'ALL' ? plantId : 'plt-curico',
        fecha: new Date().toISOString(),
        responsable,
        tipo,
        foliosOrigen: selectedOrigenFolios,
        foliosGenerados: genFolios,
        cajasTotalesInvolucradas: Number(cajasTotales),
        motivo: `${motivo} • Protocolo Blossom: ${blossomCascade.protocoloDestino}`,
        observaciones: observaciones.trim() || undefined,
        createdAt: new Date().toISOString()
      };

      await repalletizationRepository.create(newRecord);

      // Actualizar estado de pallets origen a 'REPALETIZADO'
      for (const fol of selectedOrigenFolios) {
        await productivePalletRepository.updateByFolio(fol, {
          status: 'REPALETIZADO',
          observaciones: `Repaletizado en operación ${newRecord.codigoOperacion}`
        });

        await palletEventRepository.create({
          id: `evt-${Date.now()}-${fol}`,
          folio: fol,
          clientId: newRecord.clientId,
          plantId: newRecord.plantId,
          tipoEvento: 'REPALETIZAJE',
          detalles: `Repaletizaje ${tipo} bajo Protocolo Blossom: Folio original cerrado y transferido a nuevo(s) folio(s): [${genFolios.join(', ')}]`,
          usuario: responsable,
          timestamp: new Date().toISOString()
        });
      }

      setIsModalOpen(false);
      setSelectedOrigenFolios([]);
      setGeneratedFoliosInput('');
      setMotivo('');
      setObservaciones('');
      await loadData();
    } catch (err) {
      console.error('Error al registrar repaletizaje:', err);
    }
  };

  return (
    <div className="space-y-5 animate-fade-in font-sans">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
        <div>
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-purple-100 text-purple-800 flex items-center justify-center font-bold">
              <RefreshCw className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-black text-slate-900 tracking-tight">
                Repaletizaje, Fusión & Saldos • Protocolo Blossom
              </h2>
              <p className="text-xs text-slate-500">
                Cascada técnica: Tipo de Saldo ➔ Exportadora ➔ Embalaje ➔ Protocolo de Destino con dictamen en tiempo real.
              </p>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setIsModalOpen(true)}
          className="px-4 py-2 bg-purple-700 hover:bg-purple-600 text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5 self-start sm:self-auto cursor-pointer shadow-md shadow-purple-900/20"
        >
          <Plus className="w-4 h-4" />
          <span>Nuevo Repaletizaje</span>
        </button>
      </div>

      {/* Blossom Cascade Configuration Bar */}
      <div className="bg-purple-950 text-white p-4 rounded-2xl border border-purple-900 shadow-md space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-purple-400" />
            <span className="text-xs font-bold uppercase tracking-wider font-mono text-purple-200">
              Filtro en Cascada de Compatibilidad (Protocolo Blossom)
            </span>
          </div>
          <span className="text-[10px] text-purple-300 font-mono">
            Validación fitosanitaria y física en línea
          </span>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5 text-xs">
          <div>
            <label className="text-[10px] font-bold text-purple-300 block mb-1">1. Tipo de Saldo</label>
            <select
              value={blossomCascade.tipoSaldo}
              onChange={e => setBlossomCascade(prev => ({ ...prev, tipoSaldo: e.target.value as any }))}
              className="w-full px-2.5 py-1.5 rounded-xl bg-purple-900/80 border border-purple-700 text-white font-bold"
            >
              <option value="SALDO">Saldo de Línea (&lt; 100 cajas)</option>
              <option value="PITUFO">Pitufo / Medio Pallet</option>
              <option value="COMPLETO">Pallet Completo (Re-clasificación)</option>
            </select>
          </div>

          <div>
            <label className="text-[10px] font-bold text-purple-300 block mb-1">2. Exportadora</label>
            <select
              value={blossomCascade.exportadora}
              onChange={e => setBlossomCascade(prev => ({ ...prev, exportadora: e.target.value }))}
              className="w-full px-2.5 py-1.5 rounded-xl bg-purple-900/80 border border-purple-700 text-white font-bold"
            >
              <option value="Exportadora Valle Central">Exportadora Valle Central</option>
              <option value="Exportadora San Francisco">Exportadora San Francisco</option>
              <option value="Exportadora del Maipo">Exportadora del Maipo</option>
            </select>
          </div>

          <div>
            <label className="text-[10px] font-bold text-purple-300 block mb-1">3. Código de Embalaje</label>
            <select
              value={blossomCascade.codigoEmbalaje}
              onChange={e => setBlossomCascade(prev => ({ ...prev, codigoEmbalaje: e.target.value }))}
              className="w-full px-2.5 py-1.5 rounded-xl bg-purple-900/80 border border-purple-700 text-white font-bold"
            >
              <option value="EMB-5KG">EMB-5KG (Caja 5.0 kg Telescópica)</option>
              <option value="CBM1MSG">CBM1MSG (Caja 5.0 kg Cartón)</option>
              <option value="C05">C05 (Caja 2.5 kg Especial)</option>
            </select>
          </div>

          <div>
            <label className="text-[10px] font-bold text-purple-300 block mb-1">4. Protocolo Destino</label>
            <select
              value={blossomCascade.protocoloDestino}
              onChange={e => setBlossomCascade(prev => ({ ...prev, protocoloDestino: e.target.value as any }))}
              className="w-full px-2.5 py-1.5 rounded-xl bg-purple-900/80 border border-purple-700 text-white font-bold"
            >
              <option value="CHINA">Mercado China (Protocolo Tratamiento Frío)</option>
              <option value="USA">Mercado USA (USDA Aphis Preclearance)</option>
              <option value="COREA">Mercado Corea (VHT Cuarentena)</option>
              <option value="EUROPA">Mercado Europa / Reino Unido</option>
              <option value="GENERICO">Genérico Latinoamérica</option>
            </select>
          </div>
        </div>
      </div>

      {/* Historial de Repaletizajes */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
          <span className="font-mono font-bold text-xs text-slate-700 uppercase">
            Operaciones de Repaletizaje Registradas ({repalletizations.length})
          </span>
          <button
            type="button"
            onClick={loadData}
            className="text-xs font-bold text-slate-500 hover:text-slate-800 transition cursor-pointer"
          >
            Actualizar
          </button>
        </div>

        <div className="divide-y divide-slate-100">
          {repalletizations.map(rep => (
            <div key={rep.id} className="p-4 sm:p-5 hover:bg-slate-50/60 transition space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="font-mono font-black text-sm text-purple-900">{rep.codigoOperacion}</span>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold font-mono bg-purple-100 text-purple-800 border border-purple-200">
                    {rep.tipo}
                  </span>
                </div>
                <span className="text-slate-400 text-xs font-mono">
                  {new Date(rep.fecha).toLocaleString('es-CL')}
                </span>
              </div>

              {/* Lineage Tree Visualization: Origen -> Destino */}
              <div className="flex flex-wrap items-center gap-3 p-3 bg-purple-50/50 rounded-xl border border-purple-100 text-xs font-mono">
                <div>
                  <span className="text-[10px] text-slate-500 block">Folio(s) Origen:</span>
                  <div className="flex flex-wrap gap-1 mt-0.5">
                    {rep.foliosOrigen.map(f => (
                      <span key={f} className="px-2 py-0.5 rounded bg-white border border-purple-200 font-bold text-slate-800">
                        {f}
                      </span>
                    ))}
                  </div>
                </div>

                <ArrowRight className="w-4 h-4 text-purple-500 shrink-0" />

                <div>
                  <span className="text-[10px] text-slate-500 block">Folio(s) Generado(s):</span>
                  <div className="flex flex-wrap gap-1 mt-0.5">
                    {rep.foliosGenerados.map(f => (
                      <span key={f} className="px-2 py-0.5 rounded bg-purple-700 text-white font-bold">
                        {f}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between text-xs text-slate-600 gap-1 pt-1">
                <span className="font-medium text-slate-700">
                  Motivo: {rep.motivo}
                </span>
                <span className="text-slate-400 font-mono text-[11px]">
                  Responsable: {rep.responsable} • {rep.cajasTotalesInvolucradas} cajas
                </span>
              </div>
            </div>
          ))}

          {repalletizations.length === 0 && (
            <div className="py-12 text-center text-slate-400 text-xs italic">
              No hay operaciones de repaletizaje registradas aún.
            </div>
          )}
        </div>
      </div>

      {/* MODAL: Nuevo Repaletizaje con Cascada Blossom */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs">
          <div className="bg-white rounded-2xl border border-slate-300 shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto animate-fade-in font-sans">
            <div className="bg-purple-950 text-white p-4 flex items-center justify-between border-b border-purple-900 sticky top-0 z-10">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-purple-500/20 text-purple-400 flex items-center justify-center font-bold">
                  <RefreshCw className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-xs font-black uppercase tracking-wider font-mono text-purple-100">
                    Registrar Operación de Repaletizaje • Blossom
                  </h3>
                  <p className="text-[10px] text-purple-300">
                    Fusión de saldos, división o re-embalaje con validación de compatibilidad
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="text-purple-300 hover:text-white p-1 rounded-lg cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSubmitRepalletization} className="p-5 space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Tipo de Operación</label>
                  <select
                    value={tipo}
                    onChange={e => setTipo(e.target.value as RepalletizationType)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-bold focus:ring-2 focus:ring-purple-500"
                  >
                    <option value="FUSION">Fusión de Saldos (Varios ➔ Uno)</option>
                    <option value="DIVISION">División de Pallet (Uno ➔ Varios)</option>
                    <option value="REEMBALAJE">Re-embalaje por Envase</option>
                    <option value="CORRECCION_CALIDAD">Corrección de Calibre / Calidad</option>
                  </select>
                </div>

                <div>
                  <label className="font-bold text-slate-700 block mb-1">Responsable Operacional</label>
                  <input
                    type="text"
                    value={responsable}
                    onChange={e => setResponsable(e.target.value)}
                    required
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:ring-2 focus:ring-purple-500"
                  />
                </div>
              </div>

              {/* Selector de Folios Origen */}
              <div>
                <label className="font-bold text-slate-700 block mb-1">
                  1. Seleccionar Folio(s) de Origen en Frigorífico ({selectedOrigenFolios.length} seleccionados)
                </label>
                <div className="border border-slate-200 rounded-xl max-h-48 overflow-y-auto divide-y divide-slate-100">
                  {availablePallets.map(p => {
                    const isSelected = selectedOrigenFolios.includes(p.folio);
                    return (
                      <div
                        key={p.id}
                        onClick={() => handleToggleSelectFolio(p.folio)}
                        className={`p-2.5 flex items-center justify-between cursor-pointer transition ${
                          isSelected ? 'bg-purple-50 font-bold' : 'hover:bg-slate-50'
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => {}}
                            className="rounded text-purple-600 pointer-events-none"
                          />
                          <span className="font-mono font-bold text-purple-950">{p.folio}</span>
                          <span className="text-slate-600 font-medium">{p.varietyName}</span>
                          <span className="text-[10px] text-slate-400 font-mono">({p.calibre})</span>
                        </div>
                        <div className="flex items-center gap-2 text-[11px] font-mono">
                          <span className="text-slate-500">{p.codigoEmbalaje}</span>
                          <strong className="text-slate-800">{p.cajas} cajas</strong>
                          <span className="text-slate-500">{p.temperaturaActual.toFixed(1)}°C</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Real-time Blossom Validation Explanation Box */}
              {selectedOrigenFolios.length >= 2 && (
                <div
                  className={`p-4 rounded-xl border text-xs space-y-2 ${
                    blossomValidation.admissible
                      ? 'bg-emerald-50/80 border-emerald-300 text-emerald-950'
                      : 'bg-rose-50/80 border-rose-300 text-rose-950'
                  }`}
                >
                  <div className="flex items-center gap-2 font-bold text-sm">
                    {blossomValidation.admissible ? (
                      <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                    ) : (
                      <AlertCircle className="w-5 h-5 text-rose-600 shrink-0" />
                    )}
                    <span>{blossomValidation.reason}</span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] pt-1">
                    <div className="p-2 bg-white/70 rounded-lg border border-slate-200">
                      <strong>Regla 1 (Cajas y Altura):</strong>
                      <span className="block text-slate-600">{blossomValidation.details.ruleSaldo.message}</span>
                    </div>
                    <div className="p-2 bg-white/70 rounded-lg border border-slate-200">
                      <strong>Regla 2 (Exportadora):</strong>
                      <span className="block text-slate-600">{blossomValidation.details.ruleExportadora.message}</span>
                    </div>
                    <div className="p-2 bg-white/70 rounded-lg border border-slate-200">
                      <strong>Regla 3 (Embalaje):</strong>
                      <span className="block text-slate-600">{blossomValidation.details.ruleEmbalaje.message}</span>
                    </div>
                    <div className="p-2 bg-white/70 rounded-lg border border-slate-200">
                      <strong>Regla 4 (Protocolo/Variedad):</strong>
                      <span className="block text-slate-600">{blossomValidation.details.ruleProtocolo.message}</span>
                    </div>
                  </div>
                </div>
              )}

              {/* Folios Generados */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">
                    2. Folio(s) Generado(s) o Resultante(s)
                  </label>
                  <input
                    type="text"
                    value={generatedFoliosInput}
                    onChange={e => setGeneratedFoliosInput(e.target.value)}
                    placeholder="Ej: 004523, 004524"
                    required
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono focus:ring-2 focus:ring-purple-500"
                  />
                  <span className="text-[10px] text-slate-400 block mt-0.5">
                    Separar con comas si se generan múltiples folios
                  </span>
                </div>

                <div>
                  <label className="font-bold text-slate-700 block mb-1">Cajas Totales Involucradas</label>
                  <input
                    type="number"
                    value={cajasTotales}
                    onChange={e => setCajasTotales(Number(e.target.value))}
                    required
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono focus:ring-2 focus:ring-purple-500"
                  />
                </div>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Motivo Técnico de la Operación</label>
                <input
                  type="text"
                  value={motivo}
                  onChange={e => setMotivo(e.target.value)}
                  placeholder="Ej: Fusión de saldos de cosecha para completar pallet de exportación"
                  required
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:ring-2 focus:ring-purple-500"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-300 text-slate-700 font-bold hover:bg-slate-50 transition cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-purple-700 hover:bg-purple-600 text-white font-bold transition shadow-md cursor-pointer"
                >
                  Confirmar Repaletizaje
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
