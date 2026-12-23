import React, { useState, useEffect } from 'react';
import {
  InstructivoExtractedData,
  InstructivoLineaDetalle,
} from '../../services/ocr/instructivoSpatialExtractor';

interface Props {
  /** Datos crudos devueltos por procesarInstructivoPdfHibrido o procesarArchivoInstructivo */
  instructivoInicial: InstructivoExtractedData;
  /** Se ejecuta cuando el operador revisa y confirma las líneas para iniciar la carga */
  onConfirmarInstructivo: (instructivoValidado: InstructivoExtractedData) => void;
}

const CALIBRES_OPCIONES = [
  '5J', '4J', '3J', '2J', '1J', 'J',
  'XXL', 'XL', 'L', 'M', 'S', 'XS', 'MIX',
];

const COLORES_OPCIONES = ['DARK', 'DARK DARK', 'LIGHT', 'BICOLOR', 'MIX', ''];

export const InstructivoEditorTable: React.FC<Props> = ({
  instructivoInicial,
  onConfirmarInstructivo,
}) => {
  // Cabecera editable
  const [numeroInstructivo, setNumeroInstructivo] = useState(
    instructivoInicial.numeroInstructivo
  );
  const [clienteDestino, setClienteDestino] = useState(
    instructivoInicial.clienteDestino
  );
  const [contenedorNave, setContenedorNave] = useState(
    instructivoInicial.contenedorNave
  );

  // Líneas de detalle editables
  const [lineas, setLineas] = useState<InstructivoLineaDetalle[]>(
    instructivoInicial.lineas
  );

  // Sincronizar si se sube un nuevo archivo de instructivo
  useEffect(() => {
    setNumeroInstructivo(instructivoInicial.numeroInstructivo);
    setClienteDestino(instructivoInicial.clienteDestino);
    setContenedorNave(instructivoInicial.contenedorNave);
    setLineas(instructivoInicial.lineas);
  }, [instructivoInicial]);

  /**
   * Actualiza cualquier campo de una fila específica en tiempo real.
   */
  const handleFieldChange = <K extends keyof InstructivoLineaDetalle>(
    id: string,
    field: K,
    value: InstructivoLineaDetalle[K]
  ) => {
    setLineas((prev) =>
      prev.map((linea) =>
        linea.id === id ? { ...linea, [field]: value } : linea
      )
    );
  };

  /**
   * Agrega una fila vacía por si el OCR omitió una línea del documento.
   */
  const handleAgregarLinea = () => {
    const nuevaLinea: InstructivoLineaDetalle = {
      id: `MAN-${Date.now()}`,
      variedad: '',
      packingType: '',
      calibreSize: '2J',
      catColor: 'DARK',
      cajasSolicitadas: 0,
      palletsSolicitados: 1,
    };
    setLineas((prev) => [...prev, nuevaLinea]);
  };

  /**
   * Elimina una fila si el OCR leyó un pie de página o texto basura como fila.
   */
  const handleEliminarLinea = (id: string) => {
    setLineas((prev) => prev.filter((linea) => linea.id !== id));
  };

  // Cálculo dinámico de totales mientras el operador edita
  const totalCajas = lineas.reduce(
    (sum, l) => sum + (Number(l.cajasSolicitadas) || 0),
    0
  );
  const totalPallets = lineas.reduce(
    (sum, l) => sum + (Number(l.palletsSolicitados) || 0),
    0
  );

  // Validación rápida antes de bloquear edición e iniciar despacho
  const hayErrores =
    !numeroInstructivo.trim() ||
    lineas.length === 0 ||
    lineas.some(
      (l) =>
        !l.packingType.trim() ||
        !l.calibreSize.trim() ||
        l.cajasSolicitadas <= 0
    );

  const handleConfirmar = () => {
    if (hayErrores) return;

    onConfirmarInstructivo({
      numeroInstructivo: numeroInstructivo.trim().toUpperCase(),
      clienteDestino: clienteDestino.trim().toUpperCase(),
      contenedorNave: contenedorNave.trim().toUpperCase(),
      fechaDespacho:
        instructivoInicial.fechaDespacho ||
        new Date().toISOString().slice(0, 10),
      lineas: lineas.map((l) => ({
        ...l,
        variedad: l.variedad.trim().toUpperCase(),
        packingType: l.packingType.trim().toUpperCase(),
        calibreSize: l.calibreSize.trim().toUpperCase(),
        catColor: l.catColor.trim().toUpperCase(),
        cajasSolicitadas: Number(l.cajasSolicitadas) || 0,
        palletsSolicitados: Number(l.palletsSolicitados) || 0,
      })),
      totalCajasSolicitadas: totalCajas,
    });
  };

  return (
    <div style={{ padding: '16px', fontFamily: 'sans-serif' }}>
      <h3>Revisión de Instructivo Extraído (Edición Rápida)</h3>

      {/* Cabecera Editable */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
          gap: '10px',
          marginBottom: '16px',
          padding: '12px',
          backgroundColor: '#f4f6f8',
          borderRadius: '6px',
        }}
      >
        <div>
          <label style={{ fontSize: '12px', fontWeight: 'bold' }}>
            N° Instructivo *
          </label>
          <input
            value={numeroInstructivo}
            onChange={(e) => setNumeroInstructivo(e.target.value.toUpperCase())}
            placeholder="Ej. INS-4502"
            style={{
              width: '100%',
              padding: '6px',
              borderColor: !numeroInstructivo.trim() ? '#dc3545' : '#ccc',
            }}
          />
        </div>

        <div>
          <label style={{ fontSize: '12px', fontWeight: 'bold' }}>
            Contenedor / Camión
          </label>
          <input
            value={contenedorNave}
            onChange={(e) => setContenedorNave(e.target.value.toUpperCase())}
            placeholder="Ej. MSCU1234567"
            style={{ width: '100%', padding: '6px' }}
          />
        </div>

        <div>
          <label style={{ fontSize: '12px', fontWeight: 'bold' }}>
            Cliente / Destino
          </label>
          <input
            value={clienteDestino}
            onChange={(e) => setClienteDestino(e.target.value.toUpperCase())}
            placeholder="Ej. EXPORTADORA / CHINA"
            style={{ width: '100%', padding: '6px' }}
          />
        </div>
      </div>

      {/* Tabla Editable */}
      <div style={{ overflowX: 'auto' }}>
        <table
          border={1}
          cellPadding={6}
          style={{ width: '100%', borderCollapse: 'collapse', fontSize: '14px' }}
        >
          <thead style={{ backgroundColor: '#e9ecef' }}>
            <tr>
              <th>Variedad</th>
              <th>Packing (Embalaje) *</th>
              <th>Calibre *</th>
              <th>Cat / Color</th>
              <th>Cajas Sol. *</th>
              <th>Pallets</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {lineas.map((linea) => {
              const packingInvalido = !linea.packingType.trim();
              const cajasInvalidas = linea.cajasSolicitadas <= 0;

              return (
                <tr key={linea.id}>
                  <td>
                    <input
                      value={linea.variedad}
                      onChange={(e) =>
                        handleFieldChange(
                          linea.id,
                          'variedad',
                          e.target.value.toUpperCase()
                        )
                      }
                      placeholder="LAPINS"
                      style={{ width: '100px', padding: '4px' }}
                    />
                  </td>

                  <td>
                    <input
                      value={linea.packingType}
                      onChange={(e) =>
                        handleFieldChange(
                          linea.id,
                          'packingType',
                          e.target.value.toUpperCase()
                        )
                      }
                      placeholder="CBM1MSG"
                      style={{
                        width: '110px',
                        padding: '4px',
                        border: packingInvalido
                          ? '2px solid #dc3545'
                          : '1px solid #ccc',
                        backgroundColor: packingInvalido ? '#fff5f5' : '#fff',
                      }}
                    />
                  </td>

                  <td>
                    <select
                      value={linea.calibreSize}
                      onChange={(e) =>
                        handleFieldChange(linea.id, 'calibreSize', e.target.value)
                      }
                      style={{ padding: '4px', fontWeight: 'bold' }}
                    >
                      {!CALIBRES_OPCIONES.includes(linea.calibreSize) &&
                        linea.calibreSize && (
                          <option value={linea.calibreSize}>
                            {linea.calibreSize}
                          </option>
                        )}
                      {CALIBRES_OPCIONES.map((cal) => (
                        <option key={cal} value={cal}>
                          {cal}
                        </option>
                      ))}
                    </select>
                  </td>

                  <td>
                    <select
                      value={linea.catColor}
                      onChange={(e) =>
                        handleFieldChange(linea.id, 'catColor', e.target.value)
                      }
                      style={{ padding: '4px' }}
                    >
                      {COLORES_OPCIONES.map((col) => (
                        <option key={col} value={col}>
                          {col || '-- Sin Cat --'}
                        </option>
                      ))}
                    </select>
                  </td>

                  <td>
                    <input
                      type="number"
                      min={1}
                      value={linea.cajasSolicitadas || ''}
                      onChange={(e) =>
                        handleFieldChange(
                          linea.id,
                          'cajasSolicitadas',
                          parseInt(e.target.value, 10) || 0
                        )
                      }
                      style={{
                        width: '80px',
                        padding: '4px',
                        textAlign: 'right',
                        border: cajasInvalidas
                          ? '2px solid #dc3545'
                          : '1px solid #ccc',
                        backgroundColor: cajasInvalidas ? '#fff5f5' : '#fff',
                      }}
                    />
                  </td>

                  <td>
                    <input
                      type="number"
                      min={0}
                      value={linea.palletsSolicitados || ''}
                      onChange={(e) =>
                        handleFieldChange(
                          linea.id,
                          'palletsSolicitados',
                          parseInt(e.target.value, 10) || 0
                        )
                      }
                      style={{
                        width: '65px',
                        padding: '4px',
                        textAlign: 'right',
                      }}
                    />
                  </td>

                  <td style={{ textAlign: 'center' }}>
                    <button
                      type="button"
                      onClick={() => handleEliminarLinea(linea.id)}
                      title="Eliminar fila"
                      style={{ color: '#dc3545', cursor: 'pointer' }}
                    >
                      ✕
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
          <tfoot>
            <tr style={{ fontWeight: 'bold', backgroundColor: '#f8f9fa' }}>
              <td colSpan={4}>TOTAL SOLICITADO EN INSTRUCTIVO</td>
              <td style={{ textAlign: 'right' }}>{totalCajas} cajas</td>
              <td style={{ textAlign: 'right' }}>{totalPallets} plts</td>
              <td></td>
            </tr>
          </tfoot>
        </table>
      </div>

      {/* Controles inferiores */}
      <div
        style={{
          marginTop: '14px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '10px',
        }}
      >
        <button type="button" onClick={handleAgregarLinea}>
          + Agregar Línea Manual
        </button>

        <button
          type="button"
          disabled={hayErrores}
          onClick={handleConfirmar}
          style={{
            padding: '10px 18px',
            backgroundColor: hayErrores ? '#adb5bd' : '#198754',
            color: '#fff',
            border: 'none',
            borderRadius: '4px',
            fontWeight: 'bold',
            cursor: hayErrores ? 'not-allowed' : 'pointer',
          }}
        >
          ✓ Confirmar Instructivo e Iniciar Despacho
        </button>
      </div>
    </div>
  );
};
