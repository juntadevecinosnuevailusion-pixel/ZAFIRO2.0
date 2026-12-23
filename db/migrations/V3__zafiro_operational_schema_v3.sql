----------------------------------------------------------------------------------
-- ZAFIRO GESTIÓN DE FRÍO — ESQUEMA OPERACIONAL POSTGRESQL (VERSIONADO V3 — FINAL)
-- Correcciones de Integridad y Concurrencia (Fase 3.5.1.2):
-- 1. Identificadores internos con UUID nativo (uuid-ossp).
-- 2. Linaje referenciado por ID interno de pallet (pallets.id) con índice único parcial
--    anti doble consumo para 'ORIGEN', permitiendo reutilizar folios en distintas temporadas.
-- 3. Protección rigurosa de auditoría (REVOKE UPDATE, DELETE y privilegios en auditoria_eventos).
-- 4. Manejo seguro de relaciones en Despachos (restringiendo borrados en cascada destructivos).
-- 5. Tabla de Idempotencia robusta con control de estado (completado, fallido, en_proceso).
-- 6. Consolidación de los 6 túneles oficiales (140 pallets) y 12 etapas de despacho.
----------------------------------------------------------------------------------

-- 1. EXTENSIONES Y CONFIGURACIÓN INICIAL
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 2. TABLAS MAESTRAS Y ORGANIZACIONALES (UUID nativo)
CREATE TABLE empresas (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    nombre VARCHAR(150) NOT NULL,
    rut VARCHAR(20) UNIQUE NOT NULL,
    activo BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE plantas (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    empresa_id UUID NOT NULL REFERENCES empresas(id) ON DELETE RESTRICT,
    nombre VARCHAR(150) NOT NULL,
    codigo VARCHAR(50) UNIQUE NOT NULL,
    activo BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE temporadas (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    empresa_id UUID NOT NULL REFERENCES empresas(id) ON DELETE RESTRICT,
    nombre VARCHAR(50) NOT NULL, -- e.g. "2026-2027"
    activa BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE usuarios (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    empresa_id UUID NOT NULL REFERENCES empresas(id) ON DELETE RESTRICT,
    planta_id UUID REFERENCES plantas(id) ON DELETE SET NULL,
    email VARCHAR(150) UNIQUE NOT NULL,
    nombre VARCHAR(150) NOT NULL,
    rol VARCHAR(50) NOT NULL, -- SUPERADMIN, ADMINISTRADOR, OPERADOR_FRIGO, OPERADOR_ANDEN, VALIDADOR
    activo BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 3. PALLETS Y REGISTRO PRODUCTIVO (UUID interno + Folio VARCHAR con ceros iniciales)
CREATE TABLE pallets (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    folio VARCHAR(50) NOT NULL, -- Inmutable, conserva ceros iniciales
    empresa_id UUID NOT NULL REFERENCES empresas(id),
    planta_id UUID NOT NULL REFERENCES plantas(id),
    season_id UUID NOT NULL REFERENCES temporadas(id),
    client_id VARCHAR(50),
    exporter_id VARCHAR(50),
    species_name VARCHAR(100) NOT NULL,
    variety_name VARCHAR(100) NOT NULL,
    producer_code VARCHAR(50),
    producer_name VARCHAR(150),
    lote VARCHAR(50),
    fecha_recepcion TIMESTAMP WITH TIME ZONE NOT NULL,
    fecha_proceso TIMESTAMP WITH TIME ZONE,
    cajas INT NOT NULL CHECK (cajas > 0),
    kilos_neto DECIMAL(10,2) NOT NULL CHECK (kilos_neto >= 0),
    codigo_embalaje VARCHAR(50) NOT NULL,
    nombre_etiqueta VARCHAR(150),
    calibre VARCHAR(20) NOT NULL,
    categoria VARCHAR(50) NOT NULL,
    color_fruta VARCHAR(50),
    tipo_pallet VARCHAR(50), -- COMPLETO_ESTANDAR, PITUFO, SALDO
    temperatura_actual DECIMAL(5,2) NOT NULL,
    status VARCHAR(50) NOT NULL, -- RECEPCIONADO, EN_PREFRIO, PREFRIO_COMPLETO, VALIDADO, REPALETIZADO, DESPACHADO, BLOQUEADO
    estado_validacion VARCHAR(30) DEFAULT 'PENDIENTE', -- PENDIENTE, APROBADO, RECHAZADO, CONDICIONAL
    es_observado BOOLEAN DEFAULT FALSE,
    observaciones TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uk_pallet_folio_planta_temporada UNIQUE (empresa_id, planta_id, season_id, folio)
);

-- 4. REPALETIZAJE Y LINAJE BLOSSOM (Referencia estricta por ID interno de pallet)
CREATE TABLE repaletizajes (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    codigo_operacion VARCHAR(50) UNIQUE NOT NULL,
    empresa_id UUID NOT NULL REFERENCES empresas(id),
    planta_id UUID NOT NULL REFERENCES plantas(id),
    tipo VARCHAR(50) NOT NULL, -- FUSION, DIVISION, REEMBALAJE, CORRECCION_CALIDAD
    responsable VARCHAR(150) NOT NULL,
    motivo TEXT NOT NULL,
    cajas_totales INT NOT NULL CHECK (cajas_totales > 0),
    protocolo_dia VARCHAR(20) NOT NULL, -- DIA_1, DIA_2, DIA_3, DIA_4, DIA_5, DIA_6_PLUS
    observaciones TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE repaletizaje_linaje (
    id SERIAL PRIMARY KEY,
    repaletizaje_id UUID NOT NULL REFERENCES repaletizajes(id) ON DELETE RESTRICT,
    tipo_relacion VARCHAR(20) NOT NULL, -- 'ORIGEN' o 'GENERADO'
    pallet_id UUID NOT NULL REFERENCES pallets(id) ON DELETE RESTRICT,
    folio_copia VARCHAR(50) NOT NULL -- Respaldo visual del folio al momento de la operación
);

-- Restricción estructural robusta anti doble consumo basada en el ID interno del pallet
CREATE UNIQUE INDEX idx_unique_internal_pallet_origen 
ON repaletizaje_linaje (pallet_id) 
WHERE tipo_relacion = 'ORIGEN';

-- 5. MÓDULO DE PREFRÍO (6 TÚNELES OFICIALES / 140 PALLETS)
CREATE TABLE precool_tuneles (
    numero INT PRIMARY KEY CHECK (numero BETWEEN 1 AND 6),
    nombre VARCHAR(50) NOT NULL,
    capacidad_maxima INT NOT NULL, -- T1-T4: 24, T5: 20, T6: 24
    tipo VARCHAR(30) NOT NULL, -- AIRE_FORZADO, CALIFORNIANO
    descripcion TEXT,
    activo BOOLEAN DEFAULT TRUE
);

INSERT INTO precool_tuneles (numero, nombre, capacidad_maxima, tipo, descripcion) VALUES
(1, 'Túnel 1', 24, 'AIRE_FORZADO', 'Túnel de Aire Forzado Rápido (24 pallets)'),
(2, 'Túnel 2', 24, 'AIRE_FORZADO', 'Túnel de Aire Forzado Rápido (24 pallets)'),
(3, 'Túnel 3', 24, 'AIRE_FORZADO', 'Túnel de Aire Forzado Convencional (24 pallets)'),
(4, 'Túnel 4', 24, 'AIRE_FORZADO', 'Túnel de Aire Forzado Convencional (24 pallets)'),
(5, 'Túnel 5', 20, 'CALIFORNIANO', 'Túnel Californiano de Succión (20 pallets)'),
(6, 'Túnel 6', 24, 'AIRE_FORZADO', 'Túnel de Aire Forzado Adicional (24 pallets)')
ON CONFLICT (numero) DO UPDATE SET capacidad_maxima = EXCLUDED.capacidad_maxima;

CREATE TABLE precool_sesiones (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    codigo_sesion VARCHAR(50) UNIQUE NOT NULL,
    tunel_numero INT NOT NULL REFERENCES precool_tuneles(numero),
    empresa_id UUID NOT NULL REFERENCES empresas(id),
    planta_id UUID NOT NULL REFERENCES plantas(id),
    season_id UUID NOT NULL REFERENCES temporadas(id),
    estado VARCHAR(30) NOT NULL, -- CERRADO, ABIERTO, EN_PROCESO, DETENIDO, FINALIZADO
    hora_apertura TIMESTAMP WITH TIME ZONE,
    usuario_apertura VARCHAR(150),
    hora_inicio TIMESTAMP WITH TIME ZONE,
    usuario_inicio VARCHAR(150),
    setpoint DECIMAL(5,2) DEFAULT 0.0,
    temperatura_inicial_promedio DECIMAL(5,2) DEFAULT 0.0,
    temperatura_actual_promedio DECIMAL(5,2) DEFAULT 0.0,
    resultado_ciclo VARCHAR(30), -- CONFORME, CON_OBSERVACIONES
    observaciones_termino TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE precool_sesion_pallets (
    id SERIAL PRIMARY KEY,
    sesion_id UUID NOT NULL REFERENCES precool_sesiones(id) ON DELETE CASCADE,
    pallet_id UUID REFERENCES pallets(id) ON DELETE SET NULL,
    folio VARCHAR(50) NOT NULL,
    cajas INT NOT NULL,
    temperatura_ingreso DECIMAL(5,2) NOT NULL,
    temperatura_final DECIMAL(5,2),
    hora_ingreso TIMESTAMP WITH TIME ZONE NOT NULL,
    usuario_ingreso VARCHAR(150) NOT NULL,
    es_retirado BOOLEAN DEFAULT FALSE,
    hora_retiro TIMESTAMP WITH TIME ZONE,
    usuario_retiro VARCHAR(150),
    motivo_retiro TEXT
);

CREATE TABLE precool_mediciones (
    id SERIAL PRIMARY KEY,
    sesion_id UUID NOT NULL REFERENCES precool_sesiones(id) ON DELETE CASCADE,
    hora VARCHAR(10) NOT NULL,
    temperatura_pared DECIMAL(5,2) NOT NULL,
    temperatura_pulpa_promedio DECIMAL(5,2) NOT NULL,
    delta_t DECIMAL(5,2) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE precool_bitacora (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    sesion_id UUID REFERENCES precool_sesiones(id) ON DELETE CASCADE,
    tunel_numero INT NOT NULL,
    tipo_movimiento VARCHAR(50) NOT NULL, -- APERTURA, INCORPORACION, RETIRO, INICIO, DETENCION, REANUDACION, TERMINO
    folio VARCHAR(50),
    usuario VARCHAR(150) NOT NULL,
    motivo TEXT,
    detalles TEXT NOT NULL,
    fecha_hora TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 6. MÓDULO DE DESPACHO (12 ETAPAS) Y DOCUMENTOS (Integridad restrictiva sin borrados destructivos)
CREATE TABLE despachos (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    codigo_despacho VARCHAR(50) UNIQUE NOT NULL,
    empresa_id UUID NOT NULL REFERENCES empresas(id),
    planta_id UUID NOT NULL REFERENCES plantas(id),
    season_id UUID NOT NULL REFERENCES temporadas(id),
    etapa_actual INT NOT NULL CHECK (etapa_actual BETWEEN 1 AND 12),
    estado_general VARCHAR(50) NOT NULL, -- EN_PREPARACION, CARGANDO, EN_TRANSITO, FINALIZADO, VALIDADO
    transportista VARCHAR(150),
    patente_camion VARCHAR(20),
    patente_chasis VARCHAR(20),
    conductor_nombre VARCHAR(150),
    conductor_rut VARCHAR(20),
    destino VARCHAR(150),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE despacho_pallets_asignados (
    id SERIAL PRIMARY KEY,
    despacho_id UUID NOT NULL REFERENCES despachos(id) ON DELETE RESTRICT,
    pallet_id UUID REFERENCES pallets(id) ON DELETE RESTRICT,
    folio VARCHAR(50) NOT NULL,
    posicion_estiba VARCHAR(50),
    validado_andén BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE despacho_termografos (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    despacho_id UUID NOT NULL REFERENCES despachos(id) ON DELETE RESTRICT,
    codigo VARCHAR(50) NOT NULL,
    tipo VARCHAR(50) NOT NULL, -- SENSITECH, CONVENCIONAL
    ubicacion VARCHAR(100) NOT NULL,
    estado VARCHAR(30) DEFAULT 'INSTALADO'
);

CREATE TABLE despacho_documentos (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    despacho_id UUID NOT NULL REFERENCES despachos(id) ON DELETE RESTRICT,
    empresa_id UUID NOT NULL REFERENCES empresas(id),
    planta_id UUID NOT NULL REFERENCES plantas(id),
    tipo_documento VARCHAR(50) NOT NULL, -- INSTRUCTIVO, GUIA_DESPACHO, CERTIFICADO, FOTO_ESTIBA
    nombre_original VARCHAR(255) NOT NULL,
    ubicacion_referencia TEXT NOT NULL,
    fecha_incorporacion TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    usuario_responsable VARCHAR(150) NOT NULL,
    observaciones TEXT
);

-- 7. AUDITORÍA E IDEMPOTENCIA (Protección rigurosa de auditoría y control de estado)
CREATE TABLE auditoria_eventos (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    empresa_id UUID REFERENCES empresas(id),
    planta_id UUID REFERENCES plantas(id),
    folio VARCHAR(50),
    tipo_evento VARCHAR(100) NOT NULL,
    detalles TEXT NOT NULL,
    usuario VARCHAR(150) NOT NULL,
    dispositivo VARCHAR(150),
    timestamp TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE idempotencia_tokens (
    token VARCHAR(100) NOT NULL,
    empresa_id UUID NOT NULL REFERENCES empresas(id),
    planta_id UUID NOT NULL REFERENCES plantas(id),
    usuario_id UUID NOT NULL REFERENCES usuarios(id),
    operacion VARCHAR(100) NOT NULL,
    estado_solicitud VARCHAR(20) NOT NULL DEFAULT 'EN_PROCESO', -- EN_PROCESO, COMPLETADO, FALLIDO
    resultado JSONB,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (empresa_id, planta_id, usuario_id, operacion, token)
);

-- 8. ÍNDICES DE RENDIMIENTO Y BÚSQUEDA
CREATE INDEX idx_pallets_folio ON pallets(folio);
CREATE INDEX idx_pallets_empresa_planta_temporada ON pallets(empresa_id, planta_id, season_id);
CREATE INDEX idx_pallets_status ON pallets(status);
CREATE INDEX idx_linaje_pallet_id ON repaletizaje_linaje(pallet_id);
CREATE INDEX idx_precool_sesiones_estado ON precool_sesiones(estado);
CREATE INDEX idx_auditoria_folio ON auditoria_eventos(folio);
CREATE INDEX idx_auditoria_timestamp ON auditoria_eventos(timestamp);

-- 9. SEGURIDAD Y PRIVILEGIOS DE AUDITORÍA (Revocación estricta de UPDATE y DELETE)
DO $$
BEGIN
    IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'zafiro_operador') THEN
        CREATE ROLE zafiro_operador;
    END IF;
    IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'zafiro_auditor') THEN
        CREATE ROLE zafiro_auditor;
    END IF;
END
$$;

-- Revocar privilegios de modificación y eliminación sobre auditoria_eventos al rol operador
REVOKE UPDATE, DELETE ON auditoria_eventos FROM zafiro_operador;
GRANT INSERT, SELECT ON auditoria_eventos TO zafiro_operador;

REVOKE ALL ON auditoria_eventos FROM PUBLIC;
GRANT SELECT ON auditoria_eventos TO zafiro_auditor;
