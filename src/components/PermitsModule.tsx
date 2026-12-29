import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  Calendar,
  ChevronRight,
  Lock,
  Plus,
  Search,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { ContractorStatus, PermitStatus, SystemRole, WorkPermit } from '../types';
import {
  formatDateTimeEs,
  getClosureRequirementsStatus,
  getContractorExpirationStatus,
  requiresMedicalValidation,
} from '../utils/fileUtils';
import { PermitDetailDrawer } from './PermitDetailDrawer';
import { PermitWizardModal } from './PermitWizardModal';
import { StatusLabel } from './StatusLabel';

interface PermitsModuleProps {
  focusedPermitId?: string | null;
  onClearFocus?: () => void;
  onGoToContractor?: () => void;
}

export function PermitsModule({
  focusedPermitId,
  onClearFocus,
  onGoToContractor,
}: PermitsModuleProps) {
  const {
    visiblePermits,
    contractors,
    config,
    session,
    activeContractorProfile,
  } = useApp();

  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [areaFilter, setAreaFilter] = useState<string>('ALL');
  const [contractorFilter, setContractorFilter] = useState<string>('ALL');
  const [dateFilter, setDateFilter] = useState<string>('');

  const [selectedPermitId, setSelectedPermitId] = useState<string | null>(
    focusedPermitId || null
  );
  const [wizardOpen, setWizardOpen] = useState(false);
  const [editingPermit, setEditingPermit] = useState<WorkPermit | undefined>(undefined);

  const isContractorRole = session.rol === SystemRole.CONTRATISTA;
  const isAdminRole = session.rol === SystemRole.ADMIN;
  const isSupervisorRole = session.rol === SystemRole.SUPERVISOR;

  const contractorExpiration = getContractorExpirationStatus(activeContractorProfile);

  const canCreatePermit = isContractorRole
    ? activeContractorProfile?.estado === ContractorStatus.AUTORIZADO &&
      !contractorExpiration.hasAnyExpiredDoc
    : isAdminRole;

  const hasAnyAuthorizedContractor = contractors.some(
    (c) =>
      c.estado === ContractorStatus.AUTORIZADO &&
      !getContractorExpirationStatus(c).hasAnyExpiredDoc
  );

  const activePermitId = focusedPermitId || selectedPermitId;
  const selectedPermit = useMemo(
    () => visiblePermits.find((p) => p.id === activePermitId) || null,
    [visiblePermits, activePermitId]
  );

  const filteredPermits = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return visiblePermits.filter((p) => {
      const matchStatus = statusFilter === 'ALL' || p.estado === statusFilter;
      const matchArea = areaFilter === 'ALL' || p.area === areaFilter;
      const matchContractor =
        contractorFilter === 'ALL' || p.contratistaId === contractorFilter;
      const matchDate =
        !dateFilter ||
        p.fechaInicio.slice(0, 10) === dateFilter ||
        p.fechaFinEstimada.slice(0, 10) === dateFilter;
      const matchSearch =
        !q ||
        p.folio.toLowerCase().includes(q) ||
        p.descripcionGeneral.toLowerCase().includes(q) ||
        p.contratistaRazonSocial.toLowerCase().includes(q) ||
        p.supervisorNombre.toLowerCase().includes(q) ||
        p.area.toLowerCase().includes(q);
      return matchStatus && matchArea && matchContractor && matchDate && matchSearch;
    });
  }, [visiblePermits, statusFilter, areaFilter, contractorFilter, dateFilter, searchTerm]);

  const handleOpenNew = () => {
    setEditingPermit(undefined);
    setWizardOpen(true);
  };

  const handleOpenEdit = (permit: WorkPermit) => {
    setSelectedPermitId(null);
    if (onClearFocus) onClearFocus();
    setEditingPermit(permit);
    setWizardOpen(true);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">
            Permisos de Trabajo a Riesgo
          </h2>
          <p className="text-sm text-slate-600 mt-0.5">
            {isContractorRole
              ? 'Solicita permisos paso a paso y da seguimiento a las firmas de Supervisor, Facilities y Seguridad.'
              : isSupervisorRole
                ? `Mostrando actividades asignadas al supervisor: ${session.supervisorNombre}`
                : session.rol === SystemRole.SERVICIO_MEDICO
                  ? 'Validación médica (presión arterial por persona) para permisos de Trabajos en Alturas, Espacios Confinados y Energía Viva.'
                  : 'Control de solicitudes, aprobaciones técnicas y estado operativo.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {(isContractorRole || isAdminRole) && (
            <button
              type="button"
              disabled={!canCreatePermit || !hasAnyAuthorizedContractor}
              onClick={handleOpenNew}
              className={`inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-medium min-h-[44px] whitespace-nowrap shrink-0 transition-colors ${
                canCreatePermit && hasAnyAuthorizedContractor
                  ? 'bg-slate-900 text-white hover:bg-slate-800'
                  : 'bg-slate-200 text-slate-500 cursor-not-allowed'
              }`}
            >
              {canCreatePermit ? (
                <Plus className="h-4 w-4" />
              ) : (
                <Lock className="h-4 w-4" />
              )}
              <span>Solicitar Permiso</span>
            </button>
          )}
        </div>
      </div>

      {/* Gate notice for unauthorized or expired contractor */}
      {isContractorRole &&
        activeContractorProfile &&
        (activeContractorProfile.estado !== ContractorStatus.AUTORIZADO ||
          contractorExpiration.hasAnyExpiredDoc) && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <AlertCircle className="h-5 w-5 text-amber-700 shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-semibold text-slate-900">
                  {contractorExpiration.hasAnyExpiredDoc
                    ? 'Solicitud de permisos bloqueada por SUA o DC-3 vencido'
                    : `Solicitud de permisos bloqueada (${activeContractorProfile.estado})`}
                </p>
                <p className="text-xs text-slate-700 mt-0.5">
                  {contractorExpiration.hasAnyExpiredDoc
                    ? `Documentos vencidos: ${contractorExpiration.reasons.join(' · ')}. Actualiza tu expediente y pasa nuevamente por validación de Validador 1 y Validador 2.`
                    : 'Los contratistas solo pueden solicitar permisos cuando Validador 1 y Validador 2 aprueban su expediente.'}
                </p>
              </div>
            </div>
            {onGoToContractor && (
              <button
                type="button"
                onClick={onGoToContractor}
                className="inline-flex items-center justify-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 min-h-[40px] whitespace-nowrap shrink-0"
              >
                {contractorExpiration.hasAnyExpiredDoc
                  ? 'Actualizar SUA / DC-3'
                  : 'Ir a mi expediente'}
              </button>
            )}
          </div>
        )}

      {/* Search & Multi-Filters */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-4 relative">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Buscar folio, actividad, supervisor..."
              className="w-full rounded-lg border border-slate-200 bg-slate-50 pl-9 pr-3 py-2 text-sm focus:bg-white focus:border-slate-900 focus:outline-none min-h-[40px]"
            />
          </div>

          <div className="md:col-span-3">
            <select
              aria-label="Filtrar por área"
              value={areaFilter}
              onChange={(e) => setAreaFilter(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-800 min-h-[40px]"
            >
              <option value="ALL">Todas las áreas</option>
              {config.areasDisponibles.map((area) => (
                <option key={area} value={area}>
                  {area}
                </option>
              ))}
            </select>
          </div>

          {!isContractorRole && (
            <div className="md:col-span-3">
              <select
                aria-label="Filtrar por contratista"
                value={contractorFilter}
                onChange={(e) => setContractorFilter(e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-800 min-h-[40px]"
              >
                <option value="ALL">Todos los contratistas</option>
                {contractors.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.razonSocial}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className={isContractorRole ? 'md:col-span-5' : 'md:col-span-2'}>
            <div className="relative">
              <Calendar className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="date"
                aria-label="Filtrar por fecha"
                value={dateFilter}
                onChange={(e) => setDateFilter(e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 pl-9 pr-2 py-2 text-sm text-slate-800 min-h-[40px]"
              />
            </div>
          </div>
        </div>

        {/* Status segmented tabs */}
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto">
          {[
            { key: 'ALL', label: 'Todos' },
            { key: PermitStatus.EN_REVISION, label: 'En revisión' },
            { key: PermitStatus.REQUIERE_CORRECCION, label: 'Corrección' },
            { key: PermitStatus.AUTORIZADO, label: 'Autorizados' },
            { key: PermitStatus.EN_EJECUCION, label: 'En ejecución' },
            { key: PermitStatus.CERRADO, label: 'Cerrados' },
            { key: PermitStatus.RECHAZADO, label: 'Rechazados' },
          ].map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setStatusFilter(tab.key)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 min-h-[34px] ${
                statusFilter === tab.key
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Permits Table (Desktop) & Cards (Mobile) */}
      {filteredPermits.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center space-y-3">
          <p className="text-sm font-medium text-slate-900">
            No se encontraron permisos con los filtros aplicados
          </p>
          <p className="text-xs text-slate-500">
            Ajusta los filtros de búsqueda o solicita un nuevo permiso si tu expediente está autorizado.
          </p>
          {(searchTerm || statusFilter !== 'ALL' || areaFilter !== 'ALL' || dateFilter) && (
            <button
              type="button"
              onClick={() => {
                setSearchTerm('');
                setStatusFilter('ALL');
                setAreaFilter('ALL');
                setContractorFilter('ALL');
                setDateFilter('');
              }}
              className="inline-flex items-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Limpiar filtros
            </button>
          )}
        </div>
      ) : (
        <>
          {/* Desktop Data Grid */}
          <div className="hidden lg:block rounded-xl border border-slate-200 bg-white overflow-hidden">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="px-4 py-3">Folio</th>
                  <th className="px-4 py-3">Actividad y Área</th>
                  <th className="px-4 py-3">Contratista</th>
                  <th className="px-4 py-3">Supervisor</th>
                  <th className="px-4 py-3">Ventana Estimada</th>
                  <th className="px-4 py-3">Firmas (S / F / E / M)</th>
                  <th className="px-4 py-3">Estado</th>
                  <th className="px-4 py-3 text-right">Detalle</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {filteredPermits.map((p) => (
                  <tr
                    key={p.id}
                    onClick={() => setSelectedPermitId(p.id)}
                    className="hover:bg-slate-50 cursor-pointer transition-colors"
                  >
                    <td className="px-4 py-3.5 font-mono text-xs font-semibold text-slate-900 whitespace-nowrap">
                      {p.folio}
                    </td>
                    <td className="px-4 py-3.5 max-w-xs">
                      <p className="font-medium text-slate-900 truncate">{p.descripcionGeneral}</p>
                      <p className="text-xs text-slate-500 truncate mt-0.5">{p.area}</p>
                    </td>
                    <td className="px-4 py-3.5 max-w-[180px]">
                      <p className="text-xs font-medium text-slate-800 truncate">
                        {p.contratistaRazonSocial}
                      </p>
                      <p className="text-xs text-slate-500 truncate">{p.contratistaNombre}</p>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-700 whitespace-nowrap">
                      {p.supervisorNombre}
                    </td>
                    <td className="px-4 py-3.5 text-xs font-mono text-slate-600 tabular-nums whitespace-nowrap">
                      <div>{formatDateTimeEs(p.fechaInicio)}</div>
                      <div className="text-slate-400">Duración: {p.duracionTexto}</div>
                    </td>
                    <td className="px-4 py-3.5 text-xs font-mono whitespace-nowrap">
                      <span
                        className={
                          p.aprobaciones.supervisor.decision === 'Aprobado'
                            ? 'text-emerald-700 font-semibold'
                            : p.aprobaciones.supervisor.decision === 'Rechazado'
                              ? 'text-red-700 font-semibold'
                              : 'text-slate-400'
                        }
                      >
                        S:{p.aprobaciones.supervisor.decision === 'Aprobado' ? 'OK' : p.aprobaciones.supervisor.decision === 'Rechazado' ? 'NO' : '·'}
                      </span>{' '}
                      /{' '}
                      <span
                        className={
                          p.aprobaciones.facilities.decision === 'Aprobado'
                            ? 'text-emerald-700 font-semibold'
                            : p.aprobaciones.facilities.decision === 'Rechazado'
                              ? 'text-red-700 font-semibold'
                              : 'text-slate-400'
                        }
                      >
                        F:{p.aprobaciones.facilities.decision === 'Aprobado' ? 'OK' : p.aprobaciones.facilities.decision === 'Rechazado' ? 'NO' : '·'}
                      </span>{' '}
                      /{' '}
                      <span
                        className={
                          p.aprobaciones.seguridad.decision === 'Aprobado'
                            ? 'text-emerald-700 font-semibold'
                            : p.aprobaciones.seguridad.decision === 'Rechazado'
                              ? 'text-red-700 font-semibold'
                              : 'text-slate-400'
                        }
                      >
                        E:{p.aprobaciones.seguridad.decision === 'Aprobado' ? 'OK' : p.aprobaciones.seguridad.decision === 'Rechazado' ? 'NO' : '·'}
                      </span>
                      {requiresMedicalValidation(p.riesgosAplican || []) && (
                        <>
                          {' '}
                          /{' '}
                          <span
                            className={
                              p.aprobaciones.servicioMedico?.decision === 'Aprobado'
                                ? 'text-emerald-700 font-semibold'
                                : p.aprobaciones.servicioMedico?.decision === 'Rechazado'
                                  ? 'text-red-700 font-semibold'
                                  : 'text-sky-700 font-semibold'
                            }
                          >
                            M:
                            {p.aprobaciones.servicioMedico?.decision === 'Aprobado'
                              ? 'OK'
                              : p.aprobaciones.servicioMedico?.decision === 'Rechazado'
                                ? 'NO'
                                : '·'}
                          </span>
                        </>
                      )}
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <StatusLabel status={p.estado} />
                      {p.estado === PermitStatus.EN_EJECUCION && (() => {
                        const reqs = getClosureRequirementsStatus(p);
                        return (
                          <div
                            className={`text-[10px] font-medium mt-1 ${
                              reqs.canClose ? 'text-emerald-700' : 'text-amber-800'
                            }`}
                          >
                            {reqs.activityReviewStatus === 'solicitada'
                              ? `Foto solicitada · ${reqs.completedCount}/2`
                              : `Fotos cierre: ${reqs.completedCount}/2`}
                          </div>
                        );
                      })()}
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedPermitId(p.id);
                        }}
                        className="inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
                      >
                        <span>Abrir</span>
                        <ChevronRight className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile Touch Cards */}
          <div className="lg:hidden space-y-3">
            {filteredPermits.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setSelectedPermitId(p.id)}
                className="w-full text-left rounded-xl border border-slate-200 bg-white p-4 space-y-2.5 active:scale-[0.99] transition-transform"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-semibold text-slate-900">{p.folio}</span>
                  <StatusLabel status={p.estado} />
                </div>
                <p className="text-sm font-semibold text-slate-900 line-clamp-2">
                  {p.descripcionGeneral}
                </p>
                <p className="text-xs text-slate-600">
                  {p.area} · Sup: {p.supervisorNombre}
                </p>
                <div className="flex items-center justify-between text-xs text-slate-500 pt-1 border-t border-slate-100 tabular-nums">
                  <span>{formatDateTimeEs(p.fechaInicio)}</span>
                  <span>
                    {p.estado === PermitStatus.EN_EJECUCION
                      ? `Fotos: ${getClosureRequirementsStatus(p).completedCount}/2 · ${p.duracionTexto}`
                      : p.duracionTexto}
                  </span>
                </div>
              </button>
            ))}
          </div>
        </>
      )}

      {/* Detail Drawer */}
      {selectedPermit && (
        <PermitDetailDrawer
          permit={selectedPermit}
          onClose={() => {
            setSelectedPermitId(null);
            if (onClearFocus) onClearFocus();
          }}
          onEditPermit={handleOpenEdit}
        />
      )}

      {/* Create / Edit Wizard */}
      {wizardOpen && (
        <PermitWizardModal
          existingPermit={editingPermit}
          onClose={() => {
            setWizardOpen(false);
            setEditingPermit(undefined);
          }}
          onSubmitted={(saved) => {
            setWizardOpen(false);
            setEditingPermit(undefined);
            setSelectedPermitId(saved.id);
          }}
        />
      )}
    </div>
  );
}
