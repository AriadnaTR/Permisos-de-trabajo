import React from 'react';
import {
  ArrowRight,
  Building2,
  ClipboardCheck,
  Clock,
  FlaskConical,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { ChemicalStatus, ContractorStatus, PermitStatus, SystemRole } from '../types';
import {
  ROLE_LABELS,
  formatDateTimeEs,
  requiresMedicalValidation,
} from '../utils/fileUtils';
import { StatusLabel } from './StatusLabel';

interface OverviewDashboardProps {
  onNavigate: (
    view: 'overview' | 'contractors' | 'permits' | 'chemicals' | 'vigilancia' | 'admin',
    refId?: string
  ) => void;
}

export function OverviewDashboard({ onNavigate }: OverviewDashboardProps) {
  const {
    visibleContractors,
    visiblePermits,
    visibleChemicals,
    session,
    activePermissions,
    activeContractorProfile,
    roleNotifications,
  } = useApp();

  const contractorsInValidation = visibleContractors.filter(
    (c) => c.estado === ContractorStatus.EN_VALIDACION
  );
  const contractorsAuthorized = visibleContractors.filter(
    (c) => c.estado === ContractorStatus.AUTORIZADO
  );

  const permitsInReview = visiblePermits.filter(
    (p) => p.estado === PermitStatus.EN_REVISION
  );
  const permitsAuthorized = visiblePermits.filter(
    (p) => p.estado === PermitStatus.AUTORIZADO
  );
  const permitsRunning = visiblePermits.filter(
    (p) => p.estado === PermitStatus.EN_EJECUCION
  );
  const permitsClosed = visiblePermits.filter(
    (p) => p.estado === PermitStatus.CERRADO
  );

  const pendingMyApproval = visiblePermits.filter((p) => {
    if (p.estado !== PermitStatus.EN_REVISION) return false;
    if (session.rol === SystemRole.ADMIN) return true;
    const matchSup =
      activePermissions.aprobarPermisoSupervisor &&
      p.aprobaciones.supervisor.decision === 'Pendiente';
    const matchFac =
      activePermissions.aprobarPermisoFacilities &&
      p.aprobaciones.facilities.decision === 'Pendiente';
    const matchSeg =
      activePermissions.aprobarPermisoSeguridad &&
      p.aprobaciones.seguridad.decision === 'Pendiente';
    const matchMed =
      activePermissions.aprobarPermisoServicioMedico &&
      requiresMedicalValidation(p.riesgosAplican || []) &&
      (p.aprobaciones.servicioMedico?.decision ?? 'Pendiente') === 'Pendiente';
    if (
      activePermissions.aprobarPermisoSupervisor ||
      activePermissions.aprobarPermisoFacilities ||
      activePermissions.aprobarPermisoSeguridad ||
      activePermissions.aprobarPermisoServicioMedico
    ) {
      return matchSup || matchFac || matchSeg || matchMed;
    }
    return true;
  });

  const chemicalsInReview = visibleChemicals.filter(
    (c) => c.estado === ChemicalStatus.EN_REVISION
  );
  const chemicalsAuthorized = visibleChemicals.filter(
    (c) => c.estado === ChemicalStatus.AUTORIZADO
  );

  const canSeeContractors = activePermissions.accesoContratistas;
  const canSeeVigilancia = activePermissions.accesoVigilancia;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <p className="text-xs font-medium text-slate-500">
            Sesión activa · {ROLE_LABELS[session.rol]}
          </p>
          <h2 className="text-2xl font-semibold text-slate-900 mt-0.5">
            Bienvenido, {session.nombreUsuario}
          </h2>
        </div>
        {session.rol === SystemRole.CONTRATISTA && activeContractorProfile && (
          <StatusLabel status={activeContractorProfile.estado} />
        )}
      </div>

      {/* 4-column KPI strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {canSeeContractors ? (
          <button
            type="button"
            onClick={() => onNavigate('contractors')}
            className="text-left rounded-xl border border-slate-200 bg-white p-4 hover:border-slate-300 transition-colors"
          >
            <div className="flex items-center justify-between text-slate-500">
              <span className="text-xs font-medium">Contratistas en validación</span>
              <Building2 className="h-4 w-4" />
            </div>
            <p className="text-2xl font-bold text-slate-900 font-mono tabular-nums mt-2">
              {contractorsInValidation.length}
            </p>
            <p className="text-xs text-slate-500 mt-1">
              {contractorsAuthorized.length} autorizados
            </p>
          </button>
        ) : session.rol === SystemRole.SERVICIO_MEDICO ? (
          <button
            type="button"
            onClick={() => onNavigate('chemicals')}
            className="text-left rounded-xl border border-slate-200 bg-white p-4 hover:border-slate-300 transition-colors"
          >
            <div className="flex items-center justify-between text-slate-500">
              <span className="text-xs font-medium">Químicos por evaluar</span>
              <FlaskConical className="h-4 w-4" />
            </div>
            <p className="text-2xl font-bold text-amber-700 font-mono tabular-nums mt-2">
              {chemicalsInReview.length}
            </p>
            <p className="text-xs text-slate-500 mt-1">
              {chemicalsAuthorized.length} autorizados
            </p>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => onNavigate('vigilancia')}
            className="text-left rounded-xl border border-slate-200 bg-white p-4 hover:border-slate-300 transition-colors"
          >
            <div className="flex items-center justify-between text-slate-500">
              <span className="text-xs font-medium">Permisos por ingresar</span>
              <ShieldCheck className="h-4 w-4" />
            </div>
            <p className="text-2xl font-bold text-emerald-700 font-mono tabular-nums mt-2">
              {permitsAuthorized.length}
            </p>
            <p className="text-xs text-slate-500 mt-1">Listos en caseta</p>
          </button>
        )}

        <button
          type="button"
          onClick={() => onNavigate('permits')}
          className="text-left rounded-xl border border-slate-200 bg-white p-4 hover:border-slate-300 transition-colors"
        >
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-medium">
              {session.rol === SystemRole.SERVICIO_MEDICO
                ? 'Validaciones médicas'
                : 'Permisos en revisión'}
            </span>
            <ClipboardCheck className="h-4 w-4" />
          </div>
          <p className="text-2xl font-bold text-amber-700 font-mono tabular-nums mt-2">
            {permitsInReview.length}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            {session.rol === SystemRole.SERVICIO_MEDICO
              ? `${pendingMyApproval.length} por tomar presión`
              : `${pendingMyApproval.length} requieren atención`}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate(canSeeVigilancia ? 'vigilancia' : 'permits')}
          className="text-left rounded-xl border border-slate-200 bg-white p-4 hover:border-slate-300 transition-colors"
        >
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-medium">En ejecución activa</span>
            <Clock className="h-4 w-4" />
          </div>
          <p className="text-2xl font-bold text-sky-700 font-mono tabular-nums mt-2">
            {permitsRunning.length}
          </p>
          <p className="text-xs text-slate-500 mt-1">Trabajos en curso</p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate(canSeeVigilancia ? 'vigilancia' : 'permits')}
          className="text-left rounded-xl border border-slate-200 bg-white p-4 hover:border-slate-300 transition-colors"
        >
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-medium">Permisos cerrados</span>
            <ShieldAlert className="h-4 w-4" />
          </div>
          <p className="text-2xl font-bold text-slate-900 font-mono tabular-nums mt-2">
            {permitsClosed.length}
          </p>
          <p className="text-xs text-slate-500 mt-1">Con trazabilidad completa</p>
        </button>
      </div>

      {/* Actionable Queues */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="border-b border-slate-200 px-5 py-3.5 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900">
              {session.rol === SystemRole.VIGILANCIA
                ? 'Permisos Autorizados y En Curso'
                : 'Bandeja de Atención Prioritaria'}
            </h3>
            <button
              type="button"
              onClick={() =>
                onNavigate(session.rol === SystemRole.VIGILANCIA ? 'vigilancia' : 'permits')
              }
              className="text-xs font-medium text-slate-700 hover:text-slate-900 inline-flex items-center gap-1"
            >
              <span>Ver todos</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {visiblePermits.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              No hay permisos asignados para tu rol actualmente.
            </div>
          ) : (
            <ul className="divide-y divide-slate-200">
              {visiblePermits.slice(0, 5).map((p) => (
                <li key={p.id}>
                  <button
                    type="button"
                    onClick={() =>
                      onNavigate(
                        session.rol === SystemRole.VIGILANCIA ? 'vigilancia' : 'permits',
                        p.id
                      )
                    }
                    className="w-full text-left px-5 py-3.5 hover:bg-slate-50 transition-colors flex items-center justify-between gap-4"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-semibold text-slate-900">
                          {p.folio}
                        </span>
                        <span className="text-xs text-slate-500 truncate">· {p.area}</span>
                      </div>
                      <p className="text-sm font-medium text-slate-800 truncate mt-0.5">
                        {p.descripcionGeneral}
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {p.contratistaRazonSocial} · Sup: {p.supervisorNombre}
                      </p>
                    </div>
                    <StatusLabel status={p.estado} />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Notifications preview */}
        <div className="lg:col-span-5 rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="border-b border-slate-200 px-5 py-3.5">
            <h3 className="text-sm font-semibold text-slate-900">
              Alertas y Notificaciones Recientes
            </h3>
          </div>
          {roleNotifications.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              Sin notificaciones recientes para tu rol.
            </div>
          ) : (
            <ul className="divide-y divide-slate-200">
              {roleNotifications.slice(0, 5).map((n) => (
                <li key={n.id}>
                  <button
                    type="button"
                    onClick={() =>
                      onNavigate(
                        n.referenciaTipo === 'contractor'
                          ? 'contractors'
                          : n.referenciaTipo === 'chemical'
                            ? 'chemicals'
                            : 'permits',
                        n.referenciaId
                      )
                    }
                    className="w-full text-left px-5 py-3.5 hover:bg-slate-50 transition-colors space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`text-xs font-semibold ${
                          n.severidad === 'error'
                            ? 'text-red-700'
                            : n.severidad === 'warning'
                              ? 'text-amber-700'
                              : n.severidad === 'success'
                                ? 'text-emerald-700'
                                : 'text-slate-900'
                        }`}
                      >
                        {n.titulo}
                      </span>
                      <span className="text-[11px] font-mono text-slate-400 tabular-nums shrink-0">
                        {formatDateTimeEs(n.fecha)}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 line-clamp-2">{n.mensaje}</p>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
