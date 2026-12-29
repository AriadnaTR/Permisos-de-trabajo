import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  FlaskConical,
  History,
  MessageSquare,
  Plus,
  Search,
  Send,
  ShieldCheck,
  Stethoscope,
  X,
  XCircle,
} from 'lucide-react';
import { ChemicalDraftInput, useApp } from '../context/AppContext';
import {
  AttachmentFile,
  ChemicalRequest,
  ChemicalStatus,
  ContractorStatus,
  PermitApprovalDecision,
  SystemRole,
} from '../types';
import {
  formatDateTimeEs,
  getContractorExpirationStatus,
} from '../utils/fileUtils';
import { FileUploader } from './FileUploader';
import { StatusLabel } from './StatusLabel';

const ESTADOS_FISICOS = ['Líquido', 'Sólido', 'Gas', 'Aerosol', 'Pasta / Gel', 'Polvo'];

const EPP_QUIMICO_LIST = [
  'Lentes de seguridad herméticos',
  'Careta facial completa contra salpicaduras',
  'Guantes de nitrilo resistentes a solventes',
  'Guantes de neopreno / nitrilo largos',
  'Respirador media cara con cartuchos para vapores orgánicos',
  'Respirador N95 / P100 para polvos y neblinas',
  'Mandil impermeable resistente a químicos',
  'Overol químico / Tyvek',
  'Botas de hule impermeables',
  'Calzado de seguridad dieléctrico',
];

const PICTOGRAMAS_SGA = [
  'Explosivo (GHS01)',
  'Inflamable (GHS02)',
  'Comburente / Oxidante (GHS03)',
  'Gas a presión (GHS04)',
  'Corrosivo (GHS05)',
  'Toxicidad aguda (GHS06)',
  'Irritación / Peligro a la salud (GHS07)',
  'Peligro grave a la salud / CMR (GHS08)',
  'Peligro para el medio ambiente (GHS09)',
  'Sin pictogramas de peligro',
];

const RESIDUO_TIPOS = [
  'Residuo Peligroso',
  'Residuo de Manejo Especial',
  'Residuo No Peligroso / Urbano',
  'Sin residuo',
];

const VIAS_EXPOSICION = [
  'Inhalación',
  'Contacto dérmico / piel',
  'Contacto ocular',
  'Ingestión',
  'Parenteral',
];

const EFECTOS_EXPOSICION = [
  'Agudos / Inmediatos',
  'Crónicos / Largo plazo',
  'Irritación',
  'Corrosión / Quemadura',
  'Sensibilización',
  'Toxicidad sistémica',
  'Carcinogénico / Mutagénico',
];

interface ChemicalsModuleProps {
  focusedChemicalId?: string | null;
  onClearFocus?: () => void;
}

