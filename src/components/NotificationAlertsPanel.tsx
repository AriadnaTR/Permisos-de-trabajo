import React, { useMemo, useState } from 'react';
import {
  BellRing,
  Check,
  Copy,
  ExternalLink,
  Mail,
  MessageSquare,
  Send,
  Trash2,
  Webhook,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { AlertChannel, AlertDispatchRecord, AlertDispatchStatus, AlertEventKey } from '../types';
import {
  ALERT_EVENT_META,
  buildMailtoHref,
  buildWhatsAppHref,
  normalizeAlertsConfig,
} from '../utils/alertUtils';
import { ROLE_SHORT_LABELS, formatDateTimeEs } from '../utils/fileUtils';

const EVENT_KEYS: AlertEventKey[] = [
  'contratista_aprobado',
  'permiso_requiere_autorizacion',
  'vigilancia_cierre_actividad',
];

const STATUS_META: Record<AlertDispatchStatus, { label: string; className: string }> = {
  en_cola: { label: 'En cola local', className: 'text-amber-800' },
  abierto_cliente: { label: 'Abierto en cliente', className: 'text-sky-800' },
  copiado: { label: 'Copiado', className: 'text-slate-700' },
  enviado_webhook: { label: 'Enviado vía webhook', className: 'text-emerald-700' },
  error_webhook: { label: 'Error webhook', className: 'text-red-700' },
};

export function NotificationAlertsPanel() {
  const {
    config,
    alertDispatches,
    updateAlertsConfig,
    updateAlertDispatchStatus,
    triggerTestAlert,
    clearAlertDispatches,
  } = useApp();

  const alertasCfg = normalizeAlertsConfig(config.alertasConfig);
  const [channelFilter, setChannelFilter] = useState<'todos' | AlertChannel>('todos');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [sendingId, setSendingId] = useState<string | null>(null);
  const [testFeedback, setTestFeedback] = useState<string | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);

  const [webhookCorreoDraft, setWebhookCorreoDraft] = useState(alertasCfg.webhookCorreoUrl || '');
  const [webhookMensajeriaDraft, setWebhookMensajeriaDraft] = useState(
    alertasCfg.webhookMensajeriaUrl || ''
  );
  const [webhooksSavedMsg, setWebhooksSavedMsg] = useState<string | null>(null);

  const filteredDispatches = useMemo(() => {
    if (channelFilter === 'todos') return alertDispatches;
    return alertDispatches.filter((d) => d.canal === channelFilter);
  }, [alertDispatches, channelFilter]);

  const toggleGlobal = () => {
    updateAlertsConfig({ ...alertasCfg, habilitado: !alertasCfg.habilitado });
  };

  const toggleRuleField = (
    eventKey: AlertEventKey,
    field: 'activo' | 'correo' | 'mensajeria' | 'inApp'
  ) => {
    const current = alertasCfg.reglas[eventKey];
    updateAlertsConfig({
      ...alertasCfg,
      reglas: {
        ...alertasCfg.reglas,
        [eventKey]: {
          ...current,
          [field]: !current[field],
        },
      },
    });
  };

  const handleSaveWebhooks = (e: React.FormEvent) => {
    e.preventDefault();
    updateAlertsConfig({
      ...alertasCfg,
      webhookCorreoUrl: webhookCorreoDraft.trim(),
      webhookMensajeriaUrl: webhookMensajeriaDraft.trim(),
    });
    setWebhooksSavedMsg('URLs de webhook guardadas.');
    window.setTimeout(() => setWebhooksSavedMsg(null), 3000);
  };

  const handleRunTest = (eventKey: AlertEventKey) => {
    const created = triggerTestAlert(eventKey);
    if (created === 0) {
      setTestFeedback(
        'No se generaron alertas de prueba. Verifica que el sistema global y al menos un canal (Correo o Mensajería) estén activos.'
      );
    } else {
      setTestFeedback(
        `Se generaron ${created} alerta(s) de prueba para "${ALERT_EVENT_META[eventKey].shortLabel}".`
      );
    }
    window.setTimeout(() => setTestFeedback(null), 4500);
  };

  const handleCopyDispatch = async (record: AlertDispatchRecord) => {
    const text =
      record.canal === 'correo'
        ? `Para: ${record.contactoDestino}\nAsunto: ${record.asunto}\n\n${record.mensaje}`
        : `Para: ${record.contactoDestino}\n${record.asunto}\n\n${record.mensaje}`;
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    updateAlertDispatchStatus(record.id, 'copiado');
    setCopiedId(record.id);
    window.setTimeout(() => setCopiedId((prev) => (prev === record.id ? null : prev)), 2500);
  };

  const handleSendWebhook = async (record: AlertDispatchRecord) => {
    const targetUrl =
      record.canal === 'correo'
        ? alertasCfg.webhookCorreoUrl?.trim()
        : alertasCfg.webhookMensajeriaUrl?.trim();
    if (!targetUrl) return;

    setSendingId(record.id);
    try {
      const res = await fetch(targetUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: record.id,
          fecha: record.fecha,
          evento: record.evento,
          canal: record.canal,
          destinatarioNombre: record.destinatarioNombre,
          destinatarioRol: record.destinatarioRol,
          contactoDestino: record.contactoDestino,
          asunto: record.asunto,
          mensaje: record.mensaje,
          referenciaTipo: record.referenciaTipo,
          referenciaId: record.referenciaId,
        }),
      });
      if (!res.ok) {
        updateAlertDispatchStatus(record.id, 'error_webhook', `HTTP ${res.status}`);
      } else {
        updateAlertDispatchStatus(record.id, 'enviado_webhook');
      }
    } catch (err) {
      updateAlertDispatchStatus(
        record.id,
        'error_webhook',
        err instanceof Error ? err.message : 'Error de red o CORS'
      );
    } finally {
      setSendingId(null);
    }
  };

  return (
    <section className="lg:col-span-2 rounded-xl border border-slate-200 bg-white p-5 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
        <div className="flex items-center gap-2">
          <BellRing className="h-4 w-4 text-slate-600" />
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              Centro de Alertas Automáticas (Correo y Mensajería)
            </h3>
            <p className="text-xs text-slate-600 mt-0.5">
              Sin servidor SMTP ni API de WhatsApp conectados, las alertas se encolan localmente con accesos listos para abrir en correo, WhatsApp o copiar; opcionalmente puedes conectar webhooks externos.
            </p>
          </div>
        </div>

        <label className="inline-flex items-center gap-2 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={alertasCfg.habilitado}
            onChange={toggleGlobal}
            className="h-4 w-4 rounded border-slate-300 text-slate-900 focus:ring-slate-900"
          />
          <span className="text-xs font-semibold text-slate-800">
            {alertasCfg.habilitado ? 'Alertas automáticas activas' : 'Alertas pausadas'}
          </span>
        </label>
      </div>

      {testFeedback && (
        <div className="rounded-lg border border-sky-200 bg-sky-50 px-3 py-2 text-xs font-medium text-sky-900">
          {testFeedback}
        </div>
      )}

      {/* Rules Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {EVENT_KEYS.map((key) => {
          const meta = ALERT_EVENT_META[key];
          const rule = alertasCfg.reglas[key];
          const disabledGlobal = !alertasCfg.habilitado;
          return (
            <div
              key={key}
              className={`rounded-lg border p-4 space-y-3 transition-opacity ${
                rule.activo && !disabledGlobal
                  ? 'border-slate-200 bg-slate-50/70'
                  : 'border-slate-200 bg-slate-50/40 opacity-75'
              }`}
            >
              <div>
                <h4 className="text-sm font-semibold text-slate-900">{meta.title}</h4>
                <p className="text-[11px] text-slate-600 mt-1 leading-relaxed">
                  {meta.description}
                </p>
              </div>

              <div className="space-y-1.5 border-t border-slate-200 pt-2.5 text-xs">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={rule.activo}
                    disabled={disabledGlobal}
                    onChange={() => toggleRuleField(key, 'activo')}
                    className="h-3.5 w-3.5 rounded border-slate-300 text-slate-900 focus:ring-slate-900"
                  />
                  <span className="font-medium text-slate-800">Regla activa</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={rule.correo}
                    disabled={disabledGlobal || !rule.activo}
                    onChange={() => toggleRuleField(key, 'correo')}
                    className="h-3.5 w-3.5 rounded border-slate-300 text-slate-900 focus:ring-slate-900"
                  />
                  <Mail className="h-3.5 w-3.5 text-slate-500" />
                  <span className="text-slate-700">Alerta por correo electrónico</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={rule.mensajeria}
                    disabled={disabledGlobal || !rule.activo}
                    onChange={() => toggleRuleField(key, 'mensajeria')}
                    className="h-3.5 w-3.5 rounded border-slate-300 text-slate-900 focus:ring-slate-900"
                  />
                  <MessageSquare className="h-3.5 w-3.5 text-slate-500" />
                  <span className="text-slate-700">Alerta por mensajería (WhatsApp / SMS)</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={rule.inApp}
                    disabled={disabledGlobal || !rule.activo}
                    onChange={() => toggleRuleField(key, 'inApp')}
                    className="h-3.5 w-3.5 rounded border-slate-300 text-slate-900 focus:ring-slate-900"
                  />
                  <span className="text-slate-700">Aviso dentro de la aplicación</span>
                </label>
              </div>

              <button
                type="button"
                onClick={() => handleRunTest(key)}
                className="w-full inline-flex items-center justify-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-[11px] font-medium text-slate-700 hover:bg-slate-100"
              >
                <Send className="h-3 w-3" />
                <span>Generar alerta de prueba</span>
              </button>
            </div>
          );
        })}
      </div>

      {/* Optional Webhooks */}
      <form
        onSubmit={handleSaveWebhooks}
        className="rounded-lg border border-slate-200 bg-slate-50/70 p-4 space-y-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Webhook className="h-4 w-4 text-slate-600" />
            <span className="text-xs font-semibold text-slate-900">
              Webhooks externos opcionales (para envío automático real)
            </span>
          </div>
          {webhooksSavedMsg && (
            <span className="text-xs font-medium text-emerald-700">{webhooksSavedMsg}</span>
          )}
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div>
            <label className="block text-[11px] font-medium text-slate-600 mb-1">
              URL webhook de correo (POST JSON)
            </label>
            <input
              type="url"
              value={webhookCorreoDraft}
              onChange={(e) => setWebhookCorreoDraft(e.target.value)}
              placeholder="https://tu-servidor.com/webhooks/correo"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-slate-600 mb-1">
              URL webhook de mensajería / WhatsApp / SMS (POST JSON)
            </label>
            <input
              type="url"
              value={webhookMensajeriaDraft}
              onChange={(e) => setWebhookMensajeriaDraft(e.target.value)}
              placeholder="https://tu-servidor.com/webhooks/whatsapp"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
            />
          </div>
        </div>
        <div className="flex justify-end">
          <button
            type="submit"
            className="rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-slate-800"
          >
            Guardar webhooks
          </button>
        </div>
      </form>

      {/* Dispatch Queue & History */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <h4 className="text-sm font-semibold text-slate-900">
              Cola e historial de alertas ({filteredDispatches.length})
            </h4>
            <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-[11px]">
              {(
                [
                  { id: 'todos', label: 'Todos' },
                  { id: 'correo', label: 'Correo' },
                  { id: 'mensajeria', label: 'Mensajería' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setChannelFilter(opt.id)}
                  className={`rounded-md px-2.5 py-1 font-medium transition-colors ${
                    channelFilter === opt.id
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {alertDispatches.length > 0 && (
            <div>
              {!confirmClear ? (
                <button
                  type="button"
                  onClick={() => setConfirmClear(true)}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
                >
                  <Trash2 className="h-3 w-3" />
                  <span>Limpiar historial</span>
                </button>
              ) : (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      clearAlertDispatches();
                      setConfirmClear(false);
                    }}
                    className="rounded-md bg-red-700 px-2.5 py-1 text-[11px] font-medium text-white hover:bg-red-800"
                  >
                    Confirmar limpieza
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmClear(false)}
                    className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-[11px] text-slate-700"
                  >
                    Cancelar
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {filteredDispatches.length === 0 ? (
          <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50/50 p-6 text-center text-xs text-slate-500">
            Aún no hay alertas registradas en este filtro. Se agregarán automáticamente al aprobar un contratista, solicitar autorización de un permiso o requerir cierre en Vigilancia.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2 pr-3 font-semibold">Fecha</th>
                  <th className="py-2 pr-3 font-semibold">Canal / Evento</th>
                  <th className="py-2 pr-3 font-semibold">Destinatario</th>
                  <th className="py-2 pr-3 font-semibold">Mensaje</th>
                  <th className="py-2 pr-3 font-semibold">Estado</th>
                  <th className="py-2 text-right font-semibold">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredDispatches.map((d) => {
                  const statusMeta = STATUS_META[d.estado];
                  const isMail = d.canal === 'correo';
                  const hasWebhook = Boolean(
                    isMail
                      ? alertasCfg.webhookCorreoUrl?.trim()
                      : alertasCfg.webhookMensajeriaUrl?.trim()
                  );
                  const actionHref = isMail
                    ? buildMailtoHref(d.contactoDestino, d.asunto, d.mensaje)
                    : buildWhatsAppHref(d.contactoDestino, `${d.asunto}\n\n${d.mensaje}`);

                  return (
                    <tr key={d.id} className="align-top">
                      <td className="py-2.5 pr-3 font-mono text-[11px] text-slate-500 whitespace-nowrap tabular-nums">
                        {formatDateTimeEs(d.fecha)}
                      </td>
                      <td className="py-2.5 pr-3 whitespace-nowrap">
                        <div className="flex items-center gap-1.5 font-medium text-slate-800">
                          {isMail ? (
                            <Mail className="h-3.5 w-3.5 text-slate-500 shrink-0" />
                          ) : (
                            <MessageSquare className="h-3.5 w-3.5 text-slate-500 shrink-0" />
                          )}
                          <span>{isMail ? 'Correo' : 'Mensajería'}</span>
                        </div>
                        <span className="block text-[11px] text-slate-500 mt-0.5">
                          {ALERT_EVENT_META[d.evento].shortLabel}
                        </span>
                      </td>
                      <td className="py-2.5 pr-3">
                        <span className="font-medium text-slate-900 block">
                          {d.destinatarioNombre}
                        </span>
                        <span className="text-[11px] text-slate-500 block">
                          {ROLE_SHORT_LABELS[d.destinatarioRol]} · {d.contactoDestino}
                        </span>
                      </td>
                      <td className="py-2.5 pr-3 max-w-xs">
                        <span className="font-medium text-slate-800 block truncate" title={d.asunto}>
                          {d.asunto}
                        </span>
                        <span
                          className="text-[11px] text-slate-600 line-clamp-2"
                          title={d.mensaje}
                        >
                          {d.mensaje}
                        </span>
                      </td>
                      <td className="py-2.5 pr-3 whitespace-nowrap">
                        <span className={`font-semibold text-[11px] ${statusMeta.className}`}>
                          {statusMeta.label}
                        </span>
                        {d.detalleError && (
                          <span
                            className="block text-[10px] text-red-600 max-w-[140px] truncate"
                            title={d.detalleError}
                          >
                            {d.detalleError}
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5 justify-end">
                          <a
                            href={actionHref}
                            target={isMail ? undefined : '_blank'}
                            rel={isMail ? undefined : 'noopener noreferrer'}
                            onClick={() => updateAlertDispatchStatus(d.id, 'abierto_cliente')}
                            className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
                          >
                            <ExternalLink className="h-3 w-3" />
                            <span>{isMail ? 'Abrir correo' : 'WhatsApp'}</span>
                          </a>
                          <button
                            type="button"
                            onClick={() => handleCopyDispatch(d)}
                            className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
                          >
                            {copiedId === d.id ? (
                              <>
                                <Check className="h-3 w-3 text-emerald-700" />
                                <span>Copiado</span>
                              </>
                            ) : (
                              <>
                                <Copy className="h-3 w-3" />
                                <span>Copiar</span>
                              </>
                            )}
                          </button>
                          {hasWebhook && (
                            <button
                              type="button"
                              disabled={sendingId === d.id}
                              onClick={() => handleSendWebhook(d)}
                              className="inline-flex items-center gap-1 rounded-md bg-slate-900 px-2 py-1 text-[11px] font-medium text-white hover:bg-slate-800 disabled:opacity-60"
                            >
                              <Send className="h-3 w-3" />
                              <span>{sendingId === d.id ? 'Enviando...' : 'Enviar webhook'}</span>
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}
