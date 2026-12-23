import React, { useState } from 'react';
import {
  Send,
  MessageSquare,
  Mail,
  CheckCircle2,
  ArrowLeft,
  ArrowRight,
  ExternalLink,
  Clock,
  ShieldCheck,
  Smartphone,
  Copy,
  Check
} from 'lucide-react';
import { Dispatch, WhatsAppContact } from '../../types';
import { sendWhatsAppNotification } from '../../services/api';
import { ZAFIRO_LOGO } from '../../assets/logo';

interface Step11EnvioProps {
  dispatch: Dispatch;
  onUpdateDispatch: (updates: Partial<Dispatch>, auditAction?: string, auditValue?: string) => void;
  onNext: () => void;
  onPrev: () => void;
  contacts: WhatsAppContact[];
  userRole: string;
}

export const Step11Envio: React.FC<Step11EnvioProps> = ({
  dispatch,
  onUpdateDispatch,
  onNext,
  onPrev,
  contacts,
  userRole
}) => {
  const [selectedContactPhone, setSelectedContactPhone] = useState<string>(
    contacts[0]?.telefono || '+56987654321'
  );
  const [isSending, setIsSending] = useState(false);
  const [sendSuccessMsg, setSendSuccessMsg] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const canEdit = userRole === 'PRESTADOR' || userRole === 'ADMIN';

  // Official Message structure according to Section 38
  const defaultMessage = `*ZAFIRO DESPACHO - REPORTE DE EMBARQUE* 🚢📦
-------------------------------------
*Despacho:* ${dispatch.correlativo}
*Instructivo:* ${dispatch.numeroInstructivo}
*Contenedor:* ${dispatch.numeroContenedor}
*Exportadora:* ${dispatch.exportadora}
*Transporte:* ${dispatch.empresaTransporte} (Patente: ${dispatch.patenteCamion})

*Carga Embarcada:*
• Pallets: ${dispatch.palletsCount}
• Total Cajas: ${dispatch.totalBoxes}
• Temp. Promedio: 1.8°C

*Precintos de Seguridad:*
• Sello Seguridad: ${dispatch.cierrePuertas?.selloSeguridad || dispatch.cierrePuertas?.selloSAG || 'N/A'}
• Sello Naviera: ${dispatch.cierrePuertas?.selloNaviera || 'N/A'}
• Horario Faena: ${dispatch.inicioDespacho?.horaInicio || '14:30'} a ${dispatch.cierrePuertas?.horaTermino || '17:15'}

*Certificado y Reporte Digital PDF:*
https://zafiro-despacho.export/reportes/${dispatch.correlativo}.pdf
-------------------------------------
_Generado por ZAFIRO Logística & Trazabilidad_`;

  const [messageText, setMessageText] = useState(defaultMessage);

  const handleSendWhatsApp = async () => {
    setIsSending(true);
    setSendSuccessMsg(null);

    const targetContact = contacts.find(c => c.telefono === selectedContactPhone) || {
      nombre: 'Contacto Exportadora',
      telefono: selectedContactPhone
    };

    const result = await sendWhatsAppNotification(
      selectedContactPhone,
      messageText,
      dispatch.correlativo
    );

    const newNotification = {
      id: `notif-${Date.now()}`,
      destinatario: `${targetContact.nombre} (${selectedContactPhone})`,
      fechaHora: new Date().toISOString().replace('T', ' ').substring(0, 16),
      estado: 'Enviado' as const,
      tipo: 'WhatsApp' as const
    };

    const existingNotifs = dispatch.notificationsSent || [];

    onUpdateDispatch({
      notificationsSent: [...existingNotifs, newNotification],
      status: 'Cerrado'
    }, 'Notificación WhatsApp Enviada', `Enviado a ${targetContact.nombre} (${selectedContactPhone})`);

    setIsSending(false);
    setSendSuccessMsg(`Mensaje enviado con éxito vía WhatsApp a ${targetContact.nombre} (${selectedContactPhone}). Despacho cerrado formalmente.`);
  };

  const handleCopyMessage = () => {
    navigator.clipboard.writeText(messageText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="space-y-6">
      {/* Title */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl">
        <div className="flex items-center gap-2">
          <span className="text-xs font-mono font-bold text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/30">
            VENTANA 11
          </span>
          <h2 className="text-lg font-bold text-white">Envío de Información al Cliente (WhatsApp & Notificaciones)</h2>
        </div>
        <p className="text-xs text-slate-400 mt-1">
          Notificación ejecutiva en tiempo real al cliente/exportadora con datos clave del embarque y enlace directo al reporte.
        </p>
      </div>

      {/* Read-Only Alert Banner for Exportadora */}
      {!canEdit && (
        <div className="p-4 bg-amber-500/10 border border-amber-500/30 rounded-2xl flex items-start gap-3">
          <ShieldCheck className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
          <div className="text-xs text-amber-200/90 leading-relaxed">
            <strong className="font-bold text-amber-300 block mb-0.5">Modo de Consulta (Exportadora):</strong>
            Como usuario Exportadora, puede monitorear las notificaciones enviadas y acceder a la simulación en tiempo real. La emisión y edición de mensajes oficiales es ejecutada por el equipo de terreno / inspección.
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Message Composer & Recipient Selector (7 cols) */}
        <div className="lg:col-span-7 space-y-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl space-y-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300 border-b border-slate-800 pb-2">
              Compositor de Notificación Oficial
            </h3>

            {/* Recipient Dropdown */}
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                DESTINATARIO (CONTACTO WHATSAPP) <span className="text-emerald-400">*</span>
              </label>
              <select
                id="select-whatsapp-recipient"
                value={selectedContactPhone}
                disabled={!canEdit}
                onChange={e => setSelectedContactPhone(e.target.value)}
                className={`w-full px-3.5 py-2.5 rounded-xl text-xs font-semibold focus:outline-none ${
                  !canEdit
                    ? 'bg-slate-900/60 border border-slate-800 text-slate-400 cursor-not-allowed'
                    : 'bg-slate-950 border border-slate-700 text-white focus:border-emerald-500'
                }`}
              >
                {contacts.map(c => (
                  <option key={c.id} value={c.telefono}>
                    {c.nombre} ({c.cargo} - {c.empresa}) • {c.telefono}
                  </option>
                ))}
              </select>
            </div>

            {/* Message Body Preview */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-semibold text-slate-300">
                  CONTENIDO DEL MENSAJE (FORMATO WHATSAPP)
                </label>
                <button
                  type="button"
                  onClick={handleCopyMessage}
                  className="text-xs text-emerald-400 hover:text-emerald-300 flex items-center gap-1 cursor-pointer"
                >
                  {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copied ? 'Copiado' : 'Copiar Texto'}</span>
                </button>
              </div>
              <textarea
                id="textarea-whatsapp-message"
                value={messageText}
                readOnly={!canEdit}
                onChange={e => setMessageText(e.target.value)}
                rows={10}
                className={`w-full px-3.5 py-2.5 rounded-xl font-mono text-xs focus:outline-none leading-relaxed ${
                  !canEdit
                    ? 'bg-slate-900/60 border border-slate-800 text-emerald-400/70 cursor-default'
                    : 'bg-slate-950 border border-slate-700 text-emerald-300 focus:border-emerald-500'
                }`}
              />
            </div>

            {/* Send Buttons */}
            <div className="flex items-center gap-3 pt-2">
              {canEdit ? (
                <button
                  id="btn-send-whatsapp-now"
                  type="button"
                  disabled={isSending}
                  onClick={handleSendWhatsApp}
                  className="flex-1 py-3 px-4 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs uppercase tracking-wider rounded-xl flex items-center justify-center gap-2 shadow-lg shadow-emerald-950/50 transition cursor-pointer"
                >
                  <Send className="w-4 h-4" />
                  <span>{isSending ? 'Enviando Notificación...' : 'Enviar Reporte vía WhatsApp'}</span>
                </button>
              ) : (
                <div className="flex-1 py-3 px-4 bg-slate-800/60 text-slate-400 font-bold text-xs uppercase tracking-wider rounded-xl flex items-center justify-center gap-2 border border-slate-700">
                  <Clock className="w-4 h-4 text-slate-500" />
                  <span>Envío Gestionado por Terreno</span>
                </div>
              )}

              <a
                href={`https://api.whatsapp.com/send?phone=${selectedContactPhone.replace(/[^0-9]/g, '')}&text=${encodeURIComponent(messageText)}`}
                target="_blank"
                rel="noreferrer"
                className="px-4 py-3 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold rounded-xl border border-slate-700 flex items-center gap-2 transition"
                title="Abrir WhatsApp Web / Móvil"
              >
                <ExternalLink className="w-4 h-4 text-emerald-400" />
                <span>Abrir App</span>
              </a>
            </div>

            {sendSuccessMsg && (
              <div className="p-3 bg-emerald-500/10 border border-emerald-500/30 rounded-xl flex items-center gap-2.5 text-xs text-emerald-300">
                <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
                <span>{sendSuccessMsg}</span>
              </div>
            )}
          </div>
        </div>

        {/* Right: Real-time Smartphone Simulation Preview & History (5 cols) */}
        <div className="lg:col-span-5 space-y-4">
          {/* Smartphone Simulator */}
          <div className="bg-slate-950 border border-slate-800 rounded-3xl p-4 shadow-2xl">
            <div className="flex items-center justify-between px-2 pb-3 border-b border-slate-800/80">
              <div className="flex items-center gap-2.5">
                <div className="w-7 h-7 rounded-lg bg-slate-900 border border-slate-700 p-0.5 overflow-hidden shrink-0">
                  <img
                    src={ZAFIRO_LOGO}
                    alt="ZAFIRO"
                    className="w-full h-full object-contain rounded"
                    referrerPolicy="no-referrer"
                  />
                </div>
                <div>
                  <span className="text-xs font-bold text-white block">ZAFIRO LOGÍSTIC</span>
                  <span className="text-[9px] text-emerald-400 font-mono">Notificaciones Automatizadas</span>
                </div>
              </div>
              <span className="text-[10px] text-slate-500 font-mono">Simulación En Vivo</span>
            </div>

            {/* Chat Bubble */}
            <div className="mt-3 bg-slate-900 p-3.5 rounded-2xl border border-slate-800 text-xs text-slate-200 font-sans space-y-2 relative">
              <div className="text-[11px] font-bold text-emerald-400 border-b border-slate-800 pb-1 flex items-center justify-between">
                <span>ZAFIRO DESPACHO BOT</span>
                <span className="text-[10px] text-slate-500 font-mono">17:16</span>
              </div>
              <div className="whitespace-pre-line font-mono text-[11px] text-slate-300 leading-snug">
                {messageText}
              </div>
              <div className="text-right text-[10px] text-emerald-400 font-mono flex items-center justify-end gap-1 pt-1">
                <span>Enviado</span>
                <Check className="w-3 h-3" />
              </div>
            </div>
          </div>

          {/* History of Dispatched Notifications (Section 38) */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 shadow-xl space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 border-b border-slate-800 pb-1.5">
              Historial de Notificaciones ({dispatch.notificationsSent?.length || 0})
            </h4>

            {dispatch.notificationsSent && dispatch.notificationsSent.length > 0 ? (
              <div className="space-y-2">
                {dispatch.notificationsSent.map((n, i) => (
                  <div key={i} className="p-2.5 bg-slate-950 rounded-xl border border-slate-800 text-xs flex items-center justify-between">
                    <div>
                      <span className="font-bold text-white block">{n.destinatario}</span>
                      <span className="text-[10px] text-slate-400 font-mono">{n.fechaHora} • Vía {n.tipo}</span>
                    </div>
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-500/20 text-emerald-400">
                      {n.estado}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-500 italic text-center py-3">
                No hay notificaciones enviadas aún para este despacho.
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Navigation Footer */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex items-center justify-between">
        <button
          type="button"
          onClick={onPrev}
          className="px-5 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold rounded-xl flex items-center gap-2 transition"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Volver a Reporte PDF</span>
        </button>

        <button
          id="btn-envio-to-archive-next"
          type="button"
          onClick={onNext}
          className="px-6 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold uppercase tracking-wider rounded-xl flex items-center gap-2 shadow-lg shadow-emerald-900/30 transition"
        >
          <span>Ir a Archivo Documental & Expediente</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