export function ChemicalsModule({ focusedChemicalId, onClearFocus }: ChemicalsModuleProps) {
  const {
    visibleChemicals,
    chemicals,
    session,
    activePermissions,
    activeContractorProfile,
    createOrUpdateChemical,
    reviewChemical,
  } = useApp();

  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [selectedId, setSelectedId] = useState<string | null>(focusedChemicalId || null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingChemical, setEditingChemical] = useState<ChemicalRequest | undefined>(undefined);

  // Review form state
  const [reviewComment, setReviewComment] = useState('');
  const [reviewFiles, setReviewFiles] = useState<AttachmentFile[]>([]);
  const [reviewError, setReviewError] = useState<string | null>(null);

  const activeId = focusedChemicalId || selectedId;
  const selectedChemical = useMemo(() => {
    const pool = visibleChemicals.length > 0 ? visibleChemicals : chemicals;
    return pool.find((c) => c.id === activeId) || visibleChemicals[0];
  }, [visibleChemicals, chemicals, activeId]);

  const filteredList = useMemo(() => {
    return visibleChemicals.filter((c) => {
      const matchesStatus = statusFilter === 'ALL' || c.estado === statusFilter;
      const q = searchTerm.trim().toLowerCase();
      const matchesSearch =
        !q ||
        c.folio.toLowerCase().includes(q) ||
        c.nombreComercial.toLowerCase().includes(q) ||
        c.nombreQuimico.toLowerCase().includes(q) ||
        c.nombreProveedor.toLowerCase().includes(q) ||
        c.empresaSolicitante.toLowerCase().includes(q);
      return matchesStatus && matchesSearch;
    });
  }, [visibleChemicals, statusFilter, searchTerm]);

  const canCreateChemical = activePermissions.crearQuimicos;

  const contractorExpiration = getContractorExpirationStatus(activeContractorProfile);

  const isContractorGateBlocked =
    session.rol === SystemRole.CONTRATISTA &&
    (activeContractorProfile?.estado !== ContractorStatus.AUTORIZADO ||
      contractorExpiration.hasAnyExpiredDoc);

  const canReviewSeguridad =
    activePermissions.aprobarQuimicoSeguridad &&
    selectedChemical?.estado === ChemicalStatus.EN_REVISION &&
    selectedChemical.aprobaciones.seguridad.decision !== 'Aprobado';

  const canReviewServicioMedico =
    activePermissions.aprobarQuimicoServicioMedico &&
    selectedChemical?.estado === ChemicalStatus.EN_REVISION &&
    selectedChemical.aprobaciones.servicioMedico.decision !== 'Aprobado';

  const canEditSelected =
    selectedChemical &&
    (selectedChemical.estado === ChemicalStatus.BORRADOR ||
      selectedChemical.estado === ChemicalStatus.REQUIERE_CORRECCION) &&
    (session.rol === SystemRole.ADMIN ||
      (session.rol === SystemRole.CONTRATISTA &&
        selectedChemical.contratistaId === session.contratistaId) ||
      selectedChemical.solicitanteNombre === session.nombreUsuario);

  const handleReviewAction = (
    stage: 'seguridad' | 'servicioMedico',
    decision: Exclude<PermitApprovalDecision, 'Pendiente'>
  ) => {
    if (!selectedChemical) return;
    setReviewError(null);
    if ((decision === 'Rechazado' || decision === 'Corrección solicitada') && !reviewComment.trim()) {
      setReviewError(
        'Debes escribir un comentario explicando el motivo del rechazo o la corrección solicitada.'
      );
      return;
    }
    reviewChemical(selectedChemical.id, stage, decision, reviewComment, reviewFiles);
    setReviewComment('');
    setReviewFiles([]);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">
            Alta y Evaluación de Químicos
          </h2>
          <p className="text-sm text-slate-600 mt-0.5">
            Registro de sustancias químicas con Hoja de Seguridad en español y aprobación obligatoria de Seguridad y Servicio Médico.
          </p>
        </div>

        {canCreateChemical && (
          <button
            type="button"
            disabled={isContractorGateBlocked}
            onClick={() => {
              setEditingChemical(undefined);
              setModalOpen(true);
            }}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed min-h-[44px] whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" />
            <span>Nueva alta de químico</span>
          </button>
        )}
      </div>

      {isContractorGateBlocked && (
        <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4 flex items-start gap-3">
          <AlertTriangle className="h-5 w-5 text-amber-700 shrink-0 mt-0.5" />
          <p className="text-xs sm:text-sm text-slate-700">
            {contractorExpiration.hasAnyExpiredDoc ? (
              <>
                Tu empresa tiene <strong>SUA o constancias DC-3 vencidas</strong> (
                {contractorExpiration.reasons.join(' · ')}). Actualiza tu expediente y pasa nuevamente por validación de Validador 1 y 2 para dar de alta químicos.
              </>
            ) : (
              <>
                Tu empresa debe encontrarse en estado <strong>Contratista Autorizado</strong> (validada por Validador 1 y 2) para dar de alta nuevos químicos.
              </>
            )}
          </p>
        </div>
      )}

      {/* Search & Status Filters */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3.5">
        <div className="relative flex-1 max-w-md">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Buscar por folio, nombre comercial, químico o proveedor..."
            className="w-full rounded-lg border border-slate-200 bg-slate-50 pl-9 pr-3 py-2 text-sm text-slate-900 focus:bg-white focus:border-slate-900 focus:outline-none min-h-[40px]"
          />
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto">
          {[
            { key: 'ALL', label: 'Todos' },
            { key: ChemicalStatus.EN_REVISION, label: 'En revisión' },
            { key: ChemicalStatus.AUTORIZADO, label: 'Autorizados' },
            { key: ChemicalStatus.REQUIERE_CORRECCION, label: 'Corrección' },
            { key: ChemicalStatus.RECHAZADO, label: 'Rechazados' },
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

      {/* Master-Detail Split */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left List */}
        <div className="xl:col-span-5 rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="border-b border-slate-200 px-4 py-3 flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-600">
              Solicitudes de químicos ({filteredList.length})
            </span>
          </div>
          {filteredList.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              No hay registros de químicos que coincidan con la búsqueda.
            </div>
          ) : (
            <ul className="divide-y divide-slate-200">
              {filteredList.map((ch) => {
                const isSelected = selectedChemical?.id === ch.id;
                return (
                  <li key={ch.id}>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedId(ch.id);
                        setReviewComment('');
                        setReviewFiles([]);
                        setReviewError(null);
                        if (onClearFocus) onClearFocus();
                      }}
                      className={`w-full text-left px-4 py-3.5 transition-colors hover:bg-slate-50 ${
                        isSelected ? 'bg-slate-100/80' : 'bg-white'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-xs font-semibold text-slate-900">
                              {ch.folio}
                            </span>
                            <span className="text-xs text-slate-500 truncate">
                              · {ch.estadoFisico}
                            </span>
                          </div>
                          <p className="text-sm font-semibold text-slate-900 truncate mt-0.5">
                            {ch.nombreComercial}
                          </p>
                          <p className="text-xs text-slate-600 truncate">
                            {ch.nombreQuimico}
                          </p>
                        </div>
                        <StatusLabel status={ch.estado} />
                      </div>
                      <div className="mt-2.5 flex flex-wrap items-center gap-2.5 text-[11px] text-slate-500">
                        <span>
                          Seguridad:{' '}
                          <strong
                            className={
                              ch.aprobaciones.seguridad.decision === 'Aprobado'
                                ? 'text-emerald-700'
                                : ch.aprobaciones.seguridad.decision === 'Rechazado'
                                  ? 'text-red-700'
                                  : 'text-amber-700'
                            }
                          >
                            {ch.aprobaciones.seguridad.decision}
                          </strong>
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>
                          Servicio Médico:{' '}
                          <strong
                            className={
                              ch.aprobaciones.servicioMedico.decision === 'Aprobado'
                                ? 'text-emerald-700'
                                : ch.aprobaciones.servicioMedico.decision === 'Rechazado'
                                  ? 'text-red-700'
                                  : 'text-amber-700'
                            }
                          >
                            {ch.aprobaciones.servicioMedico.decision}
                          </strong>
                        </span>
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Right Detail Panel */}
        <div className="xl:col-span-7">
          {!selectedChemical ? (
            <div className="rounded-xl border border-slate-200 bg-white p-12 text-center space-y-2">
              <FlaskConical className="h-8 w-8 text-slate-400 mx-auto" />
              <p className="text-sm font-medium text-slate-900">
                Selecciona una solicitud de químico
              </p>
              <p className="text-xs text-slate-500">
                Aquí podrás consultar su Hoja de Seguridad, riesgos EHS, evaluación médica y emitir aprobación.
              </p>
            </div>
          ) : (
            <div className="rounded-xl border border-slate-200 bg-white divide-y divide-slate-200">
              {/* Top Header */}
              <div className="p-5 flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-sm font-bold text-slate-900">
                      {selectedChemical.folio}
                    </span>
                    <StatusLabel status={selectedChemical.estado} />
                  </div>
                  <h3 className="text-lg font-semibold text-slate-900">
                    {selectedChemical.nombreComercial}
                  </h3>
                  <p className="text-sm text-slate-600">
                    Nombre químico: <span className="font-medium text-slate-800">{selectedChemical.nombreQuimico}</span>
                  </p>
                  <p className="text-xs text-slate-500">
                    Solicitante: {selectedChemical.empresaSolicitante} ({selectedChemical.solicitanteNombre}) · Proveedor: {selectedChemical.nombreProveedor}
                  </p>
                </div>

                {canEditSelected && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingChemical(selectedChemical);
                      setModalOpen(true);
                    }}
                    className="inline-flex items-center justify-center rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 min-h-[40px] whitespace-nowrap shrink-0"
                  >
                    {selectedChemical.estado === ChemicalStatus.REQUIERE_CORRECCION
                      ? 'Corregir y reenviar'
                      : 'Continuar borrador'}
                  </button>
                )}
              </div>

              {/* Dual Approval Panel: Seguridad + Servicio Médico */}
              <div className="p-5 space-y-4">
                <h4 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-slate-500" />
                  <span>Aprobación Obligatoria (Seguridad y Servicio Médico)</span>
                </h4>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {[
                    {
                      key: 'seguridad' as const,
                      label: '1. Seguridad (EHS)',
                      Icon: ShieldCheck,
                      stage: selectedChemical.aprobaciones.seguridad,
                    },
                    {
                      key: 'servicioMedico' as const,
                      label: '2. Servicio Médico',
                      Icon: Stethoscope,
                      stage: selectedChemical.aprobaciones.servicioMedico,
                    },
                  ].map(({ key, label, Icon, stage }) => (
                    <div
                      key={key}
                      className="rounded-lg border border-slate-200 bg-slate-50/70 p-4 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-slate-800 inline-flex items-center gap-1.5">
                          <Icon className="h-3.5 w-3.5 text-slate-600" />
                          {label}
                        </span>
                        <StatusLabel status={stage.decision} />
                      </div>
                      {stage.aprobadorNombre ? (
                        <div className="text-xs text-slate-600 space-y-1">
                          <p className="font-medium text-slate-800">{stage.aprobadorNombre}</p>
                          <p className="tabular-nums text-slate-500">{formatDateTimeEs(stage.fecha)}</p>
                          {stage.comentario && (
                            <p className="rounded-md border border-slate-200 bg-white p-2 text-slate-700 mt-1">
                              {stage.comentario}
                            </p>
                          )}
                        </div>
                      ) : (
                        <p className="text-xs text-slate-500">En espera de dictamen.</p>
                      )}
                    </div>
                  ))}
                </div>

                {/* Reviewer Action Box */}
                {(canReviewSeguridad || canReviewServicioMedico) && (
                  <div className="rounded-xl border border-slate-300 bg-slate-50 p-4 space-y-3">
                    <p className="text-xs font-semibold text-slate-900">
                      Registrar evaluación como {session.nombreUsuario}
                    </p>
                    <textarea
                      rows={2}
                      value={reviewComment}
                      onChange={(e) => setReviewComment(e.target.value)}
                      placeholder="Comentarios u observaciones (obligatorios al rechazar o solicitar corrección)..."
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                    />
                    <FileUploader
                      files={reviewFiles}
                      onChange={setReviewFiles}
                      uploadedBy={session.nombreUsuario}
                      compact
                      label="Adjuntar respaldo opcional (PDF / imagen)"
                    />
                    {reviewError && (
                      <p className="text-xs font-medium text-red-700">{reviewError}</p>
                    )}

                    <div className="space-y-2.5 pt-1">
                      {canReviewSeguridad && (
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-semibold text-slate-700 w-32">
                            Seguridad (EHS):
                          </span>
                          <button
                            type="button"
                            onClick={() => handleReviewAction('seguridad', 'Aprobado')}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 py-2 text-xs font-medium text-white hover:bg-emerald-800 min-h-[38px]"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            <span>Aprobar</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleReviewAction('seguridad', 'Corrección solicitada')}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-white px-3.5 py-2 text-xs font-medium text-amber-800 hover:bg-amber-50 min-h-[38px]"
                          >
                            <AlertTriangle className="h-3.5 w-3.5" />
                            <span>Solicitar corrección</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleReviewAction('seguridad', 'Rechazado')}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-red-300 bg-white px-3.5 py-2 text-xs font-medium text-red-700 hover:bg-red-50 min-h-[38px]"
                          >
                            <XCircle className="h-3.5 w-3.5" />
                            <span>Rechazar</span>
                          </button>
                        </div>
                      )}

                      {canReviewServicioMedico && (
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-semibold text-slate-700 w-32">
                            Servicio Médico:
                          </span>
                          <button
                            type="button"
                            onClick={() => handleReviewAction('servicioMedico', 'Aprobado')}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 py-2 text-xs font-medium text-white hover:bg-emerald-800 min-h-[38px]"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            <span>Aprobar</span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              handleReviewAction('servicioMedico', 'Corrección solicitada')
                            }
                            className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-white px-3.5 py-2 text-xs font-medium text-amber-800 hover:bg-amber-50 min-h-[38px]"
                          >
                            <AlertTriangle className="h-3.5 w-3.5" />
                            <span>Solicitar corrección</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleReviewAction('servicioMedico', 'Rechazado')}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-red-300 bg-white px-3.5 py-2 text-xs font-medium text-red-700 hover:bg-red-50 min-h-[38px]"
                          >
                            <XCircle className="h-3.5 w-3.5" />
                            <span>Rechazar</span>
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Hoja de Seguridad & Identificación */}
              <div className="p-5 space-y-4">
                <h4 className="text-sm font-semibold text-slate-900">
                  Información General y Hoja de Seguridad (HDS)
                </h4>
                <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div>
                    <dt className="text-slate-500">Motivo de solicitud de alta</dt>
                    <dd className="font-medium text-slate-900 mt-0.5">{selectedChemical.motivoSolicitud}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Tiempo de uso</dt>
                    <dd className="font-medium text-slate-900 mt-0.5">{selectedChemical.tiempoUso}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Tipo de contenedor</dt>
                    <dd className="font-medium text-slate-900 mt-0.5">{selectedChemical.tipoContenedor}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Estado físico / Consumo estimado</dt>
                    <dd className="font-medium text-slate-900 mt-0.5">
                      {selectedChemical.estadoFisico} · {selectedChemical.consumoEstimado}
                    </dd>
                  </div>
                  <div className="sm:col-span-2">
                    <dt className="text-slate-500">Manera en que se utilizará el material</dt>
                    <dd className="text-slate-800 mt-0.5 leading-relaxed">{selectedChemical.maneraUso}</dd>
                  </div>
                  {selectedChemical.comentariosGenerales && (
                    <div className="sm:col-span-2">
                      <dt className="text-slate-500">Comentarios generales</dt>
                      <dd className="text-slate-800 mt-0.5">{selectedChemical.comentariosGenerales}</dd>
                    </div>
                  )}
                </dl>

                <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3.5 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-slate-800">
                      ¿Hoja de seguridad (no técnica) enviada y en español?
                    </span>
                    <span
                      className={`font-semibold ${
                        selectedChemical.hojaSeguridadEspanol === 'Sí'
                          ? 'text-emerald-700'
                          : 'text-red-700'
                      }`}
                    >
                      {selectedChemical.hojaSeguridadEspanol}
                    </span>
                  </div>
                  <FileUploader
                    files={
                      selectedChemical.hojaSeguridadArchivo
                        ? [selectedChemical.hojaSeguridadArchivo]
                        : []
                    }
                    onChange={() => {}}
                    uploadedBy=""
                    label="Hoja de Seguridad (HDS)"
                    readOnly
                  />
                </div>
              </div>

              {/* Pictogramas, EPP, Riesgos, Impactos y Residuos */}
              <div className="p-5 space-y-4">
                <h4 className="text-sm font-semibold text-slate-900">
                  Evaluación EHS, Pictogramas, EPP y Residuos
                </h4>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                  <div>
                    <p className="text-slate-500 mb-1.5">Pictogramas aplicables</p>
                    <ul className="list-disc list-inside space-y-1 text-slate-800">
                      {selectedChemical.pictogramas.map((p) => (
                        <li key={p}>{p}</li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <p className="text-slate-500 mb-1.5">EPP requerido para su uso</p>
                    <ul className="list-disc list-inside space-y-1 text-slate-800">
                      {selectedChemical.eppRequerido.map((e) => (
                        <li key={e}>{e}</li>
                      ))}
                    </ul>
                    {selectedChemical.eppAdicional && (
                      <p className="mt-1 text-slate-700">
                        Adicional: {selectedChemical.eppAdicional}
                      </p>
                    )}
                  </div>
                </div>

                <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs pt-2 border-t border-slate-100">
                  <div>
                    <dt className="text-slate-500">Descripción de riesgos</dt>
                    <dd className="text-slate-800 mt-0.5">{selectedChemical.descripcionRiesgos}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Impactos ambientales</dt>
                    <dd className="text-slate-800 mt-0.5">{selectedChemical.impactosAmbientales}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Clasificación de residuo generado</dt>
                    <dd className="font-semibold text-slate-900 mt-0.5">
                      {selectedChemical.residuoGeneradoTipo}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">¿Cuál es el residuo generado?</dt>
                    <dd className="text-slate-800 mt-0.5">{selectedChemical.cualResiduoGenerado}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Aspectos de salud y seguridad</dt>
                    <dd className="text-slate-800 mt-0.5">{selectedChemical.aspectosSaludSeguridad}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Acciones para minimizar aspectos e impactos EHS</dt>
                    <dd className="text-slate-800 mt-0.5">{selectedChemical.accionesMinimizarEhs}</dd>
                  </div>
                </dl>
              </div>

              {/* Evaluación de Salud, Exposición y Mitigación */}
              <div className="p-5 space-y-4">
                <h4 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                  <Stethoscope className="h-4 w-4 text-slate-500" />
                  <span>Daños a la Salud, Vías de Exposición y Mitigación</span>
                </h4>
                <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className="sm:col-span-2">
                    <dt className="text-slate-500">Daños a la salud que genera el químico</dt>
                    <dd className="text-slate-800 mt-0.5">{selectedChemical.danosSalud}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Vías de exposición</dt>
                    <dd className="font-medium text-slate-900 mt-0.5">
                      {selectedChemical.viasExposicion.join(', ') || '—'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Efectos de exposición</dt>
                    <dd className="font-medium text-slate-900 mt-0.5">
                      {selectedChemical.efectosExposicion.join(', ') || '—'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">¿Implica un daño a la salud?</dt>
                    <dd className="font-semibold text-slate-900 mt-0.5">
                      {selectedChemical.implicaDanoSalud}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">¿Cuál es el daño mencionado?</dt>
                    <dd className="text-slate-800 mt-0.5">
                      {selectedChemical.cualDanoMencionado || 'N/A'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">¿Existe forma de disminuir/mitigar o eliminar el riesgo?</dt>
                    <dd className="font-semibold text-slate-900 mt-0.5">
                      {selectedChemical.puedeMitigar}
                    </dd>
                  </div>
                  {selectedChemical.puedeMitigar === 'Sí' ? (
                    <div>
                      <dt className="text-slate-500">Acciones para mitigar o disminuir el riesgo</dt>
                      <dd className="text-slate-800 mt-0.5">
                        {selectedChemical.accionesMitigacion || '—'}
                      </dd>
                    </div>
                  ) : (
                    <div>
                      <dt className="text-slate-500">¿Por qué no se puede mitigar o disminuir?</dt>
                      <dd className="text-slate-800 mt-0.5">
                        {selectedChemical.razonNoMitigable || '—'}
                      </dd>
                    </div>
                  )}
                  {selectedChemical.comentarioAdicional && (
                    <div className="sm:col-span-2">
                      <dt className="text-slate-500">Comentarios adicionales</dt>
                      <dd className="text-slate-800 mt-0.5">
                        {selectedChemical.comentarioAdicional}
                      </dd>
                    </div>
                  )}
                </dl>
              </div>

              {/* Bitácora */}
              <div className="p-5 space-y-3">
                <h4 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                  <History className="h-4 w-4 text-slate-500" />
                  <span>Bitácora de Evaluación ({selectedChemical.bitacora.length})</span>
                </h4>
                <ul className="space-y-3">
                  {selectedChemical.bitacora.map((entry) => (
                    <li
                      key={entry.id}
                      className="text-xs border-b border-slate-100 pb-2.5 last:border-b-0 last:pb-0"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-semibold text-slate-900">{entry.accion}</span>
                        <span className="text-slate-500 font-mono tabular-nums">
                          {formatDateTimeEs(entry.fecha)}
                        </span>
                      </div>
                      <p className="text-slate-600 mt-0.5">Por {entry.usuario}</p>
                      {entry.comentario && (
                        <p className="mt-1.5 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-slate-700 flex items-start gap-1.5">
                          <MessageSquare className="h-3.5 w-3.5 text-slate-400 shrink-0 mt-0.5" />
                          <span>{entry.comentario}</span>
                        </p>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}
        </div>
      </div>

      {modalOpen && (
        <ChemicalFormModal
          existing={editingChemical}
          onClose={() => {
            setModalOpen(false);
            setEditingChemical(undefined);
          }}
          onSaved={(saved) => {
            setModalOpen(false);
            setEditingChemical(undefined);
            setSelectedId(saved.id);
          }}
          onSave={createOrUpdateChemical}
        />
      )}
    </div>
  );
}

interface ChemicalFormModalProps {
  existing?: ChemicalRequest;
  onClose: () => void;
  onSaved: (saved: ChemicalRequest) => void;
  onSave: (input: ChemicalDraftInput, submitForReview: boolean) => ChemicalRequest;
}

function ChemicalFormModal({ existing, onClose, onSaved, onSave }: ChemicalFormModalProps) {
  const { session, activeContractorProfile } = useApp();

  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [motivoSolicitud, setMotivoSolicitud] = useState(existing?.motivoSolicitud || '');
  const [tiempoUso, setTiempoUso] = useState(existing?.tiempoUso || '');
  const [nombreComercial, setNombreComercial] = useState(existing?.nombreComercial || '');
  const [nombreQuimico, setNombreQuimico] = useState(existing?.nombreQuimico || '');
  const [tipoContenedor, setTipoContenedor] = useState(existing?.tipoContenedor || '');
  const [nombreProveedor, setNombreProveedor] = useState(existing?.nombreProveedor || '');
  const [maneraUso, setManeraUso] = useState(existing?.maneraUso || '');
  const [consumoEstimado, setConsumoEstimado] = useState(existing?.consumoEstimado || '');
  const [comentariosGenerales, setComentariosGenerales] = useState(
    existing?.comentariosGenerales || ''
  );

  const [hojaSeguridadEspanol, setHojaSeguridadEspanol] = useState<'Sí' | 'No'>(
    existing?.hojaSeguridadEspanol || 'Sí'
  );
  const [hojaSeguridadArchivo, setHojaSeguridadArchivo] = useState<AttachmentFile | undefined>(
    existing?.hojaSeguridadArchivo
  );
  const [estadoFisico, setEstadoFisico] = useState(existing?.estadoFisico || 'Líquido');
  const [eppRequerido, setEppRequerido] = useState<string[]>(existing?.eppRequerido || []);
  const [eppAdicional, setEppAdicional] = useState(existing?.eppAdicional || '');
  const [pictogramas, setPictogramas] = useState<string[]>(existing?.pictogramas || []);

  const [descripcionRiesgos, setDescripcionRiesgos] = useState(existing?.descripcionRiesgos || '');
  const [impactosAmbientales, setImpactosAmbientales] = useState(
    existing?.impactosAmbientales || ''
  );
  const [residuoGeneradoTipo, setResiduoGeneradoTipo] = useState(
    existing?.residuoGeneradoTipo || 'Residuo Peligroso'
  );
  const [cualResiduoGenerado, setCualResiduoGenerado] = useState(
    existing?.cualResiduoGenerado || ''
  );
  const [aspectosSaludSeguridad, setAspectosSaludSeguridad] = useState(
    existing?.aspectosSaludSeguridad || ''
  );
  const [accionesMinimizarEhs, setAccionesMinimizarEhs] = useState(
    existing?.accionesMinimizarEhs || ''
  );

  const [danosSalud, setDanosSalud] = useState(existing?.danosSalud || '');
  const [viasExposicion, setViasExposicion] = useState<string[]>(existing?.viasExposicion || []);
  const [efectosExposicion, setEfectosExposicion] = useState<string[]>(
    existing?.efectosExposicion || []
  );
  const [implicaDanoSalud, setImplicaDanoSalud] = useState<'Sí' | 'No'>(
    existing?.implicaDanoSalud || 'Sí'
  );
  const [cualDanoMencionado, setCualDanoMencionado] = useState(existing?.cualDanoMencionado || '');
  const [puedeMitigar, setPuedeMitigar] = useState<'Sí' | 'No'>(existing?.puedeMitigar || 'Sí');
  const [accionesMitigacion, setAccionesMitigacion] = useState(existing?.accionesMitigacion || '');
  const [razonNoMitigable, setRazonNoMitigable] = useState(existing?.razonNoMitigable || '');
  const [comentarioAdicional, setComentarioAdicional] = useState(
    existing?.comentarioAdicional || ''
  );

  const toggleItem = (list: string[], setList: (next: string[]) => void, item: string) => {
    if (list.includes(item)) setList(list.filter((i) => i !== item));
    else setList([...list, item]);
  };

  const handleSubmit = (submitForReview: boolean) => {
    setErrorMsg(null);
    if (!nombreComercial.trim() || !nombreQuimico.trim()) {
      setErrorMsg('Indica al menos el nombre comercial y el nombre químico del material.');
      return;
    }

    if (submitForReview) {
      if (
        !motivoSolicitud.trim() ||
        !tiempoUso.trim() ||
        !tipoContenedor.trim() ||
        !nombreProveedor.trim() ||
        !maneraUso.trim() ||
        !consumoEstimado.trim()
      ) {
        setErrorMsg('Completa todos los campos generales de identificación, contenedor, proveedor y uso.');
        return;
      }
      if (hojaSeguridadEspanol !== 'Sí' || !hojaSeguridadArchivo) {
        setErrorMsg(
          'Debes confirmar que la Hoja de Seguridad (HDS, no hoja técnica) está en español y adjuntar el archivo.'
        );
        return;
      }
      if (eppRequerido.length === 0) {
        setErrorMsg('Selecciona todo el EPP requerido para el uso de este químico.');
        return;
      }
      if (pictogramas.length === 0) {
        setErrorMsg('Selecciona los pictogramas que aplican para el químico.');
        return;
      }
      if (
        !descripcionRiesgos.trim() ||
        !impactosAmbientales.trim() ||
        !cualResiduoGenerado.trim() ||
        !aspectosSaludSeguridad.trim() ||
        !accionesMinimizarEhs.trim()
      ) {
        setErrorMsg('Completa los campos de riesgos, impactos ambientales, residuos y controles EHS.');
        return;
      }
      if (
        !danosSalud.trim() ||
        viasExposicion.length === 0 ||
        efectosExposicion.length === 0
      ) {
        setErrorMsg('Completa los daños a la salud, vías de exposición y efectos de exposición.');
        return;
      }
      if (implicaDanoSalud === 'Sí' && !cualDanoMencionado.trim()) {
        setErrorMsg('Especifica cuál es el daño a la salud mencionado.');
        return;
      }
      if (puedeMitigar === 'Sí' && !accionesMitigacion.trim()) {
        setErrorMsg('Describe las acciones para mitigar o disminuir el riesgo.');
        return;
      }
      if (puedeMitigar === 'No' && !razonNoMitigable.trim()) {
        setErrorMsg('Explica por qué no se puede mitigar o disminuir el riesgo.');
        return;
      }
    }

    const saved = onSave(
      {
        id: existing?.id,
        contratistaId: existing?.contratistaId ?? session.contratistaId,
        solicitanteNombre: existing?.solicitanteNombre || session.nombreUsuario,
        empresaSolicitante:
          existing?.empresaSolicitante ||
          activeContractorProfile?.razonSocial ||
          'Danfoss PMC / Interno',
        motivoSolicitud: motivoSolicitud.trim(),
        tiempoUso: tiempoUso.trim(),
        nombreComercial: nombreComercial.trim(),
        nombreQuimico: nombreQuimico.trim(),
        tipoContenedor: tipoContenedor.trim(),
        nombreProveedor: nombreProveedor.trim(),
        maneraUso: maneraUso.trim(),
        consumoEstimado: consumoEstimado.trim(),
        comentariosGenerales: comentariosGenerales.trim(),
        hojaSeguridadEspanol,
        hojaSeguridadArchivo,
        estadoFisico,
        eppRequerido,
        eppAdicional: eppAdicional.trim() || undefined,
        pictogramas,
        descripcionRiesgos: descripcionRiesgos.trim(),
        impactosAmbientales: impactosAmbientales.trim(),
        residuoGeneradoTipo,
        cualResiduoGenerado: cualResiduoGenerado.trim(),
        aspectosSaludSeguridad: aspectosSaludSeguridad.trim(),
        accionesMinimizarEhs: accionesMinimizarEhs.trim(),
        danosSalud: danosSalud.trim(),
        viasExposicion,
        efectosExposicion,
        implicaDanoSalud,
        cualDanoMencionado: cualDanoMencionado.trim(),
        puedeMitigar,
        accionesMitigacion: accionesMitigacion.trim(),
        razonNoMitigable: razonNoMitigable.trim(),
        comentarioAdicional: comentarioAdicional.trim(),
      },
      submitForReview
    );

    onSaved(saved);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-0 sm:p-4">
      <div className="flex flex-col w-full h-full sm:h-auto sm:max-h-[92vh] max-w-4xl sm:rounded-2xl border border-slate-200 bg-white shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 border-b border-slate-200 px-5 py-4 bg-white">
          <div className="min-w-0">
            <h3 className="text-lg font-semibold text-slate-900 truncate">
              {existing ? `Editar Alta de Químico ${existing.folio}` : 'Solicitud de Alta de Químico'}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Requiere carga de Hoja de Seguridad en español y aprobación de Seguridad y Servicio Médico.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center justify-center rounded-lg p-2 text-slate-500 hover:bg-slate-100 min-h-[44px] min-w-[44px]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-6">
          {errorMsg && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 flex items-start gap-2.5">
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Bloque 1: Identificación y Uso */}
          <section className="rounded-xl border border-slate-200 p-4 sm:p-5 space-y-4">
            <h4 className="text-sm font-semibold text-slate-900 border-b border-slate-100 pb-2.5">
              1. Identificación del Químico, Proveedor y Uso
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Motivo de solicitud de alta de químico *
                </label>
                <input
                  type="text"
                  value={motivoSolicitud}
                  onChange={(e) => setMotivoSolicitud(e.target.value)}
                  placeholder="Ej. Mantenimiento preventivo en subestación / limpieza de equipos"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Tiempo de uso *
                </label>
                <input
                  type="text"
                  value={tiempoUso}
                  onChange={(e) => setTiempoUso(e.target.value)}
                  placeholder="Ej. 15 días / Uso periódico 6 meses"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Indique el nombre comercial del químico *
                </label>
                <input
                  type="text"
                  value={nombreComercial}
                  onChange={(e) => setNombreComercial(e.target.value)}
                  placeholder="Ej. ElectroClean Pro-2000"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Indique el nombre químico del material *
                </label>
                <input
                  type="text"
                  value={nombreQuimico}
                  onChange={(e) => setNombreQuimico(e.target.value)}
                  placeholder="Ej. Hidrocarburos alifáticos / Hidróxido de sodio"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Indique el tipo de contenedor del químico *
                </label>
                <input
                  type="text"
                  value={tipoContenedor}
                  onChange={(e) => setTipoContenedor(e.target.value)}
                  placeholder="Ej. Bidón HDPE 20L / Aerosol 500 ml / Tambor 200L"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Nombre del proveedor del químico *
                </label>
                <input
                  type="text"
                  value={nombreProveedor}
                  onChange={(e) => setNombreProveedor(e.target.value)}
                  placeholder="Razón social del fabricante o distribuidor"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Indique cuál es el consumo estimado de este material *
                </label>
                <input
                  type="text"
                  value={consumoEstimado}
                  onChange={(e) => setConsumoEstimado(e.target.value)}
                  placeholder="Ej. 10 litros totales / 4 litros mensuales"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Explique la manera en que se utilizará el material *
                </label>
                <textarea
                  rows={2}
                  value={maneraUso}
                  onChange={(e) => setManeraUso(e.target.value)}
                  placeholder="Describe dilución, forma de aplicación, herramienta de aplicación y zona..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Agregue en este apartado cualquier comentario que pudiera existir
                </label>
                <textarea
                  rows={2}
                  value={comentariosGenerales}
                  onChange={(e) => setComentariosGenerales(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>
          </section>

          {/* Bloque 2: Hoja de Seguridad, Estado Físico, EPP y Pictogramas */}
          <section className="rounded-xl border border-slate-200 p-4 sm:p-5 space-y-4">
            <h4 className="text-sm font-semibold text-slate-900 border-b border-slate-100 pb-2.5">
              2. Hoja de Seguridad (HDS), Estado Físico, EPP y Pictogramas
            </h4>

            <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4 space-y-3">
              <label className="block text-xs font-semibold text-slate-800">
                Recuerde que su hoja debe de estar en español y no puede ser una hoja técnica, ¿Ha enviado la hoja de seguridad y está en español? *
              </label>
              <div className="flex gap-3">
                {(['Sí', 'No'] as const).map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => setHojaSeguridadEspanol(opt)}
                    className={`rounded-lg border px-4 py-2 text-xs font-semibold min-h-[38px] ${
                      hojaSeguridadEspanol === opt
                        ? 'border-slate-900 bg-slate-900 text-white'
                        : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {opt}
                  </button>
                ))}
              </div>
              {hojaSeguridadEspanol === 'No' && (
                <p className="text-xs text-red-700 font-medium">
                  Nota: Para enviar a aprobación de Seguridad y Servicio Médico es obligatorio cargar la Hoja de Seguridad (HDS) en idioma español.
                </p>
              )}
              <FileUploader
                files={hojaSeguridadArchivo ? [hojaSeguridadArchivo] : []}
                onChange={(files) => setHojaSeguridadArchivo(files[0])}
                uploadedBy={session.nombreUsuario}
                multiple={false}
                label="Cargar Hoja de Seguridad (HDS en español — PDF o imagen) *"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                ¿Cuál es el estado físico del químico? *
              </label>
              <select
                value={estadoFisico}
                onChange={(e) => setEstadoFisico(e.target.value)}
                className="w-full sm:w-72 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                {ESTADOS_FISICOS.map((ef) => (
                  <option key={ef} value={ef}>
                    {ef}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-medium text-slate-700">
                Indique todo el EPP que se requiere para el uso de este químico *
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {EPP_QUIMICO_LIST.map((epp) => {
                  const checked = eppRequerido.includes(epp);
                  return (
                    <button
                      key={epp}
                      type="button"
                      onClick={() => toggleItem(eppRequerido, setEppRequerido, epp)}
                      className={`flex items-center gap-2.5 rounded-lg border px-3 py-2 text-left text-xs font-medium min-h-[40px] ${
                        checked
                          ? 'border-slate-900 bg-slate-900 text-white'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <span
                        className={`flex h-4 w-4 items-center justify-center rounded border shrink-0 ${
                          checked ? 'border-white bg-white text-slate-900' : 'border-slate-300'
                        }`}
                      >
                        {checked && <Check className="h-3 w-3" />}
                      </span>
                      <span>{epp}</span>
                    </button>
                  );
                })}
              </div>
              <input
                type="text"
                value={eppAdicional}
                onChange={(e) => setEppAdicional(e.target.value)}
                placeholder="Otro EPP específico (opcional)"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm mt-1"
              />
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-medium text-slate-700">
                Indique los pictogramas que apliquen para el químico *
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {PICTOGRAMAS_SGA.map((pic) => {
                  const checked = pictogramas.includes(pic);
                  return (
                    <button
                      key={pic}
                      type="button"
                      onClick={() => toggleItem(pictogramas, setPictogramas, pic)}
                      className={`flex items-center gap-2.5 rounded-lg border px-3 py-2 text-left text-xs font-medium min-h-[40px] ${
                        checked
                          ? 'border-slate-900 bg-slate-900 text-white'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <span
                        className={`flex h-4 w-4 items-center justify-center rounded border shrink-0 ${
                          checked ? 'border-white bg-white text-slate-900' : 'border-slate-300'
                        }`}
                      >
                        {checked && <Check className="h-3 w-3" />}
                      </span>
                      <span>{pic}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </section>

          {/* Bloque 3: Riesgos, Impactos Ambientales, Residuos y Acciones EHS */}
          <section className="rounded-xl border border-slate-200 p-4 sm:p-5 space-y-4">
            <h4 className="text-sm font-semibold text-slate-900 border-b border-slate-100 pb-2.5">
              3. Riesgos, Impacto Ambiental, Residuos y Controles EHS
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Realice la descripción de los riesgos *
                </label>
                <textarea
                  rows={2}
                  value={descripcionRiesgos}
                  onChange={(e) => setDescripcionRiesgos(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Describe los impactos ambientales *
                </label>
                <textarea
                  rows={2}
                  value={impactosAmbientales}
                  onChange={(e) => setImpactosAmbientales(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  El residuo generado es *
                </label>
                <select
                  value={residuoGeneradoTipo}
                  onChange={(e) => setResiduoGeneradoTipo(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  {RESIDUO_TIPOS.map((rt) => (
                    <option key={rt} value={rt}>
                      {rt}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  ¿Cuál es el residuo generado? *
                </label>
                <input
                  type="text"
                  value={cualResiduoGenerado}
                  onChange={(e) => setCualResiduoGenerado(e.target.value)}
                  placeholder="Ej. Envases vacíos impregnados, estopas, agua contaminada"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Describa los aspectos de salud y seguridad *
                </label>
                <textarea
                  rows={2}
                  value={aspectosSaludSeguridad}
                  onChange={(e) => setAspectosSaludSeguridad(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  ¿Cuáles son las acciones requeridas para minimizar los aspectos e impactos EHS? *
                </label>
                <textarea
                  rows={2}
                  value={accionesMinimizarEhs}
                  onChange={(e) => setAccionesMinimizarEhs(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>
          </section>

          {/* Bloque 4: Evaluación de Salud, Exposición y Mitigación */}
          <section className="rounded-xl border border-slate-200 p-4 sm:p-5 space-y-4">
            <h4 className="text-sm font-semibold text-slate-900 border-b border-slate-100 pb-2.5">
              4. Daños a la Salud, Vías de Exposición y Mitigación
            </h4>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Describa los daños a la salud que genera el químico *
              </label>
              <textarea
                rows={2}
                value={danosSalud}
                onChange={(e) => setDanosSalud(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="block text-xs font-medium text-slate-700">
                  Selecciona las vías de exposición que aplique *
                </label>
                <div className="space-y-1.5">
                  {VIAS_EXPOSICION.map((via) => {
                    const checked = viasExposicion.includes(via);
                    return (
                      <button
                        key={via}
                        type="button"
                        onClick={() => toggleItem(viasExposicion, setViasExposicion, via)}
                        className={`w-full flex items-center gap-2.5 rounded-lg border px-3 py-2 text-left text-xs font-medium ${
                          checked
                            ? 'border-slate-900 bg-slate-900 text-white'
                            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <span
                          className={`flex h-4 w-4 items-center justify-center rounded border shrink-0 ${
                            checked ? 'border-white bg-white text-slate-900' : 'border-slate-300'
                          }`}
                        >
                          {checked && <Check className="h-3 w-3" />}
                        </span>
                        <span>{via}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-medium text-slate-700">
                  Seleccione los efectos de exposición que apliquen *
                </label>
                <div className="space-y-1.5">
                  {EFECTOS_EXPOSICION.map((ef) => {
                    const checked = efectosExposicion.includes(ef);
                    return (
                      <button
                        key={ef}
                        type="button"
                        onClick={() => toggleItem(efectosExposicion, setEfectosExposicion, ef)}
                        className={`w-full flex items-center gap-2.5 rounded-lg border px-3 py-2 text-left text-xs font-medium ${
                          checked
                            ? 'border-slate-900 bg-slate-900 text-white'
                            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <span
                          className={`flex h-4 w-4 items-center justify-center rounded border shrink-0 ${
                            checked ? 'border-white bg-white text-slate-900' : 'border-slate-300'
                          }`}
                        >
                          {checked && <Check className="h-3 w-3" />}
                        </span>
                        <span>{ef}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  ¿Implica un daño a la salud? *
                </label>
                <div className="flex gap-3">
                  {(['Sí', 'No'] as const).map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => setImplicaDanoSalud(opt)}
                      className={`rounded-lg border px-4 py-2 text-xs font-semibold min-h-[38px] ${
                        implicaDanoSalud === opt
                          ? 'border-slate-900 bg-slate-900 text-white'
                          : 'border-slate-300 bg-white text-slate-700'
                      }`}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  ¿Cuál es el daño mencionado? {implicaDanoSalud === 'Sí' ? '*' : '(opcional)'}
                </label>
                <input
                  type="text"
                  value={cualDanoMencionado}
                  onChange={(e) => setCualDanoMencionado(e.target.value)}
                  placeholder="Describe el daño a la salud..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  ¿Existe forma de disminuir/mitigar o eliminar el riesgo? *
                </label>
                <div className="flex gap-3">
                  {(['Sí', 'No'] as const).map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => setPuedeMitigar(opt)}
                      className={`rounded-lg border px-4 py-2 text-xs font-semibold min-h-[38px] ${
                        puedeMitigar === opt
                          ? 'border-slate-900 bg-slate-900 text-white'
                          : 'border-slate-300 bg-white text-slate-700'
                      }`}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              </div>

              {puedeMitigar === 'Sí' ? (
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    ¿Qué acciones realizaría para mitigar o disminuir el riesgo? *
                  </label>
                  <textarea
                    rows={2}
                    value={accionesMitigacion}
                    onChange={(e) => setAccionesMitigacion(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              ) : (
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    ¿Por qué no se puede mitigar o disminuir el riesgo? *
                  </label>
                  <textarea
                    rows={2}
                    value={razonNoMitigable}
                    onChange={(e) => setRazonNoMitigable(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Escriba aquí cualquier comentario adicional
              </label>
              <textarea
                rows={2}
                value={comentarioAdicional}
                onChange={(e) => setComentarioAdicional(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </section>
        </div>

        {/* Footer */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-3 border-t border-slate-200 px-5 py-4 bg-slate-50">
          <button
            type="button"
            onClick={() => handleSubmit(false)}
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-medium text-slate-800 hover:bg-slate-100 min-h-[44px]"
          >
            <span>Guardar borrador</span>
          </button>
          <button
            type="button"
            onClick={() => handleSubmit(true)}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-medium text-white hover:bg-slate-800 min-h-[44px]"
          >
            <Send className="h-4 w-4" />
            <span>Enviar a Seguridad y Servicio Médico</span>
          </button>
        </div>
      </div>
    </div>
  );
}
