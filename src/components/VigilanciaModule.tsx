import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Clock,
  Eye,
  Lock,
  MapPin,
  PlayCircle,
  Search,
  ShieldAlert,
  UserCheck,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { AttachmentFile, PermitStatus, SystemRole, WorkPermit } from '../types';
import {
  formatDateTimeEs,
  fromLocalDateTimeInput,
  getClosureRequirementsStatus,
  getTimeRemainingInfo,
  toLocalDateTimeInput,
} from '../utils/fileUtils';
import { FileUploader } from './FileUploader';
import { PermitDetailDrawer } from './PermitDetailDrawer';
import { StatusLabel } from './StatusLabel';

export function VigilanciaModule() {
  const {
    permits,
    config,
    session,
    activePermissions,
    startPermitExecution,
    closePermitExecution,
  } = useApp();

  const [nowMs, setNowMs] = useState(() => Date.now());
  const [searchTerm, setSearchTerm] = useState('');
  const [tabFilter, setTabFilter] = useState<'active' | 'authorized' | 'closed'>('active');

  const [detailPermit, setDetailPermit] = useState<WorkPermit | null>(null);
  const [closingPermit, setClosingPermit] = useState<WorkPermit | null>(null);

  // Closure form state
  const [closeTimeLocal, setCloseTimeLocal] = useState('');
  const [closeObs, setCloseObs] = useState('');
  const [closeEvidence, setCloseEvidence] = useState<AttachmentFile[]>([]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const canOperateGate = activePermissions.operarVigilancia;

  const authorizedPermits = useMemo(
    () => permits.filter((p) => p.estado === PermitStatus.AUTORIZADO),
    [permits]
  );
  const runningPermits = useMemo(
    () => permits.filter((p) => p.estado === PermitStatus.EN_EJECUCION),
    [permits]
  );
  const closedPermits = useMemo(
    () => permits.filter((p) => p.estado === PermitStatus.CERRADO),
    [permits]
  );

  const alertStats = useMemo(() => {
    let warningCount = 0;
    let overdueCount = 0;
    const alerts: { permit: WorkPermit; status: 'warning' | 'overdue'; label: string }[] = [];
    runningPermits.forEach((p) => {
      const info = getTimeRemainingInfo(
        p.fechaInicio,
        p.fechaFinEstimada,
        nowMs,
        config.alertaVencimientoMinutos
      );
      if (info.status === 'overdue') {
        overdueCount++;
        alerts.push({ permit: p, status: 'overdue', label: info.label });
      } else if (info.status === 'warning') {
        warningCount++;
        alerts.push({ permit: p, status: 'warning', label: info.label });
      }
    });
    return { warningCount, overdueCount, alerts };
  }, [runningPermits, nowMs, config.alertaVencimientoMinutos]);

  const displayedList = useMemo(() => {
    const base =
      tabFilter === 'active'
        ? [...runningPermits, ...authorizedPermits]
        : tabFilter === 'authorized'
          ? authorizedPermits
          : closedPermits;

    const q = searchTerm.trim().toLowerCase();
    return base.filter(
      (p) =>
        !q ||
        p.folio.toLowerCase().includes(q) ||
        p.area.toLowerCase().includes(q) ||
        p.contratistaRazonSocial.toLowerCase().includes(q) ||
        p.supervisorNombre.toLowerCase().includes(q) ||
        p.descripcionGeneral.toLowerCase().includes(q)
    );
  }, [tabFilter, runningPermits, authorizedPermits, closedPermits, searchTerm]);

  const openClosureModal = (permit: WorkPermit) => {
    setClosingPermit(permit);
    setCloseTimeLocal(toLocalDateTimeInput(new Date().toISOString()));
    setCloseObs('');
    setCloseEvidence([]);
  };

  const liveClosingPermit = closingPermit
    ? permits.find((p) => p.id === closingPermit.id) || closingPermit
    : null;
  const closingReqs = liveClosingPermit
    ? getClosureRequirementsStatus(liveClosingPermit)
    : null;

  const handleConfirmClose = (e: React.FormEvent) => {
    e.preventDefault();
    if (!liveClosingPermit) return;
    if (!getClosureRequirementsStatus(liveClosingPermit).canClose) return;
    closePermitExecution(
      liveClosingPermit.id,
      fromLocalDateTimeInput(closeTimeLocal),
      closeObs,
      closeEvidence
    );
    setClosingPermit(null);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">
            Control de Vigilancia y Tiempos en Planta
          </h2>
          <p className="text-sm text-slate-600 mt-0.5">
            Monitoreo en tiempo real de permisos autorizados y trabajos en ejecución, con alerta automática {config.alertaVencimientoMinutos} min antes del vencimiento y cierre tripartito.
          </p>
        </div>
      </div>

      {/* 15-minute expiry / overdue alert banner */}
      {alertStats.alerts.length > 0 && (
        <div
          className={`rounded-xl border p-4 space-y-2.5 ${
            alertStats.overdueCount > 0
              ? 'border-red-300 bg-red-50'
              : 'border-amber-300 bg-amber-50'
          }`}
        >
          <div className="flex items-center gap-2">
            {alertStats.overdueCount > 0 ? (
              <ShieldAlert className="h-5 w-5 text-red-700 shrink-0" />
            ) : (
              <AlertTriangle className="h-5 w-5 text-amber-700 shrink-0" />
            )}
            <p
              className={`text-sm font-semibold ${
                alertStats.overdueCount > 0 ? 'text-red-900' : 'text-amber-900'
              }`}
            >
              {alertStats.overdueCount > 0
                ? `Atención Vigilancia: ${alertStats.alerts.length} permiso(s) con tiempo vencido o por vencer (< ${config.alertaVencimientoMinutos} min)`
                : `Alerta Vigilancia: ${alertStats.alerts.length} permiso(s) a menos de ${config.alertaVencimientoMinutos} minutos de vencer`}
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
            {alertStats.alerts.map(({ permit, status, label }) => (
              <div
                key={permit.id}
                className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs"
              >
                <div className="min-w-0">
                  <p className="font-semibold text-slate-900 truncate">
                    <span className="font-mono">{permit.folio}</span> · {permit.area}
                  </p>
                  <p
                    className={`font-mono tabular-nums ${
                      status === 'overdue' ? 'text-red-700 font-semibold' : 'text-amber-800 font-semibold'
                    }`}
                  >
                    {status === 'overdue' ? `Vencido (${label})` : `Vence en ${label}`}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setDetailPermit(permit)}
                  className="shrink-0 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50 min-h-[34px]"
                >
                  Revisar
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">En ejecución ahora</p>
          <p className="text-2xl font-bold text-slate-900 font-mono tabular-nums mt-1">
            {runningPermits.length}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Autorizados por ingresar</p>
          <p className="text-2xl font-bold text-emerald-700 font-mono tabular-nums mt-1">
            {authorizedPermits.length}
          </p>
        </div>
        <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4">
          <p className="text-xs font-medium text-amber-800">Próximos a vencer (&lt; {config.alertaVencimientoMinutos}m)</p>
          <p className="text-2xl font-bold text-amber-800 font-mono tabular-nums mt-1">
            {alertStats.warningCount}
          </p>
        </div>
        <div className="rounded-xl border border-red-200 bg-red-50/70 p-4">
          <p className="text-xs font-medium text-red-800">Tiempo excedido</p>
          <p className="text-2xl font-bold text-red-800 font-mono tabular-nums mt-1">
            {alertStats.overdueCount}
          </p>
        </div>
      </div>

      {/* Filter bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3.5">
        <div className="relative flex-1 max-w-md">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Buscar por folio, área, contratista o supervisor..."
            className="w-full rounded-lg border border-slate-200 bg-slate-50 pl-9 pr-3 py-2 text-sm focus:bg-white focus:border-slate-900 focus:outline-none min-h-[42px]"
          />
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto">
          {[
            { key: 'active' as const, label: `Activos y Autorizados (${runningPermits.length + authorizedPermits.length})` },
            { key: 'authorized' as const, label: `Por Ingresar (${authorizedPermits.length})` },
            { key: 'closed' as const, label: `Cerrados (${closedPermits.length})` },
          ].map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setTabFilter(tab.key)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 min-h-[36px] ${
                tabFilter === tab.key
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Cards Grid (Mobile-first & Desktop crisp) */}
      {displayedList.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
          No hay permisos en esta vista de vigilancia.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {displayedList.map((permit) => {
            const isRunning = permit.estado === PermitStatus.EN_EJECUCION;
            const isAuthorized = permit.estado === PermitStatus.AUTORIZADO;
            const isClosed = permit.estado === PermitStatus.CERRADO;
            const closure = permit.aprobacionesCierre ?? {
              supervisor: { decision: isClosed ? ('Aprobado' as const) : ('Pendiente' as const) },
              ejecutante: { decision: isClosed ? ('Aprobado' as const) : ('Pendiente' as const) },
              vigilancia: { decision: isClosed ? ('Aprobado' as const) : ('Pendiente' as const) },
            };
            const timeInfo = getTimeRemainingInfo(
              permit.fechaInicio,
              permit.fechaFinEstimada,
              nowMs,
              config.alertaVencimientoMinutos
            );
            const photoReqs = getClosureRequirementsStatus(permit);

            const borderClass =
              isRunning && timeInfo.status === 'overdue'
                ? 'border-red-300 bg-red-50/30'
                : isRunning && timeInfo.status === 'warning'
                  ? 'border-amber-300 bg-amber-50/30'
                  : 'border-slate-200 bg-white';

            return (
              <article
                key={permit.id}
                className={`rounded-xl border p-5 flex flex-col justify-between gap-4 ${borderClass}`}
              >
                <div className="space-y-3">
                  {/* Top row */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-slate-900">
                        {permit.folio}
                      </span>
                      <StatusLabel status={permit.estado} />
                    </div>

                    {/* Live Time Remaining Indicator */}
                    {isRunning && (
                      <div
                        className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-mono font-semibold tabular-nums ${
                          timeInfo.status === 'overdue'
                            ? 'border-red-300 bg-red-100 text-red-900'
                            : timeInfo.status === 'warning'
                              ? 'border-amber-300 bg-amber-100 text-amber-900'
                              : 'border-slate-200 bg-slate-100 text-slate-800'
                        }`}
                      >
                        {timeInfo.status === 'overdue' ? (
                          <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
                        ) : (
                          <Clock className="h-3.5 w-3.5 shrink-0" />
                        )}
                        <span>
                          {timeInfo.status === 'overdue'
                            ? `Vencido (${timeInfo.label})`
                            : `Restante: ${timeInfo.label}`}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Alert message if warning or overdue */}
                  {isRunning && timeInfo.status !== 'normal' && (
                    <div
                      className={`rounded-lg px-3 py-2 text-xs font-medium flex items-center gap-2 ${
                        timeInfo.status === 'overdue'
                          ? 'bg-red-100 text-red-900'
                          : 'bg-amber-100 text-amber-900'
                      }`}
                    >
                      <AlertTriangle className="h-4 w-4 shrink-0" />
                      <span>
                        {timeInfo.status === 'overdue'
                          ? 'Tiempo estimado superado. Contactar al Supervisor y proceder a cierre o extensión.'
                          : 'Actividad próxima a su hora límite estimada. Verificar avance en sitio.'}
                      </span>
                    </div>
                  )}

                  {/* Activity & Location */}
                  <div>
                    <h3 className="text-base font-semibold text-slate-900 leading-snug">
                      {permit.descripcionGeneral}
                    </h3>
                    <p className="text-xs text-slate-600 mt-1 flex items-center gap-1.5">
                      <MapPin className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                      <span>
                        {permit.area} — {permit.lugarEspecifico}
                      </span>
                    </p>
                  </div>

                  {/* Key metadata */}
                  <div className="grid grid-cols-2 gap-3 rounded-lg border border-slate-200 bg-white/90 p-3 text-xs">
                    <div>
                      <span className="text-slate-500 block">Contratista</span>
                      <span className="font-medium text-slate-900 line-clamp-1">
                        {permit.contratistaRazonSocial}
                      </span>
                      <span className="text-slate-600 block truncate">
                        {permit.contratistaNombre}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 block">Supervisor</span>
                      <span className="font-medium text-slate-900 flex items-center gap-1 mt-0.5">
                        <UserCheck className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                        <span className="truncate">{permit.supervisorNombre}</span>
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 block">Inicio programado / real</span>
                      <span className="font-mono text-slate-800 tabular-nums">
                        {formatDateTimeEs(permit.horaRealInicio || permit.fechaInicio)}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 block">
                        {isClosed ? 'Hora real de cierre' : 'Fin estimado'}
                      </span>
                      <span className="font-mono text-slate-800 tabular-nums">
                        {formatDateTimeEs(
                          isClosed ? permit.horaRealCierre : permit.fechaFinEstimada
                        )}
                      </span>
                    </div>
                  </div>

                  {/* Progress bar & 3-party closure status for active jobs */}
                  {isRunning && (
                    <div className="space-y-2.5">
                      <div className="h-1.5 w-full rounded-full bg-slate-200 overflow-hidden">
                        <div
                          className={`h-full transition-all ${
                            timeInfo.status === 'overdue'
                              ? 'bg-red-600'
                              : timeInfo.status === 'warning'
                                ? 'bg-amber-500'
                                : 'bg-sky-600'
                          }`}
                          style={{ width: `${timeInfo.progressPercent}%` }}
                        />
                      </div>

                      <div className="rounded-lg border border-slate-200 bg-slate-50/80 p-2.5 space-y-2">
                        <span className="text-[11px] font-semibold text-slate-700 block">
                          Requisitos de cierre ({photoReqs.completedCount}/2 fotos):
                        </span>
                        <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                          <div
                            className={`rounded border px-2 py-1 text-center font-medium ${
                              photoReqs.hasActivityReviewPhoto
                                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                                : 'border-amber-200 bg-amber-50 text-amber-900'
                            }`}
                          >
                            <span className="block truncate">Revisión actividad</span>
                            <span className="text-[10px]">
                              {photoReqs.hasActivityReviewPhoto
                                ? 'Foto lista'
                                : photoReqs.activityReviewStatus === 'solicitada'
                                  ? 'Solicitada'
                                  : 'Pendiente'}
                            </span>
                          </div>
                          <div
                            className={`rounded border px-2 py-1 text-center font-medium ${
                              photoReqs.hasCleanAreaPhoto
                                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                                : 'border-amber-200 bg-amber-50 text-amber-900'
                            }`}
                          >
                            <span className="block truncate">Área limpia</span>
                            <span className="text-[10px]">
                              {photoReqs.hasCleanAreaPhoto ? 'Foto lista' : 'Pendiente'}
                            </span>
                          </div>
                        </div>
                        <span className="text-[11px] font-semibold text-slate-700 block pt-0.5">
                          Firmas requeridas para cierre:
                        </span>
                        <div className="grid grid-cols-3 gap-1.5 text-[11px]">
                          {[
                            { label: 'Ejecutante', status: closure.ejecutante.decision },
                            { label: 'Supervisor', status: closure.supervisor.decision },
                            { label: 'Vigilancia', status: closure.vigilancia.decision },
                          ].map((st) => (
                            <div
                              key={st.label}
                              className={`rounded border px-2 py-1 text-center font-medium ${
                                st.status === 'Aprobado'
                                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                                  : 'border-slate-200 bg-white text-slate-600'
                              }`}
                            >
                              <span className="block truncate">{st.label}</span>
                              <span className="text-[10px]">
                                {st.status === 'Aprobado' ? 'Aprobado' : 'Pendiente'}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}

                  {isClosed && permit.observacionesCierre && (
                    <p className="text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-lg p-2.5">
                      <strong>Cierre:</strong> {permit.observacionesCierre}
                      {permit.evidenciasCierre.length > 0 &&
                        ` · ${permit.evidenciasCierre.length} evidencia(s) adjunta(s)`}
                    </p>
                  )}
                </div>

                {/* Action buttons */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setDetailPermit(permit)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 min-h-[44px]"
                  >
                    <Eye className="h-4 w-4" />
                    <span>Ver detalle</span>
                  </button>

                  {canOperateGate && isAuthorized && (
                    <button
                      type="button"
                      onClick={() =>
                        startPermitExecution(permit.id, new Date().toISOString())
                      }
                      className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 min-h-[44px]"
                    >
                      <PlayCircle className="h-4 w-4" />
                      <span>Registrar Ingreso</span>
                    </button>
                  )}

                  {canOperateGate && isRunning && (
                    closure.vigilancia.decision === 'Pendiente' ? (
                      <button
                        type="button"
                        onClick={() => openClosureModal(permit)}
                        className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-medium min-h-[44px] ${
                          photoReqs.canClose
                            ? 'bg-emerald-700 text-white hover:bg-emerald-800'
                            : 'border border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100'
                        }`}
                      >
                        {photoReqs.canClose ? (
                          <CheckCircle2 className="h-4 w-4" />
                        ) : (
                          <Lock className="h-4 w-4" />
                        )}
                        <span>
                          {!photoReqs.canClose
                            ? `Cierre bloqueado (${photoReqs.completedCount}/2 fotos)`
                            : closure.supervisor.decision === 'Aprobado' &&
                                closure.ejecutante.decision === 'Aprobado'
                              ? 'Aprobar y Cerrar Permiso'
                              : 'Registrar Cierre (Vigilancia)'}
                        </span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setDetailPermit(permit)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs font-medium text-amber-900 hover:bg-amber-100 min-h-[44px]"
                      >
                        <Clock className="h-4 w-4" />
                        <span>Esperando firmas de cierre</span>
                      </button>
                    )
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Detail Drawer */}
      {detailPermit && (
        <PermitDetailDrawer
          permit={permits.find((p) => p.id === detailPermit.id) || detailPermit}
          onClose={() => setDetailPermit(null)}
        />
      )}

      {/* Closure Modal */}
      {liveClosingPermit && closingReqs && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/60 backdrop-blur-xs p-0 sm:p-4"
          onClick={() => setClosingPermit(null)}
        >
          <form
            onSubmit={handleConfirmClose}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-t-2xl sm:rounded-2xl border border-slate-200 bg-white shadow-2xl overflow-hidden"
          >
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <div>
                <h3 className="text-base font-semibold text-slate-900">
                  Cerrar Permiso {liveClosingPermit.folio}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Registra la hora real de salida y evidencia del área entregada.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setClosingPermit(null)}
                className="p-2 text-slate-500 hover:bg-slate-100 rounded-lg min-h-[40px] min-w-[40px]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              {!closingReqs.canClose && (
                <div className="rounded-lg border border-red-200 bg-red-50 p-3.5 text-xs text-red-900 space-y-1.5">
                  <p className="font-semibold flex items-center gap-1.5">
                    <Lock className="h-4 w-4 shrink-0" />
                    <span>No es posible cerrar el permiso todavía ({closingReqs.completedCount}/2 fotos)</span>
                  </p>
                  <ul className="list-disc list-inside space-y-0.5">
                    {closingReqs.missingReasons.map((reason, idx) => (
                      <li key={idx}>{reason}</li>
                    ))}
                  </ul>
                  <button
                    type="button"
                    onClick={() => {
                      const target = liveClosingPermit;
                      setClosingPermit(null);
                      setDetailPermit(target);
                    }}
                    className="mt-1 inline-flex items-center gap-1 rounded-md border border-red-300 bg-white px-2.5 py-1.5 text-[11px] font-medium text-red-900 hover:bg-red-100"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    <span>Abrir detalle del permiso</span>
                  </button>
                </div>
              )}

              {(() => {
                const modalClosure = liveClosingPermit.aprobacionesCierre ?? {
                  supervisor: { decision: 'Pendiente' as const },
                  ejecutante: { decision: 'Pendiente' as const },
                  vigilancia: { decision: 'Pendiente' as const },
                };
                const otherPending =
                  modalClosure.supervisor.decision !== 'Aprobado' ||
                  modalClosure.ejecutante.decision !== 'Aprobado';
                return otherPending ? (
                  <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 space-y-1">
                    <p className="font-semibold">Aprobación tripartita de cierre</p>
                    <p>
                      Al confirmar, quedará registrada la firma de Vigilancia. El permiso pasará a estado{' '}
                      <strong>Cerrado</strong> en cuanto también aprueben el cierre{' '}
                      {modalClosure.ejecutante.decision !== 'Aprobado' &&
                      modalClosure.supervisor.decision !== 'Aprobado'
                        ? 'quien realiza la actividad y el Supervisor'
                        : modalClosure.ejecutante.decision !== 'Aprobado'
                          ? 'quien realiza la actividad'
                          : 'el Supervisor de la Actividad'}
                      .
                    </p>
                  </div>
                ) : null;
              })()}

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Hora real de cierre *
                </label>
                <input
                  type="datetime-local"
                  required
                  value={closeTimeLocal}
                  onChange={(e) => setCloseTimeLocal(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Observaciones de cierre (opcional)
                </label>
                <textarea
                  rows={3}
                  value={closeObs}
                  onChange={(e) => setCloseObs(e.target.value)}
                  placeholder="Condición en la que se entrega el área, retiro de LOTO, limpieza, salida de personal..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5 flex items-center gap-1.5">
                  <Camera className="h-3.5 w-3.5 text-slate-500" />
                  <span>Evidencia adicional de cierre (opcional)</span>
                </label>
                <FileUploader
                  files={closeEvidence}
                  onChange={setCloseEvidence}
                  uploadedBy={session.nombreUsuario}
                  accept="image/*,.pdf"
                  label="Tomar foto o adjuntar evidencia de cierre"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 border-t border-slate-200 px-5 py-3.5 bg-slate-50">
              <button
                type="button"
                onClick={() => setClosingPermit(null)}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 min-h-[44px]"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={!closingReqs.canClose}
                className={`inline-flex items-center gap-2 rounded-lg px-5 py-2 text-sm font-medium min-h-[44px] ${
                  closingReqs.canClose
                    ? 'bg-emerald-700 text-white hover:bg-emerald-800'
                    : 'bg-slate-200 text-slate-500 cursor-not-allowed'
                }`}
              >
                {closingReqs.canClose ? (
                  <CheckCircle2 className="h-4 w-4" />
                ) : (
                  <Lock className="h-4 w-4" />
                )}
                <span>
                  {(liveClosingPermit.aprobacionesCierre?.supervisor.decision === 'Aprobado' &&
                    liveClosingPermit.aprobacionesCierre?.ejecutante.decision === 'Aprobado')
                    ? 'Aprobar y Cerrar Permiso'
                    : 'Registrar cierre de Vigilancia'}
                </span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
