import React, { useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Camera,
  CheckCircle2,
  Edit3,
  History,
  Lock,
  MessageSquarePlus,
  Send,
  ShieldAlert,
  Stethoscope,
  Users,
  Wrench,
  X,
  XCircle,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  AttachmentFile,
  ClosureStageKey,
  MedicalValidationData,
  PermitStatus,
  SystemRole,
  WorkPermit,
  WorkerMedicalCheck,
} from '../types';
import {
  formatDateTimeEs,
  getClosureRequirementsStatus,
  requiresMedicalValidation,
} from '../utils/fileUtils';
import { ContractorDossierPanel } from './ContractorDossierPanel';
import { FileUploader } from './FileUploader';
import { SpecialPermitFormsReadOnly } from './SpecialPermitFormsSection';
import { StatusLabel } from './StatusLabel';

interface PermitDetailDrawerProps {
  permit: WorkPermit;
  onClose: () => void;
  onEditPermit?: (permit: WorkPermit) => void;
}

export function PermitDetailDrawer({
  permit,
  onClose,
  onEditPermit,
}: PermitDetailDrawerProps) {
  const {
    contractors,
    config,
    session,
    activePermissions,
    reviewPermit,
    savePermitMedicalChecks,
    addPermitComment,
    requestActivityReview,
    submitActivityReviewPhoto,
    uploadCleanAreaPhoto,
    approvePermitClosure,
  } = useApp();

  const linkedContractor = contractors.find((c) => c.id === permit.contratistaId);
  const canViewContractorDossier = activePermissions.verDc3EnPermiso;

  const [decisionComment, setDecisionComment] = useState('');
  const [decisionAttachments, setDecisionAttachments] = useState<AttachmentFile[]>([]);
  const [decisionError, setDecisionError] = useState<string | null>(null);
  const [medicalSavedNotice, setMedicalSavedNotice] = useState<string | null>(null);

  const [reviewRequestNote, setReviewRequestNote] = useState('');
  const [reviewPhotoFiles, setReviewPhotoFiles] = useState<AttachmentFile[]>([]);
  const [reviewPhotoObs, setReviewPhotoObs] = useState('');
  const [reviewError, setReviewError] = useState<string | null>(null);
  const [reviewNotice, setReviewNotice] = useState<string | null>(null);

  const [cleanAreaFiles, setCleanAreaFiles] = useState<AttachmentFile[]>([]);
  const [cleanAreaObs, setCleanAreaObs] = useState('');
  const [cleanAreaError, setCleanAreaError] = useState<string | null>(null);
  const [cleanAreaNotice, setCleanAreaNotice] = useState<string | null>(null);

  const [closureComment, setClosureComment] = useState('');
  const [closureAttachments, setClosureAttachments] = useState<AttachmentFile[]>([]);
  const [closureError, setClosureError] = useState<string | null>(null);
  const [adminClosureStage, setAdminClosureStage] = useState<ClosureStageKey>('ejecutante');

  const [noteText, setNoteText] = useState('');
  const [noteAttachments, setNoteAttachments] = useState<AttachmentFile[]>([]);

  const buildInitialMedicalChecks = (p: WorkPermit): WorkerMedicalCheck[] => {
    const existingList = p.validacionMedica?.evaluacionesTrabajadores || [];
    return (p.personalParticipante || []).map((w) => {
      const match =
        existingList.find((m) => m.workerId === w.id) ||
        existingList.find(
          (m) => m.nombre.trim().toLowerCase() === w.nombre.trim().toLowerCase()
        );
      return {
        workerId: w.id,
        nombre: w.nombre,
        presionArterial: match?.presionArterial || '',
        frecuenciaCardiaca: match?.frecuenciaCardiaca || '',
        apto: match ? match.apto : true,
        observaciones: match?.observaciones || '',
      };
    });
  };

  const [medicalChecks, setMedicalChecks] = useState<WorkerMedicalCheck[]>(() =>
    buildInitialMedicalChecks(permit)
  );

  useEffect(() => {
    setMedicalChecks(buildInitialMedicalChecks(permit));
    setMedicalSavedNotice(null);
  }, [permit.id, permit.updatedAt, permit.personalParticipante]);

  useEffect(() => {
    setReviewError(null);
    setReviewNotice(null);
    setCleanAreaError(null);
    setCleanAreaNotice(null);
    setClosureError(null);
  }, [permit.id]);

  const isSequential = config.modoAprobacion === 'secuencial';
  const needsMed = requiresMedicalValidation(permit.riesgosAplican || []);

  const canReviewSupervisor =
    activePermissions.aprobarPermisoSupervisor &&
    permit.estado === PermitStatus.EN_REVISION &&
    permit.aprobaciones.supervisor.decision === 'Pendiente';

  const canReviewFacilities =
    activePermissions.aprobarPermisoFacilities &&
    permit.estado === PermitStatus.EN_REVISION &&
    permit.aprobaciones.facilities.decision === 'Pendiente' &&
    (!isSequential || permit.aprobaciones.supervisor.decision === 'Aprobado');

  const canReviewSeguridad =
    activePermissions.aprobarPermisoSeguridad &&
    permit.estado === PermitStatus.EN_REVISION &&
    permit.aprobaciones.seguridad.decision === 'Pendiente' &&
    (!isSequential ||
      (permit.aprobaciones.supervisor.decision === 'Aprobado' &&
        permit.aprobaciones.facilities.decision === 'Aprobado'));

  const canReviewServicioMedico =
    needsMed &&
    activePermissions.aprobarPermisoServicioMedico &&
    permit.estado === PermitStatus.EN_REVISION &&
    (permit.aprobaciones.servicioMedico?.decision ?? 'Pendiente') === 'Pendiente' &&
    (!isSequential ||
      (permit.aprobaciones.supervisor.decision === 'Aprobado' &&
        permit.aprobaciones.facilities.decision === 'Aprobado' &&
        permit.aprobaciones.seguridad.decision === 'Aprobado'));

  const activeReviewStage: 'supervisor' | 'facilities' | 'seguridad' | 'servicioMedico' | null =
    canReviewSupervisor
      ? 'supervisor'
      : canReviewFacilities
        ? 'facilities'
        : canReviewSeguridad
          ? 'seguridad'
          : canReviewServicioMedico
            ? 'servicioMedico'
            : null;

  const canContractorEdit =
    (session.rol === SystemRole.CONTRATISTA || session.rol === SystemRole.ADMIN) &&
    (permit.estado === PermitStatus.BORRADOR ||
      permit.estado === PermitStatus.REQUIERE_CORRECCION ||
      permit.estado === PermitStatus.RECHAZADO);

  const canEditMedicalChecks =
    needsMed &&
    activePermissions.aprobarPermisoServicioMedico &&
    permit.estado !== PermitStatus.CERRADO &&
    permit.estado !== PermitStatus.RECHAZADO;

  const capturedMedicalCount = medicalChecks.filter((m) => m.presionArterial.trim()).length;

  const handleSaveMedicalChecksOnly = () => {
    setDecisionError(null);
    setMedicalSavedNotice(null);
    const cleanedChecks = medicalChecks.map((m) => ({
      ...m,
      presionArterial: m.presionArterial.trim(),
      frecuenciaCardiaca: m.frecuenciaCardiaca?.trim() || undefined,
      observaciones: m.observaciones?.trim() || undefined,
    }));
    if (cleanedChecks.every((m) => !m.presionArterial)) {
      setDecisionError('Ingresa al menos una lectura de presión arterial para guardar.');
      return;
    }
    savePermitMedicalChecks(permit.id, {
      presionArterialResumen: cleanedChecks
        .filter((m) => m.presionArterial)
        .map((m) => `${m.nombre}: ${m.presionArterial} (${m.apto ? 'Apto' : 'No apto'})`)
        .join(' · '),
      evaluacionesTrabajadores: cleanedChecks,
      observacionesMedicas:
        decisionComment.trim() || permit.validacionMedica?.observacionesMedicas,
      fechaValoracion: new Date().toISOString(),
    });
    setMedicalSavedNotice('Lecturas de presión arterial guardadas en el permiso.');
  };

  const handleDecision = (
    stage: 'supervisor' | 'facilities' | 'seguridad' | 'servicioMedico',
    decision: 'Aprobado' | 'Rechazado' | 'Corrección solicitada'
  ) => {
    setDecisionError(null);
    setMedicalSavedNotice(null);
    if (decision !== 'Aprobado' && !decisionComment.trim()) {
      setDecisionError('El comentario es obligatorio para rechazar o solicitar corrección.');
      return;
    }

    let medicalPayload: MedicalValidationData | undefined;
    if (stage === 'servicioMedico') {
      const cleanedChecks = medicalChecks.map((m) => ({
        ...m,
        presionArterial: m.presionArterial.trim(),
        frecuenciaCardiaca: m.frecuenciaCardiaca?.trim() || undefined,
        observaciones: m.observaciones?.trim() || undefined,
      }));

      if (decision === 'Aprobado') {
        if (cleanedChecks.length === 0) {
          setDecisionError('No hay trabajadores registrados para validar su presión arterial.');
          return;
        }
        const missingPressure = cleanedChecks.find((m) => !m.presionArterial);
        if (missingPressure) {
          setDecisionError(
            `Captura la lectura de presión arterial (ej. 120/80) para ${missingPressure.nombre}.`
          );
          return;
        }
        const unaptWorker = cleanedChecks.find((m) => !m.apto);
        if (unaptWorker) {
          setDecisionError(
            `${unaptWorker.nombre} está marcado como "No apto". Usa "Solicitar corrección" o "Rechazar" en lugar de aprobar.`
          );
          return;
        }
      }

      const hasAnyPressure = cleanedChecks.some((m) => Boolean(m.presionArterial));
      if (hasAnyPressure || decision === 'Aprobado') {
        medicalPayload = {
          presionArterialResumen: cleanedChecks
            .filter((m) => m.presionArterial)
            .map((m) => `${m.nombre}: ${m.presionArterial} (${m.apto ? 'Apto' : 'No apto'})`)
            .join(' · '),
          evaluacionesTrabajadores: cleanedChecks,
          observacionesMedicas: decisionComment.trim() || undefined,
          fechaValoracion: new Date().toISOString(),
        };
      }
    }

    reviewPermit(permit.id, stage, decision, decisionComment, decisionAttachments, medicalPayload);
    setDecisionComment('');
    setDecisionAttachments([]);
  };

  const handleAddNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteText.trim() && noteAttachments.length === 0) return;
    addPermitComment(permit.id, noteText || 'Evidencia adjunta en bitácora', noteAttachments);
    setNoteText('');
    setNoteAttachments([]);
  };

  const approvalItems = [
    {
      key: 'supervisor' as const,
      title: '1. Supervisor de la Actividad',
      stage: permit.aprobaciones.supervisor,
      waitingSequential: false,
    },
    {
      key: 'facilities' as const,
      title: '2. Facilities / Mantenimiento',
      stage: permit.aprobaciones.facilities,
      waitingSequential: isSequential && permit.aprobaciones.supervisor.decision !== 'Aprobado',
    },
    {
      key: 'seguridad' as const,
      title: '3. Seguridad / Val. 1 Patrimonial',
      stage: permit.aprobaciones.seguridad,
      waitingSequential:
        isSequential &&
        (permit.aprobaciones.supervisor.decision !== 'Aprobado' ||
          permit.aprobaciones.facilities.decision !== 'Aprobado'),
    },
    ...(needsMed
      ? [
          {
            key: 'servicioMedico' as const,
            title: '4. Servicio Médico (Presión)',
            stage: permit.aprobaciones.servicioMedico ?? { decision: 'Pendiente' as const },
            waitingSequential:
              isSequential &&
              (permit.aprobaciones.supervisor.decision !== 'Aprobado' ||
                permit.aprobaciones.facilities.decision !== 'Aprobado' ||
                permit.aprobaciones.seguridad.decision !== 'Aprobado'),
          },
        ]
      : []),
  ];

  const isClosed = permit.estado === PermitStatus.CERRADO;
  const closureApprovals = permit.aprobacionesCierre ?? {
    supervisor: { decision: isClosed ? ('Aprobado' as const) : ('Pendiente' as const) },
    ejecutante: { decision: isClosed ? ('Aprobado' as const) : ('Pendiente' as const) },
    vigilancia: { decision: isClosed ? ('Aprobado' as const) : ('Pendiente' as const) },
  };

  const closureItems: {
    key: ClosureStageKey;
    title: string;
    subtitle: string;
    stage: typeof closureApprovals.supervisor;
  }[] = [
    {
      key: 'ejecutante',
      title: '1. Quien realiza la actividad',
      subtitle: permit.contratistaNombre,
      stage: closureApprovals.ejecutante,
    },
    {
      key: 'supervisor',
      title: '2. Supervisor de la Actividad',
      subtitle: permit.supervisorNombre,
      stage: closureApprovals.supervisor,
    },
    {
      key: 'vigilancia',
      title: '3. Vigilancia',
      subtitle: permit.vigilanciaCierrePor || 'Control de accesos',
      stage: closureApprovals.vigilancia,
    },
  ];

  const pendingClosureStages = closureItems.filter((item) => item.stage.decision !== 'Aprobado');

  const canSignClosureEjecutante =
    permit.estado === PermitStatus.EN_EJECUCION &&
    closureApprovals.ejecutante.decision === 'Pendiente' &&
    (session.rol === SystemRole.CONTRATISTA || session.rol === SystemRole.ADMIN);

  const canSignClosureSupervisor =
    permit.estado === PermitStatus.EN_EJECUCION &&
    closureApprovals.supervisor.decision === 'Pendiente' &&
    activePermissions.cerrarPermisoSupervisor;

  const canSignClosureVigilancia =
    permit.estado === PermitStatus.EN_EJECUCION &&
    closureApprovals.vigilancia.decision === 'Pendiente' &&
    activePermissions.operarVigilancia;

  const availableClosureStages: ClosureStageKey[] = [
    ...(canSignClosureEjecutante ? (['ejecutante'] as const) : []),
    ...(canSignClosureSupervisor ? (['supervisor'] as const) : []),
    ...(canSignClosureVigilancia ? (['vigilancia'] as const) : []),
  ];

  const activeClosureStage: ClosureStageKey | null =
    availableClosureStages.length === 0
      ? null
      : (session.rol === SystemRole.ADMIN || availableClosureStages.length > 1) &&
          availableClosureStages.includes(adminClosureStage)
        ? adminClosureStage
        : availableClosureStages[0];

  const isRunning = permit.estado === PermitStatus.EN_EJECUCION;
  const closureReqs = getClosureRequirementsStatus(permit);

  const canRequestActivityReview =
    isRunning && activePermissions.revisarActividadEnEjecucion;

  const canUploadActivityReviewPhoto =
    isRunning &&
    (activePermissions.revisarActividadEnEjecucion ||
      (session.rol === SystemRole.CONTRATISTA &&
        permit.revisionActividad?.estado === 'solicitada'));

  const canUploadCleanAreaPhoto =
    isRunning &&
    (session.rol === SystemRole.CONTRATISTA || session.rol === SystemRole.ADMIN);

  const handleRequestReview = () => {
    setReviewError(null);
    setReviewNotice(null);
    requestActivityReview(permit.id, reviewRequestNote);
    setReviewRequestNote('');
    setReviewNotice('Solicitud de revisión enviada al contratista. Debe subir la foto antes del cierre.');
  };

  const handleSubmitReviewPhoto = () => {
    setReviewError(null);
    setReviewNotice(null);
    if (reviewPhotoFiles.length === 0) {
      setReviewError('Debes adjuntar una fotografía de la actividad en curso.');
      return;
    }
    const photo = reviewPhotoFiles[0];
    if (!photo.tipoMime.startsWith('image/')) {
      setReviewError('La evidencia de revisión de la actividad debe ser una imagen (foto).');
      return;
    }
    submitActivityReviewPhoto(permit.id, photo, reviewPhotoObs);
    setReviewPhotoFiles([]);
    setReviewPhotoObs('');
    setReviewNotice('Foto de revisión de la actividad registrada correctamente.');
  };

  const handleUploadCleanArea = () => {
    setCleanAreaError(null);
    setCleanAreaNotice(null);
    if (cleanAreaFiles.length === 0) {
      setCleanAreaError('Debes adjuntar una fotografía del área limpia.');
      return;
    }
    const photo = cleanAreaFiles[0];
    if (!photo.tipoMime.startsWith('image/')) {
      setCleanAreaError('La evidencia de área limpia debe ser una imagen (foto).');
      return;
    }
    uploadCleanAreaPhoto(permit.id, photo, cleanAreaObs);
    setCleanAreaFiles([]);
    setCleanAreaObs('');
    setCleanAreaNotice('Foto de área limpia guardada en el permiso.');
  };

  const handleApproveClosure = () => {
    if (!activeClosureStage) return;
    setClosureError(null);
    if (!closureReqs.canClose) {
      setClosureError(closureReqs.missingReasons.join(' '));
      return;
    }
    approvePermitClosure(
      permit.id,
      activeClosureStage,
      closureComment,
      closureAttachments,
      activeClosureStage === 'vigilancia' ? new Date().toISOString() : undefined
    );
    setClosureComment('');
    setClosureAttachments([]);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-900/50 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl h-full bg-white border-l border-slate-200 shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top bar */}
        <div className="flex items-center justify-between gap-4 border-b border-slate-200 px-5 py-4 bg-white">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="font-mono text-sm font-semibold text-slate-900">
                {permit.folio}
              </span>
              <StatusLabel status={permit.estado} />
            </div>
            <p className="text-xs text-slate-500 mt-1 truncate">
              {permit.contratistaRazonSocial} · {permit.area}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {canContractorEdit && onEditPermit && (
              <button
                type="button"
                onClick={() => onEditPermit(permit)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800 min-h-[40px]"
              >
                <Edit3 className="h-3.5 w-3.5" />
                <span>Editar / Corregir</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center justify-center rounded-lg p-2 text-slate-500 hover:bg-slate-100 min-h-[40px] min-w-[40px]"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Scrollable body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-6">
          {/* Matriz de aprobaciones */}
          <section className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-slate-900">
                Flujo de Aprobación ({isSequential ? 'Secuencial' : 'Paralelo'})
              </h3>
              <span className="text-xs text-slate-500">
                {needsMed
                  ? 'Requiere las 4 firmas (incluye Servicio Médico por Alturas / Confinados / Energía Viva)'
                  : 'Requiere las 3 firmas para autorizar ingreso en Vigilancia'}
              </span>
            </div>

            <div
              className={`grid grid-cols-1 gap-3 ${
                needsMed ? 'md:grid-cols-2' : 'md:grid-cols-3'
              }`}
            >
              {approvalItems.map((item) => (
                <div
                  key={item.key}
                  className="rounded-lg border border-slate-200 bg-white p-3 space-y-1.5"
                >
                  <p className="text-xs font-semibold text-slate-800">{item.title}</p>
                  <StatusLabel status={item.stage.decision} />
                  {item.waitingSequential && item.stage.decision === 'Pendiente' && (
                    <p className="text-[11px] text-slate-500">
                      En espera de etapa previa (modo secuencial).
                    </p>
                  )}
                  {item.stage.aprobadorNombre && (
                    <p className="text-[11px] text-slate-600 pt-1">
                      {item.stage.aprobadorNombre} · {formatDateTimeEs(item.stage.fecha)}
                    </p>
                  )}
                  {item.stage.comentario && (
                    <p className="text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded p-2 mt-1">
                      {item.stage.comentario}
                    </p>
                  )}
                </div>
              ))}
            </div>

            {/* Standalone Medical Pressure Capture for Servicio Médico when waiting in sequential mode or updating readings */}
            {canEditMedicalChecks && activeReviewStage !== 'servicioMedico' && (
              <div className="rounded-lg border border-sky-200 bg-white p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-900 inline-flex items-center gap-1.5">
                    <Stethoscope className="h-4 w-4 text-sky-700" />
                    <span>
                      Toma de Presión Arterial por Persona ({capturedMedicalCount}/{medicalChecks.length})
                    </span>
                  </span>
                  <span className="text-[11px] text-slate-500">
                    Alturas / Espacios Confinados / Energía Viva
                  </span>
                </div>

                <div className="space-y-2">
                  {medicalChecks.map((chk, idx) => {
                    const workerMeta = permit.personalParticipante.find(
                      (pw) =>
                        pw.id === chk.workerId ||
                        pw.nombre.trim().toLowerCase() === chk.nombre.trim().toLowerCase()
                    );
                    return (
                      <div
                        key={chk.workerId || idx}
                        className="rounded-lg border border-slate-200 bg-slate-50/70 p-2.5 grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end"
                      >
                        <div className="sm:col-span-4">
                          <span className="text-xs font-semibold text-slate-900 block">
                            {chk.nombre}
                          </span>
                          <span className="text-[11px] text-slate-500 block">
                            {workerMeta?.puesto || 'Personal anotado'}
                          </span>
                        </div>
                        <div className="sm:col-span-3">
                          <label className="block text-[11px] font-medium text-slate-700 mb-1">
                            Presión arterial (mmHg)
                          </label>
                          <input
                            type="text"
                            value={chk.presionArterial}
                            onChange={(e) =>
                              setMedicalChecks((prev) =>
                                prev.map((row, i) =>
                                  i === idx ? { ...row, presionArterial: e.target.value } : row
                                )
                              )
                            }
                            placeholder="120/80"
                            className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-mono tabular-nums"
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <label className="block text-[11px] font-medium text-slate-700 mb-1">
                            Pulso (lpm)
                          </label>
                          <input
                            type="text"
                            value={chk.frecuenciaCardiaca || ''}
                            onChange={(e) =>
                              setMedicalChecks((prev) =>
                                prev.map((row, i) =>
                                  i === idx ? { ...row, frecuenciaCardiaca: e.target.value } : row
                                )
                              )
                            }
                            placeholder="72"
                            className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-mono tabular-nums"
                          />
                        </div>
                        <div className="sm:col-span-3">
                          <label className="block text-[11px] font-medium text-slate-700 mb-1">
                            Resultado médico
                          </label>
                          <select
                            value={chk.apto ? 'apto' : 'no_apto'}
                            onChange={(e) =>
                              setMedicalChecks((prev) =>
                                prev.map((row, i) =>
                                  i === idx ? { ...row, apto: e.target.value === 'apto' } : row
                                )
                              )
                            }
                            className={`w-full rounded-lg border px-2.5 py-1.5 text-xs font-medium ${
                              chk.apto
                                ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
                                : 'border-red-300 bg-red-50 text-red-900'
                            }`}
                          >
                            <option value="apto">Apto</option>
                            <option value="no_apto">No apto</option>
                          </select>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {decisionError && (
                  <p className="text-xs font-medium text-red-700">{decisionError}</p>
                )}
                {medicalSavedNotice && (
                  <p className="text-xs font-medium text-emerald-700">{medicalSavedNotice}</p>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] text-slate-500">
                    {isSequential && permit.aprobaciones.seguridad.decision !== 'Aprobado'
                      ? 'Puedes registrar las presiones ahora; el dictamen final se habilitará al aprobar Supervisor, Facilities y Seguridad.'
                      : 'Las lecturas quedan registradas por cada persona anotada en el permiso.'}
                  </span>
                  <button
                    type="button"
                    onClick={handleSaveMedicalChecksOnly}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800 min-h-[38px]"
                  >
                    <Activity className="h-3.5 w-3.5" />
                    <span>Guardar presiones</span>
                  </button>
                </div>
              </div>
            )}

            {/* Action Box for current approver */}
            {activeReviewStage && (
              <div className="rounded-lg border border-slate-300 bg-white p-4 space-y-3">
                <p className="text-xs font-semibold text-slate-900">
                  Dictamen pendiente (
                  {activeReviewStage === 'servicioMedico'
                    ? 'SERVICIO MÉDICO'
                    : activeReviewStage === 'seguridad'
                      ? session.rol === SystemRole.VALIDADOR_1
                        ? 'SEGURIDAD PATRIMONIAL · VAL. 1'
                        : session.rol === SystemRole.VALIDADOR_2
                          ? 'SEGURIDAD · VAL. 2'
                          : 'SEGURIDAD'
                      : activeReviewStage.toUpperCase()}
                  ) — {session.nombreUsuario}
                </p>

                {activeReviewStage === 'servicioMedico' && (
                  <div className="rounded-lg border border-sky-200 bg-sky-50/50 p-3.5 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-900 inline-flex items-center gap-1.5">
                        <Stethoscope className="h-4 w-4 text-sky-700" />
                        <span>
                          Toma de Presión Arterial por Persona ({capturedMedicalCount}/
                          {medicalChecks.length})
                        </span>
                      </span>
                      <span className="text-[11px] text-slate-600">
                        Alturas / Espacios Confinados / Energía Viva
                      </span>
                    </div>

                    <div className="space-y-2.5">
                      {medicalChecks.map((chk, idx) => {
                        const workerMeta = permit.personalParticipante.find(
                          (pw) =>
                            pw.id === chk.workerId ||
                            pw.nombre.trim().toLowerCase() === chk.nombre.trim().toLowerCase()
                        );
                        return (
                          <div
                            key={chk.workerId || idx}
                            className="rounded-lg border border-slate-200 bg-white p-3 grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end"
                          >
                            <div className="sm:col-span-4">
                              <span className="text-[11px] text-slate-500 block">
                                {workerMeta?.puesto || 'Personal anotado'}
                              </span>
                              <span className="text-xs font-semibold text-slate-900">
                                {chk.nombre}
                              </span>
                            </div>
                            <div className="sm:col-span-3">
                              <label className="block text-[11px] font-medium text-slate-700 mb-1">
                                Presión arterial (mmHg) *
                              </label>
                              <input
                                type="text"
                                value={chk.presionArterial}
                                onChange={(e) =>
                                  setMedicalChecks((prev) =>
                                    prev.map((row, i) =>
                                      i === idx ? { ...row, presionArterial: e.target.value } : row
                                    )
                                  )
                                }
                                placeholder="120/80"
                                className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-mono tabular-nums"
                              />
                            </div>
                            <div className="sm:col-span-2">
                              <label className="block text-[11px] font-medium text-slate-700 mb-1">
                                Pulso (lpm)
                              </label>
                              <input
                                type="text"
                                value={chk.frecuenciaCardiaca || ''}
                                onChange={(e) =>
                                  setMedicalChecks((prev) =>
                                    prev.map((row, i) =>
                                      i === idx
                                        ? { ...row, frecuenciaCardiaca: e.target.value }
                                        : row
                                    )
                                  )
                                }
                                placeholder="72"
                                className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-mono tabular-nums"
                              />
                            </div>
                            <div className="sm:col-span-3">
                              <label className="block text-[11px] font-medium text-slate-700 mb-1">
                                Resultado médico
                              </label>
                              <select
                                value={chk.apto ? 'apto' : 'no_apto'}
                                onChange={(e) =>
                                  setMedicalChecks((prev) =>
                                    prev.map((row, i) =>
                                      i === idx ? { ...row, apto: e.target.value === 'apto' } : row
                                    )
                                  )
                                }
                                className={`w-full rounded-lg border px-2.5 py-1.5 text-xs font-medium ${
                                  chk.apto
                                    ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
                                    : 'border-red-300 bg-red-50 text-red-900'
                                }`}
                              >
                                <option value="apto">Apto para actividad</option>
                                <option value="no_apto">No apto (restricción)</option>
                              </select>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                <textarea
                  rows={2}
                  value={decisionComment}
                  onChange={(e) => setDecisionComment(e.target.value)}
                  placeholder={
                    activeReviewStage === 'servicioMedico'
                      ? 'Observaciones clínicas o notas de aptitud médica (obligatorios si rechazas o solicitas corrección)...'
                      : 'Comentarios o condiciones de seguridad (obligatorios si rechazas o solicitas corrección)...'
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                <FileUploader
                  files={decisionAttachments}
                  onChange={setDecisionAttachments}
                  uploadedBy={session.nombreUsuario}
                  compact
                  label="Adjuntar evidencia o documento de revisión (opcional)"
                />
                {decisionError && (
                  <p className="text-xs font-medium text-red-700">{decisionError}</p>
                )}
                {medicalSavedNotice && (
                  <p className="text-xs font-medium text-emerald-700">{medicalSavedNotice}</p>
                )}
                <div className="flex flex-wrap gap-2">
                  {activeReviewStage === 'servicioMedico' && (
                    <button
                      type="button"
                      onClick={handleSaveMedicalChecksOnly}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 min-h-[40px]"
                    >
                      <Activity className="h-4 w-4" />
                      <span>Guardar presiones</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleDecision(activeReviewStage, 'Aprobado')}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-4 py-2 text-xs font-medium text-white hover:bg-emerald-800 min-h-[40px]"
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    <span>Aprobar</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDecision(activeReviewStage, 'Corrección solicitada')}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-orange-300 bg-orange-50 px-4 py-2 text-xs font-medium text-orange-800 hover:bg-orange-100 min-h-[40px]"
                  >
                    <AlertTriangle className="h-4 w-4" />
                    <span>Solicitar corrección</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDecision(activeReviewStage, 'Rechazado')}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-red-300 bg-white px-4 py-2 text-xs font-medium text-red-700 hover:bg-red-50 min-h-[40px]"
                  >
                    <XCircle className="h-4 w-4" />
                    <span>Rechazar</span>
                  </button>
                </div>
              </div>
            )}
          </section>

          {/* Constancias DC-3 del personal asignado visibles para Seguridad, Validador 1/2 y Admin al validar el permiso */}
          {canViewContractorDossier && (
            <ContractorDossierPanel
              contractor={linkedContractor}
              participatingWorkers={permit.personalParticipante}
              highlightForSecurity={
                activePermissions.aprobarPermisoSeguridad && session.rol !== SystemRole.ADMIN
              }
            />
          )}

          {/* Revisión de la actividad durante la vigencia */}
          {(permit.estado === PermitStatus.EN_EJECUCION ||
            permit.estado === PermitStatus.CERRADO) && (
            <section className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                  <Camera className="h-4 w-4 text-slate-700" />
                  <span>Revisión de la Actividad durante la Vigencia</span>
                </h3>
                <span
                  className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-semibold ${
                    closureReqs.activityReviewStatus === 'completada'
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                      : closureReqs.activityReviewStatus === 'solicitada'
                        ? 'border-amber-300 bg-amber-100 text-amber-900'
                        : 'border-slate-300 bg-white text-slate-700'
                  }`}
                >
                  {closureReqs.activityReviewStatus === 'completada'
                    ? 'Completada'
                    : closureReqs.activityReviewStatus === 'solicitada'
                      ? 'Foto solicitada'
                      : 'Pendiente de solicitar'}
                </span>
              </div>

              <p className="text-xs text-slate-600">
                Durante el tiempo que dure el permiso, el Supervisor debe solicitar una revisión de la actividad con fotografía. No se podrá cerrar el permiso hasta completar este requisito.
              </p>

              {/* Current revision details & photo preview */}
              {permit.revisionActividad && (
                <div
                  className={`rounded-lg border p-3.5 space-y-2.5 text-xs ${
                    closureReqs.activityReviewStatus === 'completada'
                      ? 'border-emerald-200 bg-white'
                      : 'border-amber-300 bg-amber-50/70'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-slate-900">
                      Solicitó: {permit.revisionActividad.solicitadoPor || permit.supervisorNombre}
                    </span>
                    <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                      {formatDateTimeEs(permit.revisionActividad.fechaSolicitud)}
                    </span>
                  </div>
                  {permit.revisionActividad.instrucciones && (
                    <p className="text-slate-800 bg-white/90 border border-slate-200 rounded-md px-2.5 py-2">
                      <strong>Instrucción del Supervisor:</strong>{' '}
                      {permit.revisionActividad.instrucciones}
                    </p>
                  )}

                  {permit.revisionActividad.foto && (
                    <div className="space-y-2 pt-1">
                      <div className="flex flex-col sm:flex-row gap-3 items-start">
                        {permit.revisionActividad.foto.tipoMime.startsWith('image/') && (
                          <img
                            src={permit.revisionActividad.foto.dataUrl}
                            alt="Foto de revisión de actividad"
                            referrerPolicy="no-referrer"
                            className="h-28 w-40 rounded-lg border border-slate-200 object-cover bg-slate-100 shrink-0"
                          />
                        )}
                        <div className="flex-1 min-w-0 space-y-1.5 w-full">
                          <p className="text-[11px] text-slate-600">
                            Enviada por <strong>{permit.revisionActividad.enviadoPor}</strong> ·{' '}
                            <span className="font-mono tabular-nums">
                              {formatDateTimeEs(permit.revisionActividad.fechaEnvio)}
                            </span>
                          </p>
                          {permit.revisionActividad.observaciones && (
                            <p className="text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded p-2">
                              {permit.revisionActividad.observaciones}
                            </p>
                          )}
                          <FileUploader
                            files={[permit.revisionActividad.foto]}
                            onChange={() => {}}
                            uploadedBy=""
                            readOnly
                          />
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Supervisor: request review or request a new photo */}
              {canRequestActivityReview && (
                <div className="rounded-lg border border-slate-200 bg-white p-3.5 space-y-2.5">
                  <label className="block text-xs font-semibold text-slate-800">
                    {closureReqs.activityReviewStatus === 'completada'
                      ? 'Solicitar una nueva foto de revisión (opcional)'
                      : closureReqs.activityReviewStatus === 'solicitada'
                        ? 'Reenviar o actualizar solicitud de revisión al contratista'
                        : 'Solicitar revisión de la actividad al contratista'}
                  </label>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      value={reviewRequestNote}
                      onChange={(e) => setReviewRequestNote(e.target.value)}
                      placeholder="Indicación opcional (ej. foto del arnés anclado y área delimitada)..."
                      className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-xs min-h-[40px]"
                    />
                    <button
                      type="button"
                      onClick={handleRequestReview}
                      className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 min-h-[40px] shrink-0"
                    >
                      <Send className="h-3.5 w-3.5" />
                      <span>
                        {closureReqs.activityReviewStatus === 'pendiente'
                          ? 'Solicitar foto de revisión'
                          : 'Solicitar nueva foto'}
                      </span>
                    </button>
                  </div>
                </div>
              )}

              {/* Upload photo (Contractor after request, or Supervisor/Admin directly) */}
              {canUploadActivityReviewPhoto && (
                <div className="rounded-lg border border-slate-300 bg-white p-3.5 space-y-2.5">
                  <p className="text-xs font-semibold text-slate-900">
                    {session.rol === SystemRole.CONTRATISTA
                      ? 'Subir fotografía de revisión solicitada por el Supervisor *'
                      : 'Cargar fotografía de revisión de la actividad (Supervisor / Admin)'}
                  </p>
                  <FileUploader
                    files={reviewPhotoFiles}
                    onChange={setReviewPhotoFiles}
                    uploadedBy={session.nombreUsuario}
                    multiple={false}
                    accept="image/*"
                    compact
                    label="Tomar o seleccionar foto de la actividad"
                  />
                  <input
                    type="text"
                    value={reviewPhotoObs}
                    onChange={(e) => setReviewPhotoObs(e.target.value)}
                    placeholder="Observaciones de la revisión en curso (opcional)..."
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                  />
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={handleSubmitReviewPhoto}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-4 py-2 text-xs font-medium text-white hover:bg-emerald-800 min-h-[38px]"
                    >
                      <Camera className="h-3.5 w-3.5" />
                      <span>Enviar foto de revisión</span>
                    </button>
                  </div>
                </div>
              )}

              {!canRequestActivityReview &&
                !canUploadActivityReviewPhoto &&
                closureReqs.activityReviewStatus === 'pendiente' && (
                  <p className="text-xs text-slate-600 bg-white border border-slate-200 rounded-lg px-3 py-2.5">
                    En espera de que el Supervisor ({permit.supervisorNombre}) solicite la revisión de la actividad con fotografía.
                  </p>
                )}

              {reviewError && <p className="text-xs font-medium text-red-700">{reviewError}</p>}
              {reviewNotice && (
                <p className="text-xs font-medium text-emerald-700">{reviewNotice}</p>
              )}
            </section>
          )}

          {/* Aprobaciones de cierre (solo cuando está En ejecución o Cerrado) */}
          {(permit.estado === PermitStatus.EN_EJECUCION ||
            permit.estado === PermitStatus.CERRADO) && (
            <section className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-slate-900">
                  Cierre del Permiso (3 aprobaciones + 2 fotos requeridas)
                </h3>
                <span className="text-xs text-slate-500">
                  {pendingClosureStages.length === 0
                    ? 'Todas las firmas de cierre completadas'
                    : !closureReqs.canClose
                      ? `Bloqueado (${closureReqs.completedCount}/2 fotos listas)`
                      : `Pendiente ${pendingClosureStages.length} firma(s) para cerrar`}
                </span>
              </div>

              {/* Mandatory photo checklist before closing */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                <div
                  className={`rounded-lg border px-3 py-2.5 flex items-center justify-between gap-2 ${
                    closureReqs.hasActivityReviewPhoto
                      ? 'border-emerald-200 bg-emerald-50/80 text-emerald-900'
                      : 'border-amber-200 bg-amber-50 text-amber-900'
                  }`}
                >
                  <span className="font-medium">1. Foto revisión de actividad</span>
                  <span className="inline-flex items-center gap-1 font-semibold shrink-0">
                    {closureReqs.hasActivityReviewPhoto ? (
                      <>
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>Lista</span>
                      </>
                    ) : (
                      <>
                        <AlertTriangle className="h-3.5 w-3.5" />
                        <span>
                          {closureReqs.activityReviewStatus === 'solicitada'
                            ? 'Solicitada'
                            : 'Pendiente'}
                        </span>
                      </>
                    )}
                  </span>
                </div>
                <div
                  className={`rounded-lg border px-3 py-2.5 flex items-center justify-between gap-2 ${
                    closureReqs.hasCleanAreaPhoto
                      ? 'border-emerald-200 bg-emerald-50/80 text-emerald-900'
                      : 'border-amber-200 bg-amber-50 text-amber-900'
                  }`}
                >
                  <span className="font-medium">2. Foto de área limpia (Contratista)</span>
                  <span className="inline-flex items-center gap-1 font-semibold shrink-0">
                    {closureReqs.hasCleanAreaPhoto ? (
                      <>
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>Lista</span>
                      </>
                    ) : (
                      <>
                        <AlertTriangle className="h-3.5 w-3.5" />
                        <span>Pendiente</span>
                      </>
                    )}
                  </span>
                </div>
              </div>

              {/* Clean area photo card */}
              <div className="rounded-lg border border-slate-200 bg-white p-3.5 space-y-2.5 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-slate-900 flex items-center gap-1.5">
                    <Camera className="h-4 w-4 text-slate-700" />
                    <span>Evidencia fotográfica de área limpia (Contratista) *</span>
                  </span>
                  {permit.evidenciaAreaLimpia && (
                    <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                      {formatDateTimeEs(permit.evidenciaAreaLimpia.fecha)}
                    </span>
                  )}
                </div>

                {permit.evidenciaAreaLimpia ? (
                  <div className="flex flex-col sm:flex-row gap-3 items-start">
                    {permit.evidenciaAreaLimpia.foto.tipoMime.startsWith('image/') && (
                      <img
                        src={permit.evidenciaAreaLimpia.foto.dataUrl}
                        alt="Foto de área limpia"
                        referrerPolicy="no-referrer"
                        className="h-24 w-36 rounded-lg border border-slate-200 object-cover bg-slate-100 shrink-0"
                      />
                    )}
                    <div className="flex-1 min-w-0 space-y-1.5 w-full">
                      <p className="text-[11px] text-slate-600">
                        Subida por <strong>{permit.evidenciaAreaLimpia.subidoPor}</strong>
                      </p>
                      {permit.evidenciaAreaLimpia.observaciones && (
                        <p className="text-slate-700 bg-slate-50 border border-slate-200 rounded p-2">
                          {permit.evidenciaAreaLimpia.observaciones}
                        </p>
                      )}
                      <FileUploader
                        files={[permit.evidenciaAreaLimpia.foto]}
                        onChange={() => {}}
                        uploadedBy=""
                        readOnly
                      />
                    </div>
                  </div>
                ) : (
                  <p className="text-slate-500">
                    Aún no se ha cargado la fotografía que compruebe que el área quedó limpia y despejada.
                  </p>
                )}

                {canUploadCleanAreaPhoto && (
                  <div className="space-y-2 pt-2 border-t border-slate-100">
                    <FileUploader
                      files={cleanAreaFiles}
                      onChange={setCleanAreaFiles}
                      uploadedBy={session.nombreUsuario}
                      multiple={false}
                      accept="image/*"
                      compact
                      label={
                        permit.evidenciaAreaLimpia
                          ? 'Reemplazar foto de área limpia'
                          : 'Tomar o seleccionar foto de área limpia'
                      }
                    />
                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        type="text"
                        value={cleanAreaObs}
                        onChange={(e) => setCleanAreaObs(e.target.value)}
                        placeholder="Comentarios de orden y limpieza del área (opcional)..."
                        className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-xs"
                      />
                      <button
                        type="button"
                        onClick={handleUploadCleanArea}
                        className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 min-h-[38px] shrink-0"
                      >
                        <Camera className="h-3.5 w-3.5" />
                        <span>Guardar foto de área limpia</span>
                      </button>
                    </div>
                    {cleanAreaError && (
                      <p className="text-xs font-medium text-red-700">{cleanAreaError}</p>
                    )}
                    {cleanAreaNotice && (
                      <p className="text-xs font-medium text-emerald-700">{cleanAreaNotice}</p>
                    )}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {closureItems.map((item) => (
                  <div
                    key={item.key}
                    className="rounded-lg border border-slate-200 bg-white p-3 space-y-1.5"
                  >
                    <p className="text-xs font-semibold text-slate-800">{item.title}</p>
                    <p className="text-[11px] text-slate-500 truncate">{item.subtitle}</p>
                    <StatusLabel status={item.stage.decision} />
                    {item.stage.aprobadorNombre && (
                      <p className="text-[11px] text-slate-600 pt-1">
                        {item.stage.aprobadorNombre} · {formatDateTimeEs(item.stage.fecha)}
                      </p>
                    )}
                    {item.stage.comentario && (
                      <p className="text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded p-2 mt-1">
                        {item.stage.comentario}
                      </p>
                    )}
                  </div>
                ))}
              </div>

              {activeClosureStage && (
                <div className="rounded-lg border border-slate-300 bg-white p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-semibold text-slate-900">
                      Aprobar cierre como:{' '}
                      {closureItems.find((i) => i.key === activeClosureStage)?.title} (
                      {session.nombreUsuario})
                    </p>
                    {session.rol === SystemRole.ADMIN && availableClosureStages.length > 1 && (
                      <div className="flex flex-wrap gap-1.5">
                        {availableClosureStages.map((st) => (
                          <button
                            key={st}
                            type="button"
                            onClick={() => setAdminClosureStage(st)}
                            className={`rounded-md px-2.5 py-1 text-[11px] font-medium border ${
                              activeClosureStage === st
                                ? 'bg-slate-900 text-white border-slate-900'
                                : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                            }`}
                          >
                            {st === 'ejecutante'
                              ? 'Ejecutante'
                              : st === 'supervisor'
                                ? 'Supervisor'
                                : 'Vigilancia'}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {!closureReqs.canClose && (
                    <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900 space-y-1">
                      <p className="font-semibold flex items-center gap-1.5">
                        <Lock className="h-3.5 w-3.5 shrink-0" />
                        <span>Cierre bloqueado hasta completar las fotografías obligatorias</span>
                      </p>
                      <ul className="list-disc list-inside space-y-0.5">
                        {closureReqs.missingReasons.map((reason, i) => (
                          <li key={i}>{reason}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  <textarea
                    rows={2}
                    value={closureComment}
                    onChange={(e) => setClosureComment(e.target.value)}
                    placeholder="Observaciones de entrega del área, retiro de LOTO o condiciones finales (opcional)..."
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                  <FileUploader
                    files={closureAttachments}
                    onChange={setClosureAttachments}
                    uploadedBy={session.nombreUsuario}
                    compact
                    label="Adjuntar evidencia adicional de cierre (opcional)"
                  />
                  {closureError && (
                    <p className="text-xs font-medium text-red-700">{closureError}</p>
                  )}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] text-slate-500">
                      {!closureReqs.canClose
                        ? 'Completa la foto de revisión de actividad y la foto de área limpia para habilitar el cierre.'
                        : pendingClosureStages.length === 1
                          ? 'Esta es la última firma requerida; al aprobar, el permiso pasará a estado Cerrado.'
                          : 'El permiso permanecerá En ejecución hasta completar las 3 aprobaciones de cierre.'}
                    </span>
                    <button
                      type="button"
                      disabled={!closureReqs.canClose}
                      onClick={handleApproveClosure}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-medium min-h-[40px] ${
                        closureReqs.canClose
                          ? 'bg-emerald-700 text-white hover:bg-emerald-800'
                          : 'bg-slate-200 text-slate-500 cursor-not-allowed'
                      }`}
                    >
                      {closureReqs.canClose ? (
                        <CheckCircle2 className="h-4 w-4" />
                      ) : (
                        <Lock className="h-4 w-4" />
                      )}
                      <span>Aprobar cierre</span>
                    </button>
                  </div>
                </div>
              )}
            </section>
          )}

          {/* Datos generales */}
          <section className="space-y-3 border-b border-slate-200 pb-5">
            <h3 className="text-sm font-semibold text-slate-900">Datos Generales</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div>
                <span className="text-slate-500 block">Área / Lugar específico</span>
                <span className="font-medium text-slate-900">
                  {permit.area} — {permit.lugarEspecifico}
                </span>
              </div>
              <div>
                <span className="text-slate-500 block">Supervisor de la Actividad</span>
                <span className="font-medium text-slate-900">{permit.supervisorNombre}</span>
              </div>
              <div>
                <span className="text-slate-500 block">Ventana programada ({permit.duracionTexto})</span>
                <span className="font-mono text-slate-900 tabular-nums">
                  {formatDateTimeEs(permit.fechaInicio)} → {formatDateTimeEs(permit.fechaFinEstimada)}
                </span>
              </div>
              <div>
                <span className="text-slate-500 block">Responsable contratista</span>
                <span className="font-medium text-slate-900">{permit.contratistaNombre}</span>
              </div>
              <div className="sm:col-span-2">
                <span className="text-slate-500 block">Descripción general</span>
                <p className="text-slate-800 mt-0.5">{permit.descripcionGeneral}</p>
              </div>
            </div>
          </section>

          {/* Cuestionario técnico */}
          <section className="space-y-4 border-b border-slate-200 pb-5 text-xs">
            <h3 className="text-sm font-semibold text-slate-900">
              Análisis Técnico y Seguridad de la Actividad
            </h3>
            <div>
              <span className="font-semibold text-slate-700 block mb-1">
                ¿Qué se va a hacer exactamente?
              </span>
              <p className="text-slate-800 leading-relaxed">{permit.descripcionDetallada}</p>
            </div>
            <div>
              <span className="font-semibold text-slate-700 block mb-1">
                Procedimiento paso a paso
              </span>
              <ol className="list-decimal list-inside space-y-1 text-slate-800">
                {permit.procedimientoPasos.map((p, idx) => (
                  <li key={idx}>{p}</li>
                ))}
              </ol>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <span className="font-semibold text-slate-700 flex items-center gap-1.5 mb-1">
                  <Wrench className="h-3.5 w-3.5 text-slate-500" />
                  <span>Equipos y herramientas</span>
                </span>
                <p className="text-slate-800">{permit.equiposHerramientas}</p>
              </div>
              <div>
                <span className="font-semibold text-slate-700 flex items-center gap-1.5 mb-1">
                  <ShieldAlert className="h-3.5 w-3.5 text-slate-500" />
                  <span>Riesgos identificados</span>
                </span>
                <p className="text-slate-800">{permit.riesgosAplican.join(' · ')}</p>
              </div>
            </div>
            <div>
              <span className="font-semibold text-slate-700 block mb-1">
                Controles y medidas de seguridad
              </span>
              <p className="text-slate-800">{permit.controlesSeguridad}</p>
            </div>
            <div>
              <span className="font-semibold text-slate-700 block mb-1">
                Equipo de Protección Personal (EPP)
              </span>
              <p className="text-slate-800">
                {permit.eppRequerido.join(' · ')}
                {permit.eppAdicional ? ` · Adicional: ${permit.eppAdicional}` : ''}
              </p>
            </div>
            <div>
              <span className="font-semibold text-slate-700 flex items-center gap-1.5 mb-1.5">
                <Users className="h-3.5 w-3.5 text-slate-500" />
                <span>Personal autorizado participante ({permit.personalParticipante.length})</span>
              </span>
              <div className="rounded-lg border border-slate-200 divide-y divide-slate-100">
                {permit.personalParticipante.map((w) => (
                  <div key={w.id} className="flex items-center justify-between px-3 py-2">
                    <span className="font-medium text-slate-800">
                      {w.nombre} <span className="text-slate-500 font-normal">· {w.puesto}</span>
                    </span>
                    <span className="text-emerald-700 font-medium">
                      {w.autorizado ? 'Autorizado' : 'Pendiente'}
                    </span>
                  </div>
                ))}
              </div>
            </div>
            <div>
              <span className="font-semibold text-slate-700 block mb-1.5">
                Documentación adicional y anexos
              </span>
              {permit.documentosAdicionales.length > 0 && (
                <p className="text-slate-600 mb-2">
                  Documentos declarados: {permit.documentosAdicionales.join(' · ')}
                </p>
              )}
              <FileUploader
                files={permit.archivosAdjuntos}
                onChange={() => {}}
                uploadedBy=""
                readOnly
              />
            </div>

            {permit.formulariosEspeciales && (
              <div className="space-y-2 pt-2">
                <span className="font-semibold text-slate-900 block">
                  Formularios Adicionales Especializados
                </span>
                <SpecialPermitFormsReadOnly forms={permit.formulariosEspeciales} />
              </div>
            )}

            {needsMed && permit.validacionMedica && (
              <div className="rounded-lg border border-sky-200 bg-sky-50/50 p-3.5 space-y-2.5 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-slate-900 inline-flex items-center gap-1.5">
                    <Activity className="h-3.5 w-3.5 text-sky-700" />
                    <span>Validación Médica — Registro de Presión Arterial</span>
                  </span>
                  <span className="font-mono text-slate-500 tabular-nums">
                    {formatDateTimeEs(permit.validacionMedica.fechaValoracion)}
                  </span>
                </div>
                <div className="rounded-md border border-slate-200 bg-white divide-y divide-slate-100">
                  {permit.validacionMedica.evaluacionesTrabajadores.map((m, idx) => (
                    <div
                      key={m.workerId || idx}
                      className="flex flex-wrap items-center justify-between gap-2 px-3 py-2"
                    >
                      <span className="font-medium text-slate-900">{m.nombre}</span>
                      <div className="flex items-center gap-3 font-mono tabular-nums">
                        <span className="text-slate-700">
                          TA: <strong>{m.presionArterial || '—'}</strong> mmHg
                          {m.frecuenciaCardiaca ? ` · FC: ${m.frecuenciaCardiaca} lpm` : ''}
                        </span>
                        <span
                          className={`font-sans font-semibold ${
                            m.apto ? 'text-emerald-700' : 'text-red-700'
                          }`}
                        >
                          {m.apto ? 'Apto' : 'No apto'}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
                {permit.validacionMedica.observacionesMedicas && (
                  <p className="text-slate-700">
                    <strong>Observaciones médicas:</strong>{' '}
                    {permit.validacionMedica.observacionesMedicas}
                  </p>
                )}
              </div>
            )}
          </section>

          {/* Datos de Vigilancia y Cierre */}
          {(permit.horaRealInicio || permit.horaRealCierre) && (
            <section className="space-y-3 border-b border-slate-200 pb-5 text-xs">
              <h3 className="text-sm font-semibold text-slate-900">
                Registro de Control por Vigilancia
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3.5">
                <div>
                  <span className="text-slate-500 block">Hora real de inicio / ingreso</span>
                  <span className="font-mono font-medium text-slate-900 tabular-nums">
                    {formatDateTimeEs(permit.horaRealInicio)}
                  </span>
                  {permit.vigilanciaInicioPor && (
                    <span className="block text-slate-600 mt-0.5">
                      Registró: {permit.vigilanciaInicioPor}
                    </span>
                  )}
                </div>
                {permit.horaRealCierre && (
                  <div>
                    <span className="text-slate-500 block">Hora real de cierre</span>
                    <span className="font-mono font-medium text-slate-900 tabular-nums">
                      {formatDateTimeEs(permit.horaRealCierre)}
                    </span>
                    {permit.vigilanciaCierrePor && (
                      <span className="block text-slate-600 mt-0.5">
                        Cerró: {permit.vigilanciaCierrePor}
                      </span>
                    )}
                  </div>
                )}
              </div>
              {permit.observacionesCierre && (
                <p className="text-slate-800">
                  <strong>Observaciones de cierre:</strong> {permit.observacionesCierre}
                </p>
              )}
              {permit.evidenciasCierre.length > 0 && (
                <div className="space-y-1.5">
                  <span className="font-semibold text-slate-700 block">Evidencia de cierre</span>
                  <FileUploader
                    files={permit.evidenciasCierre}
                    onChange={() => {}}
                    uploadedBy=""
                    readOnly
                  />
                </div>
              )}
            </section>
          )}

          {/* Historial de comentarios y bitácora */}
          <section className="space-y-3">
            <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
              <History className="h-4 w-4 text-slate-500" />
              <span>Historial de Comentarios y Bitácora</span>
            </h3>

            <form
              onSubmit={handleAddNote}
              className="rounded-lg border border-slate-200 bg-slate-50 p-3 space-y-2.5"
            >
              <textarea
                rows={2}
                value={noteText}
                onChange={(e) => setNoteText(e.target.value)}
                placeholder="Agregar comentario o nota de seguimiento en la bitácora..."
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
              />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <FileUploader
                  files={noteAttachments}
                  onChange={setNoteAttachments}
                  uploadedBy={session.nombreUsuario}
                  compact
                  label="Adjuntar foto/archivo"
                />
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800 min-h-[38px]"
                >
                  <MessageSquarePlus className="h-3.5 w-3.5" />
                  <span>Registrar nota</span>
                </button>
              </div>
            </form>

            <ul className="space-y-3">
              {permit.bitacora.map((entry) => (
                <li
                  key={entry.id}
                  className="border-b border-slate-100 pb-3 last:border-b-0 text-xs space-y-1"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-slate-900">{entry.accion}</span>
                    <span className="font-mono text-slate-500 tabular-nums">
                      {formatDateTimeEs(entry.fecha)}
                    </span>
                  </div>
                  <p className="text-slate-600">{entry.usuario}</p>
                  {entry.comentario && (
                    <p className="rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-slate-700">
                      {entry.comentario}
                    </p>
                  )}
                  {entry.adjuntos && entry.adjuntos.length > 0 && (
                    <FileUploader
                      files={entry.adjuntos}
                      onChange={() => {}}
                      uploadedBy=""
                      readOnly
                    />
                  )}
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </div>
  );
}
