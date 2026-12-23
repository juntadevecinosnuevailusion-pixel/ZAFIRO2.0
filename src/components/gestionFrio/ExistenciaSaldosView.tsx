import React, { useState, useEffect, useMemo } from 'react';
import {
  Warehouse,
  Search,
  Filter,
  ThermometerSnowflake,
  Package,
  Layers,
  Clock,
  ArrowUpDown,
  MapPin,
  Calendar,
  CheckCircle2,
  AlertTriangle,
  FileSpreadsheet,
  RefreshCw,
  SlidersHorizontal,
  ChevronRight,
  Eye,
  Edit3,
  X,
  ShieldCheck
} from 'lucide-react';
import { ProductivePallet, PalletColdStatus } from '../../types/GestionFrio';
import { productivePalletRepository, palletEventRepository } from '../../repositories';

interface ExistenciaSaldosViewProps {
  clientId?: string;
  plantId?: string;
  seasonId?: string;
  onSelectFolio?: (folio: string) => void;
  onNavigateHistorial?: (folio: string) => void;
  onNavigateValidacion?: (folio: string) => void;
}

export const ExistenciaSaldosView: React.FC<ExistenciaSaldosViewProps> = ({
  clientId,
  plantId,
  seasonId,
  onSelectFolio,
  onNavigateHistorial,
  onNavigateValidacion
}) => {
  const [pallets, setPallets] = useState<ProductivePallet[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCamara, setSelectedCamara] = useState<string>('ALL');
  const [selectedStatus, setSelectedStatus] = useState<string>('ALL');
  const [selectedVariety, setSelectedVariety] = useState<string>('ALL');

  // Modal para reubicar pallet en cámara / posición
  const [editingPallet, setEditingPallet] = useState<ProductivePallet | null>(null);
  const [newCamara, setNewCamara] = useState('');
  const [newPosicion, setNewPosicion] = useState('');
  const [savingLocation, setSavingLocation] = useState(false);

  const loadPallets = async () => {
    setLoading(true);
    try {
      const data = await productivePalletRepository.getAll({ plantId, clientId, seasonId });
      setPallets(data);
    } catch (e) {
      console.error('Error cargando existencias de frío:', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPallets();
  }, [clientId, plantId, seasonId]);

  // Distinct lists for filter dropdowns
  const camaras = useMemo(() => {
    const set = new Set<string>();
    pallets.forEach(p => {
      if (p.camaraNombre) set.add(p.camaraNombre);
    });
    return Array.from(set).sort();
  }, [pallets]);

  const varieties = useMemo(() => {
    const set = new Set<string>();
    pallets.forEach(p => {
      if (p.varietyName) set.add(p.varietyName);
    });
    return Array.from(set).sort();
  }, [pallets]);

  // Filtered pallets
  const filteredPallets = useMemo(() => {
    return pallets.filter(p => {
      if (searchTerm.trim()) {
        const term = searchTerm.trim().toLowerCase();
        const matchFolio = p.folio.toLowerCase().includes(term);
        const matchProd = p.producerName.toLowerCase().includes(term) || (p.producerCode?.toLowerCase() || '').includes(term);
        const matchLote = p.lote?.toLowerCase().includes(term);
        if (!matchFolio && !matchProd && !matchLote) return false;
      }

      if (selectedCamara !== 'ALL' && p.camaraNombre !== selectedCamara) {
        return false;
      }

      if (selectedStatus !== 'ALL' && p.status !== selectedStatus) {
        return false;
      }

      if (selectedVariety !== 'ALL' && p.varietyName !== selectedVariety) {
        return false;
      }

      return true;
    });
  }, [pallets, searchTerm, selectedCamara, selectedStatus, selectedVariety]);

  // Totales de existencia
  const stats = useMemo(() => {
    const totalPallets = filteredPallets.length;
    const totalCajas = filteredPallets.reduce((acc, p) => acc + (p.cajas || 0), 0);
    const totalKilos = filteredPallets.reduce((acc, p) => acc + (p.kilosNeto || 0), 0);
    const avgTemp = totalPallets > 0
      ? filteredPallets.reduce((acc, p) => acc + p.temperaturaActual, 0) / totalPallets
      : 0;

    return { totalPallets, totalCajas, totalKilos, avgTemp };
  }, [filteredPallets]);

  // Calcular días en frío (desde fecha de recepción)
  const calculateDaysInCold = (fechaRecepcion: string): number => {
    if (!fechaRecepcion) return 0;
    const recDate = new Date(fechaRecepcion);
    const now = new Date();
    const diffTime = Math.abs(now.getTime() - recDate.getTime());
    return Math.floor(diffTime / (1000 * 60 * 60 * 24));
  };

  const getStatusBadge = (status: PalletColdStatus) => {
    switch (status) {
      case 'EN_CAMARA':
        return <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-cyan-100 text-cyan-800 border border-cyan-300">En Cámara</span>;
      case 'VALIDADO':
        return <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-300">Validado Frío</span>;
      case 'RESERVADO_DESPACHO':
        return <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-blue-100 text-blue-800 border border-blue-300">Reserva Despacho</span>;
      case 'DESPACHADO':
        return <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-purple-100 text-purple-800 border border-purple-300">Despachado</span>;
      case 'EN_PREFRIO':
        return <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-800 border border-amber-300 animate-pulse">En Pre-frío</span>;
      case 'PREFRIO_COMPLETO':
        return <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-teal-100 text-teal-800 border border-teal-300">Pre-frío OK</span>;
      case 'BLOQUEADO':
        return <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-rose-100 text-rose-800 border border-rose-300">Bloqueado Operacional</span>;
      default:
        return <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-slate-100 text-slate-700 border border-slate-300">{status}</span>;
    }
  };

  const handleOpenEditLocation = (p: ProductivePallet) => {
    setEditingPallet(p);
    setNewCamara(p.camaraNombre || 'Cámara 01 - Frío Convencional');
    setNewPosicion(p.posicionCamara || '');
  };

  const handleSaveLocation = async () => {
    if (!editingPallet) return;
    setSavingLocation(true);
    try {
      const updated: ProductivePallet = {
        ...editingPallet,
        camaraNombre: newCamara,
        posicionCamara: newPosicion,
        status: editingPallet.status === 'RECEPCIONADO' || editingPallet.status === 'PREFRIO_COMPLETO' ? 'EN_CAMARA' : editingPallet.status,
        updatedAt: new Date().toISOString()
      };
      await productivePalletRepository.update(editingPallet.id, updated);
      await palletEventRepository.create({
        id: `EVT-${Date.now()}`,
        folio: updated.folio,
        palletId: updated.id,
        clientId: updated.clientId,
        plantId: updated.plantId,
        tipoEvento: 'TRASLADO_CAMARA',
        detalles: `Reubicación en ${newCamara} - Posición ${newPosicion || 'Sin asignar'}`,
        usuario: 'Operador Frío',
        timestamp: new Date().toISOString()
      });
      setEditingPallet(null);
      await loadPallets();
    } catch (e) {
      console.error('Error actualizando ubicación de cámara:', e);
    } finally {
      setSavingLocation(false);
    }
  };

  return (
    <div className="space-y-5 animate-fade-in">
      {/* Header & Subtitle */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200">
        <div>
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-xl bg-cyan-600 text-white shadow-xs">
              <Warehouse className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-xl font-black text-slate-900 tracking-tight flex items-center gap-2">
                Existencia y Saldos en Frío
                <span className="text-xs px-2 py-0.5 rounded-full bg-cyan-100 text-cyan-800 font-bold font-mono">
                  Stock Físico
                </span>
              </h1>
              <p className="text-xs text-slate-500">
                Inventario de pallets en cámaras frigoríficas, túneles, posiciones y días de guarda
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={loadPallets}
            className="px-3 py-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold flex items-center gap-1.5 transition shadow-2xs cursor-pointer"
            title="Refrescar existencias"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-slate-500 ${loading ? 'animate-spin' : ''}`} />
            <span>Actualizar</span>
          </button>
        </div>
      </div>

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="bg-white p-3.5 rounded-2xl border border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between text-slate-500 mb-1">
            <span className="text-[11px] font-bold uppercase tracking-wider">Pallets Físicos</span>
            <Layers className="w-4 h-4 text-cyan-600" />
          </div>
          <div className="text-2xl font-black text-slate-900 font-mono">
            {stats.totalPallets}
          </div>
          <p className="text-[10px] text-slate-500 mt-0.5">En inventario actual</p>
        </div>

        <div className="bg-white p-3.5 rounded-2xl border border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between text-slate-500 mb-1">
            <span className="text-[11px] font-bold uppercase tracking-wider">Total Cajas</span>
            <Package className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-2xl font-black text-emerald-700 font-mono">
            {stats.totalCajas.toLocaleString('es-CL')}
          </div>
          <p className="text-[10px] text-slate-500 mt-0.5">Cajas embaladas</p>
        </div>

        <div className="bg-white p-3.5 rounded-2xl border border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between text-slate-500 mb-1">
            <span className="text-[11px] font-bold uppercase tracking-wider">Kilos Netos</span>
            <FileSpreadsheet className="w-4 h-4 text-blue-600" />
          </div>
          <div className="text-2xl font-black text-blue-700 font-mono">
            {stats.totalKilos.toLocaleString('es-CL', { maximumFractionDigits: 1 })} kg
          </div>
          <p className="text-[10px] text-slate-500 mt-0.5">Masa neta de fruta</p>
        </div>

        <div className="bg-white p-3.5 rounded-2xl border border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between text-slate-500 mb-1">
            <span className="text-[11px] font-bold uppercase tracking-wider">Temp. Promedio</span>
            <ThermometerSnowflake className="w-4 h-4 text-cyan-500" />
          </div>
          <div className="text-2xl font-black text-cyan-800 font-mono">
            {stats.avgTemp.toFixed(1)} °C
          </div>
          <p className="text-[10px] text-slate-500 mt-0.5">Pulpa en cámaras</p>
        </div>
      </div>

      {/* Filters Bar */}
      <div className="bg-white p-3.5 rounded-2xl border border-slate-200 shadow-2xs space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          {/* Search */}
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              placeholder="Buscar por Folio, Productor, Lote..."
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 rounded-xl border border-slate-200 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-cyan-500"
            />
          </div>

          {/* Cámara Filter */}
          <div>
            <select
              value={selectedCamara}
              onChange={e => setSelectedCamara(e.target.value)}
              className="w-full px-3 py-1.5 rounded-xl border border-slate-200 text-xs text-slate-700 bg-white focus:outline-none focus:ring-2 focus:ring-cyan-500 cursor-pointer"
            >
              <option value="ALL">Todas las Cámaras</option>
              {camaras.map(c => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>

          {/* Variedad Filter */}
          <div>
            <select
              value={selectedVariety}
              onChange={e => setSelectedVariety(e.target.value)}
              className="w-full px-3 py-1.5 rounded-xl border border-slate-200 text-xs text-slate-700 bg-white focus:outline-none focus:ring-2 focus:ring-cyan-500 cursor-pointer"
            >
              <option value="ALL">Todas las Variedades</option>
              {varieties.map(v => (
                <option key={v} value={v}>{v}</option>
              ))}
            </select>
          </div>

          {/* Status Filter */}
          <div>
            <select
              value={selectedStatus}
              onChange={e => setSelectedStatus(e.target.value)}
              className="w-full px-3 py-1.5 rounded-xl border border-slate-200 text-xs text-slate-700 bg-white focus:outline-none focus:ring-2 focus:ring-cyan-500 cursor-pointer"
            >
              <option value="ALL">Todos los Estados</option>
              <option value="EN_CAMARA">En Cámara</option>
              <option value="VALIDADO">Validado</option>
              <option value="EN_PREFRIO">En Pre-frío</option>
              <option value="PREFRIO_COMPLETO">Pre-frío Completo</option>
              <option value="RESERVADO_DESPACHO">Reservado Despacho</option>
              <option value="BLOQUEADO">Bloqueado</option>
            </select>
          </div>
        </div>
      </div>

      {/* Main Stock Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
        <div className="p-3.5 border-b border-slate-200 flex items-center justify-between bg-slate-50">
          <div className="flex items-center gap-2">
            <Warehouse className="w-4 h-4 text-cyan-600" />
            <h2 className="text-xs font-black uppercase tracking-wider text-slate-700">
              Pallets en Inventario ({filteredPallets.length})
            </h2>
          </div>
          <span className="text-[11px] text-slate-500 font-mono">
            {stats.totalCajas} cajas · {stats.totalKilos} kg
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-600">
            <thead className="bg-slate-100/80 text-[11px] font-bold text-slate-600 uppercase border-b border-slate-200">
              <tr>
                <th className="px-3 py-2.5">Folio</th>
                <th className="px-3 py-2.5">Variedad / Calibre</th>
                <th className="px-3 py-2.5">Productor</th>
                <th className="px-3 py-2.5 text-right">Cajas</th>
                <th className="px-3 py-2.5 text-right">Kilos Neto</th>
                <th className="px-3 py-2.5 text-center">Temp. Pulpa</th>
                <th className="px-3 py-2.5">Cámara / Posición</th>
                <th className="px-3 py-2.5 text-center">Días Frío</th>
                <th className="px-3 py-2.5">Estado</th>
                <th className="px-3 py-2.5 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredPallets.length === 0 ? (
                <tr>
                  <td colSpan={10} className="px-4 py-8 text-center text-slate-400">
                    No se encontraron pallets para los filtros seleccionados.
                  </td>
                </tr>
              ) : (
                filteredPallets.map(p => {
                  const daysInCold = calculateDaysInCold(p.fechaRecepcion);
                  return (
                    <tr key={p.id} className="hover:bg-cyan-50/40 transition">
                      {/* Folio */}
                      <td className="px-3 py-2.5 font-mono font-black text-slate-900">
                        <span className="bg-slate-100 px-2 py-0.5 rounded border border-slate-200 text-[#004DB3]">
                          {p.folio}
                        </span>
                      </td>

                      {/* Variedad / Calibre */}
                      <td className="px-3 py-2.5">
                        <span className="font-bold text-slate-900 block">{p.varietyName}</span>
                        <span className="text-[10px] text-slate-500 font-mono">
                          Cal: {p.calibre} · {p.categoria}
                        </span>
                      </td>

                      {/* Productor */}
                      <td className="px-3 py-2.5">
                        <span className="font-semibold text-slate-800 block truncate max-w-[140px]">
                          {p.producerName}
                        </span>
                        <span className="text-[10px] text-slate-500 font-mono">
                          {p.producerCode ? `Cod: ${p.producerCode} · ` : ''}Lote: {p.lote}
                        </span>
                      </td>

                      {/* Cajas */}
                      <td className="px-3 py-2.5 text-right font-mono font-bold text-slate-900">
                        {p.cajas}
                      </td>

                      {/* Kilos */}
                      <td className="px-3 py-2.5 text-right font-mono text-slate-700">
                        {p.kilosNeto.toFixed(1)}
                      </td>

                      {/* Temp */}
                      <td className="px-3 py-2.5 text-center font-mono font-bold">
                        <span className={`px-2 py-0.5 rounded text-[11px] ${
                          p.temperaturaActual <= 1.0 ? 'bg-cyan-50 text-cyan-800' : 'bg-amber-50 text-amber-800'
                        }`}>
                          {p.temperaturaActual.toFixed(1)} °C
                        </span>
                      </td>

                      {/* Cámara / Posición */}
                      <td className="px-3 py-2.5">
                        <div className="flex items-center gap-1.5">
                          <MapPin className="w-3.5 h-3.5 text-cyan-600 shrink-0" />
                          <div>
                            <span className="font-bold text-slate-800 block text-[11px]">
                              {p.camaraNombre || 'Sin asignar'}
                            </span>
                            <span className="text-[10px] text-slate-500 font-mono block">
                              {p.posicionCamara ? `Pos: ${p.posicionCamara}` : 'Posición libre'}
                            </span>
                          </div>
                        </div>
                      </td>

                      {/* Días Frío */}
                      <td className="px-3 py-2.5 text-center font-mono">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          daysInCold > 14 ? 'bg-amber-100 text-amber-800' : 'bg-slate-100 text-slate-700'
                        }`}>
                          {daysInCold} d
                        </span>
                      </td>

                      {/* Estado */}
                      <td className="px-3 py-2.5">
                        {getStatusBadge(p.status)}
                      </td>

                      {/* Acciones */}
                      <td className="px-3 py-2.5 text-right">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => handleOpenEditLocation(p)}
                            className="p-1 rounded bg-slate-100 hover:bg-cyan-100 text-slate-600 hover:text-cyan-800 transition cursor-pointer"
                            title="Mover o reubicar en cámara"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          {onNavigateValidacion && (
                            <button
                              type="button"
                              onClick={() => onNavigateValidacion(p.folio)}
                              className="p-1 rounded bg-slate-100 hover:bg-emerald-100 text-slate-600 hover:text-emerald-800 transition cursor-pointer"
                              title="Validar pallet"
                            >
                              <ShieldCheck className="w-3.5 h-3.5" />
                            </button>
                          )}
                          {onNavigateHistorial && (
                            <button
                              type="button"
                              onClick={() => onNavigateHistorial(p.folio)}
                              className="p-1 rounded bg-slate-100 hover:bg-blue-100 text-slate-600 hover:text-blue-800 transition cursor-pointer"
                              title="Ver historial y trazabilidad"
                            >
                              <Eye className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal: Reubicar Pallet en Cámara */}
      {editingPallet && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-5 border border-slate-200 shadow-xl space-y-4 animate-in fade-in">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div className="flex items-center gap-2">
                <MapPin className="w-5 h-5 text-cyan-600" />
                <h3 className="text-sm font-black text-slate-900">
                  Reubicar Pallet Folio {editingPallet.folio}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setEditingPallet(null)}
                className="text-slate-400 hover:text-slate-600 p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="text-xs text-slate-600 space-y-3">
              <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-200 space-y-1">
                <p><span className="font-bold text-slate-700">Variedad:</span> {editingPallet.varietyName} ({editingPallet.cajas} cajas)</p>
                <p><span className="font-bold text-slate-700">Productor:</span> {editingPallet.producerName}{editingPallet.producerCode ? ` (Cod: ${editingPallet.producerCode})` : ''}</p>
                <p><span className="font-bold text-slate-700">Ubicación actual:</span> {editingPallet.camaraNombre || 'Sin cámara'} - {editingPallet.posicionCamara || 'Sin posición'}</p>
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">
                  Cámara Frigorífica Destino
                </label>
                <select
                  value={newCamara}
                  onChange={e => setNewCamara(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-cyan-500"
                >
                  <option value="Cámara 01 - Frío Convencional">Cámara 01 - Frío Convencional (0.0 °C)</option>
                  <option value="Cámara 02 - Frío Convencional">Cámara 02 - Frío Convencional (0.5 °C)</option>
                  <option value="Cámara 03 - Atmósfera Controlada">Cámara 03 - Atmósfera Controlada (-0.2 °C)</option>
                  <option value="Andén Frío Despacho">Andén Frío Despacho (3.5 °C)</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">
                  Posición / Rack en Cámara
                </label>
                <input
                  type="text"
                  placeholder="Ej: RACK-A-04-P1, PISO-S1, etc."
                  value={newPosicion}
                  onChange={e => setNewPosicion(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-mono font-bold focus:outline-none focus:ring-2 focus:ring-cyan-500"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setEditingPallet(null)}
                className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleSaveLocation}
                disabled={savingLocation}
                className="px-4 py-1.5 rounded-xl bg-cyan-600 hover:bg-cyan-700 text-white text-xs font-bold transition shadow-xs cursor-pointer flex items-center gap-1.5"
              >
                {savingLocation ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
                <span>Confirmar Traslado</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
