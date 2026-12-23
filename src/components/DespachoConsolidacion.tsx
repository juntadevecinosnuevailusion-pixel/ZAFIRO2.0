import React, { useState, useEffect } from 'react';
import {
  PalletRecord,
  agregarPalletADespacho,
  getPalletsDisponibles,
  getPalletsPorDespacho,
  quitarPalletDeDespacho,
} from '../services/zafiroDbService';
import { PalletExtractedData } from '../services/palletSpatialExtractor';

interface Props {
  /** Función que abre tu cámara/PaddleOCR y devuelve los datos extraídos */
  onScanOcrRequest: () => Promise<PalletExtractedData | null>;
}

export const DespachoConsolidacion: React.FC<Props> = ({ onScanOcrRequest }) => {
  const [despachoId, setDespachoId] = useState<string>('DESP-001');
  const [palletsCargados, setPalletsCargados] = useState<PalletRecord[]>([]);
  const [palletsDisponibles, setPalletsDisponibles] = useState<PalletRecord[]>([]);
  const [folioRapido, setFolioRapido] = useState<string>('');
  const [feedback, setFeedback] = useState<{ ok: boolean; msg: string } | null>(null);

  // Formulario para ingreso directo (cuando no pasó por Validación previa)
  const [modoIngresoDirecto, setModoIngresoDirecto] = useState<boolean>(false);
  const [formDirecto, setFormDirecto] = useState<PalletExtractedData>({
    codigoPallet: '',
    packingType: '',
    netWeight: '',
    calibreSize: '',
    numeroCajas: '',
    catColor: '',
  });

  const refrescarTablas = async () => {
    const [cargados, disponibles] = await Promise.all([
      getPalletsPorDespacho(despachoId),
      getPalletsDisponibles(),
    ]);
    setPalletsCargados(cargados);
    setPalletsDisponibles(disponibles);
  };

  useEffect(() => {
    refrescarTablas();
  }, [despachoId]);

  // 1. Agregar por folio ya validado (o pistola láser)
  const handleAgregarPorFolio = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!folioRapido.trim()) return;

    const res = await agregarPalletADespacho(
      {
        codigoPallet: folioRapido,
        packingType: '',
        netWeight: '',
        calibreSize: '',
        numeroCajas: '',
        catColor: '',
      },
      despachoId
    );

    setFeedback({ ok: res.ok, msg: res.message });
    if (res.ok) {
      setFolioRapido('');
      refrescarTablas();
    } else {
      // Si no existía en validación previa, abrir formulario directo con ese folio precargado
      setFormDirecto((prev) => ({ ...prev, codigoPallet: folioRapido.toUpperCase() }));
      setModoIngresoDirecto(true);
    }
  };

  // 2. Escanear etiqueta con PaddleOCR directamente dentro de Despacho
  const handleEscanearDirectoEnDespacho = async () => {
    const ocrData = await onScanOcrRequest();
    if (!ocrData) return;

    setFormDirecto(ocrData);
    setModoIngresoDirecto(true);
  };

  // 3. Guardar el formulario directo en BD y asignarlo al despacho
  const handleGuardarDirecto = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await agregarPalletADespacho(formDirecto, despachoId);
    setFeedback({ ok: res.ok, msg: res.message });

    if (res.ok) {
      setModoIngresoDirecto(false);
      setFormDirecto({
        codigoPallet: '',
        packingType: '',
        netWeight: '',
        calibreSize: '',
        numeroCajas: '',
        catColor: '',
      });
      refrescarTablas();
    }
  };

  // Totales del camión/contenedor actual
  const totalCajas = palletsCargados.reduce((acc, p) => acc + (Number(p.numeroCajas) || 0), 0);
  const totalKilos = palletsCargados.reduce((acc, p) => acc + (parseFloat(p.netWeight) || 0), 0);

  return (
    <div style={{ padding: '16px', fontFamily: 'sans-serif' }}>
      <h2>Consolidación de Despacho (Sin SQL - Modo Planta)</h2>

      {/* Selector de Orden / Camión */}
      <div style={{ marginBottom: '12px', display: 'flex', gap: '8px', alignItems: 'center' }}>
        <label><strong>N° Despacho / Camión:</strong></label>
        <input
          value={despachoId}
          onChange={(e) => setDespachoId(e.target.value.toUpperCase())}
          placeholder="Ej. CONT-2026-01"
        />
      </div>

      {/* Barra de Acción Rápida */}
      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '12px' }}>
        <form onSubmit={handleAgregarPorFolio} style={{ display: 'flex', gap: '6px' }}>
          <input
            value={folioRapido}
            onChange={(e) => setFolioRapido(e.target.value)}
            placeholder="Escanear o escribir Folio Pallet..."
          />
          <button type="submit">Agregar Folio</button>
        </form>

        <button type="button" onClick={handleEscanearDirectoEnDespacho}>
          📷 Escanear Etiqueta OCR en Despacho
        </button>

        <button type="button" onClick={() => setModoIngresoDirecto(!modoIngresoDirecto)}>
          + Ingreso Manual Directo
        </button>
      </div>

      {feedback && (
        <div
          style={{
            padding: '8px 12px',
            marginBottom: '12px',
            backgroundColor: feedback.ok ? '#d4edda' : '#f8d7da',
            color: feedback.ok ? '#155724' : '#721c24',
            borderRadius: '4px',
          }}
        >
          {feedback.msg}
        </div>
      )}

      {/* Formulario Directo (se abre con OCR o si el folio no estaba validado previamente) */}
      {modoIngresoDirecto && (
        <form
          onSubmit={handleGuardarDirecto}
          style={{
            border: '1px solid #ccc',
            padding: '12px',
            marginBottom: '16px',
            borderRadius: '6px',
            backgroundColor: '#f9f9f9',
          }}
        >
          <h4>Registrar y Cargar Pallet Directo a {despachoId}</h4>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
            <input
              placeholder="Código Pallet *"
              value={formDirecto.codigoPallet}
              onChange={(e) => setFormDirecto({ ...formDirecto, codigoPallet: e.target.value })}
              required
            />
            <input
              placeholder="Packing Type (Embalaje) *"
              value={formDirecto.packingType}
              onChange={(e) => setFormDirecto({ ...formDirecto, packingType: e.target.value.toUpperCase() })}
              required
            />
            <input
              placeholder="Calibre (L, XL, J, 2J, MIX) *"
              value={formDirecto.calibreSize}
              onChange={(e) => setFormDirecto({ ...formDirecto, calibreSize: e.target.value.toUpperCase() })}
              required
            />
            <input
              type="number"
              placeholder="N° Cajas *"
              value={formDirecto.numeroCajas}
              onChange={(e) => setFormDirecto({ ...formDirecto, numeroCajas: e.target.value })}
              required
            />
            <input
              placeholder="Net Weight (Kg)"
              value={formDirecto.netWeight}
              onChange={(e) => setFormDirecto({ ...formDirecto, netWeight: e.target.value })}
            />
            <input
              placeholder="Cat Color (DARK, LIGHT, DARK DARK)"
              value={formDirecto.catColor}
              onChange={(e) => setFormDirecto({ ...formDirecto, catColor: e.target.value.toUpperCase() })}
            />
          </div>
          <div style={{ marginTop: '10px', display: 'flex', gap: '8px' }}>
            <button type="submit">Validar y Cargar al Despacho</button>
            <button type="button" onClick={() => setModoIngresoDirecto(false)}>Cancelar</button>
          </div>
        </form>
      )}

      {/* Resumen de Carga */}
      <div style={{ marginBottom: '12px', fontWeight: 'bold' }}>
        Pallets en {despachoId}: {palletsCargados.length} | Total Cajas: {totalCajas} | Kilos Netos: {totalKilos.toFixed(2)} kg
      </div>

      {/* Tabla de Pallets Cargados */}
      <table border={1} cellPadding={6} style={{ width: '100%', borderCollapse: 'collapse', marginBottom: '20px' }}>
        <thead>
          <tr>
            <th>Folio</th>
            <th>Packing</th>
            <th>Calibre</th>
            <th>Cajas</th>
            <th>Kilos</th>
            <th>Cat</th>
            <th>Origen</th>
            <th>Acción</th>
          </tr>
        </thead>
        <tbody>
          {palletsCargados.map((p) => (
            <tr key={p.id}>
              <td><strong>{p.codigoPallet}</strong></td>
              <td>{p.packingType}</td>
              <td>{p.calibreSize}</td>
              <td>{p.numeroCajas}</td>
              <td>{p.netWeight}</td>
              <td>{p.catColor}</td>
              <td>{p.origenRegistro === 'DIRECTO_DESPACHO' ? 'Directo Despacho' : 'Validación Previa'}</td>
              <td>
                <button onClick={() => p.id && quitarPalletDeDespacho(p.id).then(refrescarTablas)}>
                  Quitar
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {/* Pallets Disponibles (ya validados previamente esperando camión) */}
      {palletsDisponibles.length > 0 && (
        <div>
          <h4>Pallets Pre-Validados Disponibles ({palletsDisponibles.length})</h4>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            {palletsDisponibles.map((p) => (
              <button
                key={p.id}
                onClick={() =>
                  agregarPalletADespacho(p, despachoId).then((res) => {
                    setFeedback({ ok: res.ok, msg: res.message });
                    refrescarTablas();
                  })
                }
              >
                + Cargar {p.codigoPallet} ({p.calibreSize} - {p.numeroCajas} cj)
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
