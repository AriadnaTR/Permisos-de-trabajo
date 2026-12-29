import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Plus,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  AttachmentFile,
  ContractorStatus,
  PermitWorker,
  SpecializedPermitForms,
  WorkPermit,
} from '../types';
import {
  SPECIAL_FORM_LABELS,
  calculateDurationText,
  formatDateTimeEs,
  fromLocalDateTimeInput,
  generateId,
  getContractorExpirationStatus,
  getRequiredSpecialForms,
  requiresMedicalValidation,
  toLocalDateTimeInput,
} from '../utils/fileUtils';
import { FileUploader } from './FileUploader';
import {
  SpecialPermitFormsEditor,
  SpecialPermitFormsReadOnly,
  validateSpecialForms,
} from './SpecialPermitFormsSection';

interface PermitWizardModalProps {
  existingPermit?: WorkPermit;
  onClose: () => void;
  onSubmitted: (permit: WorkPermit) => void;
}

const DOC_CHECKLIST = [
  'Análisis de Trabajo Seguro (AST)',
  'Permiso de Trabajo en Altura',
  'Permiso de Espacio Confinado',
  'Protocolo de Bloqueo y Etiquetado (LOTO)',
  'Permiso de Corte y Soldadura (Trabajo en Caliente)',
  'Certificado de Calibración de Equipos',
];

export function PermitWizardModal({
  existingPermit,
  onClose,
  onSubmitted,
}: PermitWizardModalProps) {
  const { contractors, config, session, activeContractorProfile, createOrUpdatePermit } = useApp();

  const authorizedContractors = useMemo(
    () =>
      contractors.filter(
        (c) =>
          c.estado === ContractorStatus.AUTORIZADO &&
          !getContractorExpirationStatus(c).hasAnyExpiredDoc
      ),
    [contractors]
  );

  const defaultContractorId =
    existingPermit?.contratistaId ||
    (activeContractorProfile?.estado === ContractorStatus.AUTORIZADO &&
    !getContractorExpirationStatus(activeContractorProfile).hasAnyExpiredDoc
      ? activeContractorProfile.id
      : authorizedContractors[0]?.id || '');

  const nowPlus1h = new Date(Date.now() + 3600000).toISOString();
  const nowPlus5h = new Date(Date.now() + 5 * 3600000).toISOString();

  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Paso 1
  const [contratistaId, setContratistaId] = useState(defaultContractorId);
  const [area, setArea] = useState(existingPermit?.area || config.areasDisponibles[0] || '');
  const [customArea, setCustomArea] = useState('');
  const [lugarEspecifico, setLugarEspecifico] = useState(existingPermit?.lugarEspecifico || '');
  const [fechaInicioLocal, setFechaInicioLocal] = useState(
    toLocalDateTimeInput(existingPermit?.fechaInicio || nowPlus1h)
  );
  const [fechaFinLocal, setFechaFinLocal] = useState(
    toLocalDateTimeInput(existingPermit?.fechaFinEstimada || nowPlus5h)
  );
  const [supervisorQuery, setSupervisorQuery] = useState(
    existingPermit?.supervisorNombre || config.supervisoresRegistrados[0] || ''
  );
  const [descripcionGeneral, setDescripcionGeneral] = useState(
    existingPermit?.descripcionGeneral || ''
  );

  // Paso 2
  const [descripcionDetallada, setDescripcionDetallada] = useState(
    existingPermit?.descripcionDetallada || ''
  );
  const [procedimientoPasos, setProcedimientoPasos] = useState<string[]>(
    existingPermit?.procedimientoPasos?.length ? existingPermit.procedimientoPasos : ['']
  );
  const [equiposHerramientas, setEquiposHerramientas] = useState(
    existingPermit?.equiposHerramientas || ''
  );
  const [riesgosAplican, setRiesgosAplican] = useState<string[]>(
    existingPermit?.riesgosAplican || []
  );
  const [controlesSeguridad, setControlesSeguridad] = useState(
    existingPermit?.controlesSeguridad || ''
  );
  const [eppRequerido, setEppRequerido] = useState<string[]>(
    existingPermit?.eppRequerido || []
  );
  const [eppAdicional, setEppAdicional] = useState(existingPermit?.eppAdicional || '');
  const [personalParticipante, setPersonalParticipante] = useState<PermitWorker[]>(
    existingPermit?.personalParticipante?.length
      ? existingPermit.personalParticipante
      : [{ id: generateId('wrk'), nombre: '', puesto: '', autorizado: true }]
  );
  const [documentosAdicionales, setDocumentosAdicionales] = useState<string[]>(
    existingPermit?.documentosAdicionales || []
  );
  const [archivosAdjuntos, setArchivosAdjuntos] = useState<AttachmentFile[]>(
    existingPermit?.archivosAdjuntos || []
  );
  const [formulariosEspeciales, setFormulariosEspeciales] = useState<SpecializedPermitForms>(
    existingPermit?.formulariosEspeciales || {}
  );

  const requiredSpecialForms = useMemo(
    () => getRequiredSpecialForms(riesgosAplican),
    [riesgosAplican]
  );
  const hasSpecialForms = requiredSpecialForms.length > 0;
  const confirmStepNumber: 3 | 4 = hasSpecialForms ? 4 : 3;

  const fechaInicioIso = fromLocalDateTimeInput(fechaInicioLocal);
  const fechaFinIso = fromLocalDateTimeInput(fechaFinLocal);
  const duracionTexto = calculateDurationText(fechaInicioIso, fechaFinIso);
  const resolvedArea = area === '__OTHER__' ? customArea.trim() : area;

  const filteredSupervisors = useMemo(() => {
    const q = supervisorQuery.trim().toLowerCase();
    if (!q) return config.supervisoresRegistrados;
    return config.supervisoresRegistrados.filter((s) => s.toLowerCase().includes(q));
  }, [config.supervisoresRegistrados, supervisorQuery]);

  const toggleItem = (list: string[], setList: (val: string[]) => void, item: string) => {
    if (list.includes(item)) {
      setList(list.filter((i) => i !== item));
    } else {
      setList([...list, item]);
    }
  };

  const validateStep1 = (): boolean => {
    setErrorMsg(null);
    if (!contratistaId) {
      setErrorMsg('No hay un contratista autorizado seleccionado.');
      return false;
    }
    if (!resolvedArea) {
      setErrorMsg('Selecciona o especifica el área donde se realizará el trabajo.');
      return false;
    }
    if (!lugarEspecifico.trim()) {
      setErrorMsg('Indica el lugar o equipo específico.');
      return false;
    }
    if (duracionTexto === 'Duración inválida') {
      setErrorMsg('La fecha y hora de fin estimada debe ser posterior al inicio.');
      return false;
    }
    if (!supervisorQuery.trim()) {
      setErrorMsg('Asigna un Supervisor de la Actividad.');
      return false;
    }
    if (!descripcionGeneral.trim()) {
      setErrorMsg('Escribe una descripción general de la actividad.');
      return false;
    }
    return true;
  };

  const validateStep2 = (): boolean => {
    setErrorMsg(null);
    if (!descripcionDetallada.trim()) {
      setErrorMsg('Describe detalladamente qué se va a hacer exactamente.');
      return false;
    }
    const cleanSteps = procedimientoPasos.map((s) => s.trim()).filter(Boolean);
    if (cleanSteps.length === 0) {
      setErrorMsg('Registra al menos un paso del procedimiento de ejecución.');
      return false;
    }
    if (!equiposHerramientas.trim()) {
      setErrorMsg('Indica los equipos y herramientas a utilizar.');
      return false;
    }
    if (riesgosAplican.length === 0) {
      setErrorMsg('Selecciona al menos un riesgo aplicable en el checklist.');
      return false;
    }
    if (!controlesSeguridad.trim()) {
      setErrorMsg('Especifica los controles y medidas de seguridad.');
      return false;
    }
    if (eppRequerido.length === 0) {
      setErrorMsg('Selecciona el Equipo de Protección Personal (EPP) requerido.');
      return false;
    }
    const validWorkers = personalParticipante.filter((w) => w.nombre.trim());
    if (validWorkers.length === 0) {
      setErrorMsg('Agrega al menos una persona participante autorizada.');
      return false;
    }
    if (validWorkers.some((w) => !w.autorizado)) {
      setErrorMsg('Todo el personal participante debe contar con verificación de autorización vigente.');
      return false;
    }
    return true;
  };

  const validateStep3Special = (): boolean => {
    setErrorMsg(null);
    const specialErr = validateSpecialForms(requiredSpecialForms, formulariosEspeciales);
    if (specialErr) {
      setErrorMsg(specialErr);
      return false;
    }
    return true;
  };

  const handleNext = () => {
    if (step === 1 && validateStep1()) setStep(2);
    else if (step === 2 && validateStep2()) {
      setStep(hasSpecialForms ? 3 : 3);
    } else if (step === 3 && hasSpecialForms && validateStep3Special()) {
      setStep(4);
    }
  };

  const getFilteredSpecialForms = (): SpecializedPermitForms | undefined => {
    if (!hasSpecialForms) return undefined;
    const filtered: SpecializedPermitForms = {};
    if (requiredSpecialForms.includes('alturas') && formulariosEspeciales.alturas) {
      filtered.alturas = formulariosEspeciales.alturas;
    }
    if (requiredSpecialForms.includes('confinados') && formulariosEspeciales.confinados) {
      filtered.confinados = formulariosEspeciales.confinados;
    }
    if (requiredSpecialForms.includes('energia_viva') && formulariosEspeciales.energia_viva) {
      filtered.energia_viva = formulariosEspeciales.energia_viva;
    }
    if (requiredSpecialForms.includes('energia_parcial') && formulariosEspeciales.energia_parcial) {
      filtered.energia_parcial = formulariosEspeciales.energia_parcial;
    }
    return filtered;
  };

  const handleSubmit = (submitForReview: boolean) => {
    if (
      submitForReview &&
      (!validateStep1() || !validateStep2() || (hasSpecialForms && !validateStep3Special()))
    ) {
      return;
    }

    const cleanSteps = procedimientoPasos.map((s) => s.trim()).filter(Boolean);
    const cleanWorkers = personalParticipante.filter((w) => w.nombre.trim());

    const saved = createOrUpdatePermit(
      {
        id: existingPermit?.id,
        contratistaId,
        area: resolvedArea || 'Sin área definida',
        lugarEspecifico: lugarEspecifico.trim(),
        fechaInicio: fechaInicioIso,
        fechaFinEstimada: fechaFinIso,
        duracionTexto,
        supervisorNombre: supervisorQuery.trim(),
        descripcionGeneral: descripcionGeneral.trim(),
        descripcionDetallada: descripcionDetallada.trim(),
        procedimientoPasos: cleanSteps.length > 0 ? cleanSteps : ['Por definir'],
        equiposHerramientas: equiposHerramientas.trim(),
        riesgosAplican,
        controlesSeguridad: controlesSeguridad.trim(),
        eppRequerido,
        eppAdicional: eppAdicional.trim(),
        personalParticipante: cleanWorkers,
        documentosAdicionales,
        archivosAdjuntos,
        formulariosEspeciales: getFilteredSpecialForms(),
      },
      submitForReview
    );

    onSubmitted(saved);
  };

  const selectedContractorObj = contractors.find((c) => c.id === contratistaId);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-0 sm:p-4">
      <div className="flex flex-col w-full h-full sm:h-auto sm:max-h-[92vh] max-w-4xl sm:rounded-2xl border border-slate-200 bg-white shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 border-b border-slate-200 px-5 py-4 bg-white">
          <div className="min-w-0">
            <h2 className="text-lg font-semibold text-slate-900 truncate">
              {existingPermit
                ? `Editar Permiso ${existingPermit.folio}`
                : 'Nueva Solicitud de Permiso de Trabajo a Riesgo'}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Completa los 3 pasos para enviar a aprobación de Supervisor, Facilities y Seguridad.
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

        {/* Stepper */}
        <div
          className={`grid border-b border-slate-200 bg-slate-50 ${
            hasSpecialForms ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-3'
          }`}
        >
          {(hasSpecialForms
            ? [
                { num: 1, title: 'Paso 1: Datos generales' },
                { num: 2, title: 'Paso 2: Actividad general' },
                { num: 3, title: 'Paso 3: Formulario adicional' },
                { num: 4, title: 'Paso 4: Confirmación' },
              ]
            : [
                { num: 1, title: 'Paso 1: Datos generales' },
                { num: 2, title: 'Paso 2: Actividad general' },
                { num: 3, title: 'Paso 3: Confirmación' },
              ]
          ).map((s) => {
            const active = step === s.num;
            const completed = step > s.num;
            return (
              <button
                key={s.num}
                type="button"
                onClick={() => {
                  if (s.num < step) setStep(s.num as 1 | 2 | 3 | 4);
                }}
                className={`flex items-center justify-center gap-2 px-3 py-3 text-xs font-medium border-b-2 transition-colors min-h-[44px] ${
                  active
                    ? 'border-slate-900 text-slate-900 bg-white'
                    : completed
                      ? 'border-emerald-600 text-emerald-700'
                      : 'border-transparent text-slate-500'
                }`}
              >
                {completed ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                ) : (
                  <span
                    className={`inline-flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-semibold ${
                      active ? 'bg-slate-900 text-white' : 'bg-slate-200 text-slate-700'
                    }`}
                  >
                    {s.num}
                  </span>
                )}
                <span className="truncate">{s.title}</span>
              </button>
            );
          })}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {errorMsg && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 flex items-start gap-2.5">
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {step === 1 && (
            <div className="space-y-5">
              {authorizedContractors.length > 1 && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Contratista Autorizado *
                  </label>
                  <select
                    value={contratistaId}
                    onChange={(e) => setContratistaId(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm"
                  >
                    {authorizedContractors.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.razonSocial} — {c.nombreCompleto}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Área / Zona de la planta *
                  </label>
                  <select
                    value={area}
                    onChange={(e) => setArea(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm"
                  >
                    {config.areasDisponibles.map((a) => (
                      <option key={a} value={a}>
                        {a}
                      </option>
                    ))}
                    <option value="__OTHER__">Otra área (especificar manualmente)</option>
                  </select>
                </div>

                {area === '__OTHER__' ? (
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">
                      Especificar área *
                    </label>
                    <input
                      type="text"
                      value={customArea}
                      onChange={(e) => setCustomArea(e.target.value)}
                      placeholder="Nombre del área"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm"
                    />
                  </div>
                ) : (
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">
                      Lugar / Equipo específico *
                    </label>
                    <input
                      type="text"
                      value={lugarEspecifico}
                      onChange={(e) => setLugarEspecifico(e.target.value)}
                      placeholder="Ej. Chiller #2, tablero CCM, nivel 3"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm"
                    />
                  </div>
                )}

                {area === '__OTHER__' && (
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">
                      Lugar / Equipo específico *
                    </label>
                    <input
                      type="text"
                      value={lugarEspecifico}
                      onChange={(e) => setLugarEspecifico(e.target.value)}
                      placeholder="Ej. Chiller #2, tablero CCM, nivel 3"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm"
                    />
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Fecha y hora de inicio *
                  </label>
                  <input
                    type="datetime-local"
                    value={fechaInicioLocal}
                    onChange={(e) => setFechaInicioLocal(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Fecha y hora de fin estimada *
                  </label>
                  <input
                    type="datetime-local"
                    value={fechaFinLocal}
                    onChange={(e) => setFechaFinLocal(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm font-mono"
                  />
                </div>
                <div className="rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5">
                  <span className="block text-[11px] font-medium text-slate-500">
                    Duración total estimada
                  </span>
                  <span
                    className={`text-base font-semibold font-mono tabular-nums ${
                      duracionTexto === 'Duración inválida' ? 'text-red-700' : 'text-slate-900'
                    }`}
                  >
                    {duracionTexto}
                  </span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Supervisor de la Actividad (busca en directorio o escribe manualmente) *
                </label>
                <input
                  type="text"
                  list="supervisors-datalist"
                  value={supervisorQuery}
                  onChange={(e) => setSupervisorQuery(e.target.value)}
                  placeholder="Buscar supervisor o ingresar nombre completo..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm"
                />
                <datalist id="supervisors-datalist">
                  {filteredSupervisors.map((sup) => (
                    <option key={sup} value={sup} />
                  ))}
                </datalist>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {config.supervisoresRegistrados.map((sup) => (
                    <button
                      key={sup}
                      type="button"
                      onClick={() => setSupervisorQuery(sup)}
                      className={`rounded-md border px-2.5 py-1 text-xs transition-colors ${
                        supervisorQuery === sup
                          ? 'border-slate-900 bg-slate-900 text-white'
                          : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      {sup}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Descripción general de la actividad *
                </label>
                <textarea
                  rows={3}
                  value={descripcionGeneral}
                  onChange={(e) => setDescripcionGeneral(e.target.value)}
                  placeholder="Resumen ejecutivo del trabajo a realizar..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm"
                />
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-6">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  ¿Qué se va a hacer exactamente? (Descripción detallada) *
                </label>
                <textarea
                  rows={3}
                  value={descripcionDetallada}
                  onChange={(e) => setDescripcionDetallada(e.target.value)}
                  placeholder="Detalla maniobras, intervenciones en equipos, cortes o soldaduras..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm"
                />
              </div>

              {/* Procedimiento paso a paso */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-medium text-slate-700">
                    Procedimiento paso a paso de ejecución *
                  </label>
                  <button
                    type="button"
                    onClick={() => setProcedimientoPasos([...procedimientoPasos, ''])}
                    className="inline-flex items-center gap-1 rounded-md border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-800 hover:bg-slate-50"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Agregar paso</span>
                  </button>
                </div>
                <div className="space-y-2">
                  {procedimientoPasos.map((paso, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <span className="text-xs font-mono font-semibold text-slate-500 w-7 shrink-0">
                        {String(idx + 1).padStart(2, '0')}.
                      </span>
                      <input
                        type="text"
                        value={paso}
                        onChange={(e) => {
                          const copy = [...procedimientoPasos];
                          copy[idx] = e.target.value;
                          setProcedimientoPasos(copy);
                        }}
                        placeholder={`Describe el paso ${idx + 1}...`}
                        className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm"
                      />
                      {procedimientoPasos.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            setProcedimientoPasos(
                              procedimientoPasos.filter((_, i) => i !== idx)
                            )
                          }
                          className="p-2 text-slate-400 hover:text-red-700"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Equipos y herramientas a utilizar *
                </label>
                <input
                  type="text"
                  value={equiposHerramientas}
                  onChange={(e) => setEquiposHerramientas(e.target.value)}
                  placeholder="Ej. Andamio certificado, multímetro, máquina de soldar, polipasto..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm"
                />
              </div>

              {/* Checklist Riesgos */}
              <div className="space-y-2">
                <label className="block text-xs font-medium text-slate-700">
                  ¿Qué riesgos aplican? *
                </label>
                <p className="text-xs text-slate-500">
                  Seleccionar <strong>Alturas</strong>, <strong>Espacio confinado</strong>,{' '}
                  <strong>Energía viva</strong> o <strong>Energía parcial / LOTO</strong> habilitará su formulario adicional obligatorio en el siguiente paso.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {config.catalogoRiesgos.map((risk) => {
                    const checked = riesgosAplican.includes(risk);
                    return (
                      <button
                        key={risk}
                        type="button"
                        onClick={() => toggleItem(riesgosAplican, setRiesgosAplican, risk)}
                        className={`flex items-center gap-2.5 rounded-lg border px-3 py-2.5 text-left text-xs font-medium transition-colors min-h-[42px] ${
                          checked
                            ? 'border-slate-900 bg-slate-900 text-white'
                            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <span
                          className={`flex h-4 w-4 items-center justify-center rounded border shrink-0 ${
                            checked
                              ? 'border-white bg-white text-slate-900'
                              : 'border-slate-300 bg-white'
                          }`}
                        >
                          {checked && <Check className="h-3 w-3" />}
                        </span>
                        <span className="truncate">{risk}</span>
                      </button>
                    );
                  })}
                </div>
                {hasSpecialForms && (
                  <div className="rounded-lg border border-sky-200 bg-sky-50 px-3.5 py-2.5 text-xs text-sky-900">
                    Formularios adicionales requeridos:{' '}
                    <strong>
                      {requiredSpecialForms.map((k) => SPECIAL_FORM_LABELS[k]).join(' · ')}
                    </strong>
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Controles y medidas de seguridad que se aplicarán *
                </label>
                <textarea
                  rows={3}
                  value={controlesSeguridad}
                  onChange={(e) => setControlesSeguridad(e.target.value)}
                  placeholder="Ej. Bloqueo LOTO, medición continua de atmósfera, vigía contra incendio, delimitación..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm"
                />
              </div>

              {/* Checklist EPP */}
              <div className="space-y-2">
                <label className="block text-xs font-medium text-slate-700">
                  Equipo de Protección Personal (EPP) requerido *
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {config.catalogoEpp.map((epp) => {
                    const checked = eppRequerido.includes(epp);
                    return (
                      <button
                        key={epp}
                        type="button"
                        onClick={() => toggleItem(eppRequerido, setEppRequerido, epp)}
                        className={`flex items-center gap-2.5 rounded-lg border px-3 py-2.5 text-left text-xs font-medium transition-colors min-h-[42px] ${
                          checked
                            ? 'border-slate-900 bg-slate-900 text-white'
                            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <span
                          className={`flex h-4 w-4 items-center justify-center rounded border shrink-0 ${
                            checked
                              ? 'border-white bg-white text-slate-900'
                              : 'border-slate-300 bg-white'
                          }`}
                        >
                          {checked && <Check className="h-3 w-3" />}
                        </span>
                        <span className="truncate">{epp}</span>
                      </button>
                    );
                  })}
                </div>
                <input
                  type="text"
                  value={eppAdicional}
                  onChange={(e) => setEppAdicional(e.target.value)}
                  placeholder="EPP específico adicional (opcional, ej. Traje arc-flash)"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm mt-2"
                />
              </div>

              {/* Personal Participante */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="block text-xs font-medium text-slate-700">
                    Personal que participará (de la cuenta de la empresa contratista) *
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      setPersonalParticipante([
                        ...personalParticipante,
                        { id: generateId('wrk'), nombre: '', puesto: '', autorizado: true },
                      ])
                    }
                    className="inline-flex items-center gap-1 rounded-md border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-800 hover:bg-slate-50"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Agregar manualmente</span>
                  </button>
                </div>
                {requiresMedicalValidation(riesgosAplican) && (
                  <p className="text-xs text-sky-900 bg-sky-50 border border-sky-200 rounded-lg px-3 py-2">
                    Por tratarse de <strong>Alturas, Espacio Confinado o Energía Viva</strong>, Servicio Médico registrará la toma de presión arterial de cada persona anotada en esta lista antes de autorizar el permiso.
                  </p>
                )}

                {selectedContractorObj &&
                  selectedContractorObj.trabajadores &&
                  selectedContractorObj.trabajadores.filter((w) => w.activo).length > 0 && (
                    <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-slate-700">
                          Trabajadores registrados en {selectedContractorObj.razonSocial}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            const activeRoster = selectedContractorObj.trabajadores.filter((w) => w.activo);
                            setPersonalParticipante(
                              activeRoster.map((rw) => ({
                                id: rw.id,
                                nombre: rw.nombreCompleto,
                                puesto: rw.puesto,
                                autorizado: true,
                              }))
                            );
                          }}
                          className="text-xs font-medium text-slate-800 underline underline-offset-2 hover:text-slate-900"
                        >
                          Seleccionar todos ({selectedContractorObj.trabajadores.filter((w) => w.activo).length})
                        </button>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {selectedContractorObj.trabajadores
                          .filter((w) => w.activo)
                          .map((rw) => {
                            const isPicked = personalParticipante.some(
                              (pw) =>
                                pw.nombre.trim().toLowerCase() ===
                                rw.nombreCompleto.trim().toLowerCase()
                            );
                            return (
                              <button
                                key={rw.id}
                                type="button"
                                onClick={() => {
                                  const cleanedCurrent = personalParticipante.filter((pw) =>
                                    pw.nombre.trim()
                                  );
                                  if (isPicked) {
                                    const remaining = cleanedCurrent.filter(
                                      (pw) =>
                                        pw.nombre.trim().toLowerCase() !==
                                        rw.nombreCompleto.trim().toLowerCase()
                                    );
                                    setPersonalParticipante(
                                      remaining.length > 0
                                        ? remaining
                                        : [
                                            {
                                              id: generateId('wrk'),
                                              nombre: '',
                                              puesto: '',
                                              autorizado: true,
                                            },
                                          ]
                                    );
                                  } else {
                                    setPersonalParticipante([
                                      ...cleanedCurrent,
                                      {
                                        id: rw.id,
                                        nombre: rw.nombreCompleto,
                                        puesto: rw.puesto,
                                        autorizado: true,
                                      },
                                    ]);
                                  }
                                }}
                                className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left text-xs transition-colors min-h-[42px] ${
                                  isPicked
                                    ? 'border-slate-900 bg-slate-900 text-white'
                                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                                }`}
                              >
                                <div className="min-w-0">
                                  <p className="font-semibold truncate">{rw.nombreCompleto}</p>
                                  <p
                                    className={`text-[11px] truncate ${
                                      isPicked ? 'text-slate-300' : 'text-slate-500'
                                    }`}
                                  >
                                    {rw.puesto} {rw.nss ? `· NSS ${rw.nss}` : ''}
                                  </p>
                                </div>
                                <span
                                  className={`flex h-4 w-4 items-center justify-center rounded border shrink-0 ${
                                    isPicked
                                      ? 'border-white bg-white text-slate-900'
                                      : 'border-slate-300 bg-white'
                                  }`}
                                >
                                  {isPicked && <Check className="h-3 w-3" />}
                                </span>
                              </button>
                            );
                          })}
                      </div>
                    </div>
                  )}

                <div className="space-y-2">
                  {personalParticipante.map((worker) => (
                    <div
                      key={worker.id}
                      className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center rounded-lg border border-slate-200 bg-slate-50/70 p-2.5"
                    >
                      <input
                        type="text"
                        value={worker.nombre}
                        onChange={(e) =>
                          setPersonalParticipante(
                            personalParticipante.map((w) =>
                              w.id === worker.id ? { ...w, nombre: e.target.value } : w
                            )
                          )
                        }
                        placeholder="Nombre completo"
                        className="sm:col-span-5 rounded-md border border-slate-300 bg-white px-2.5 py-2 text-xs"
                      />
                      <input
                        type="text"
                        value={worker.puesto}
                        onChange={(e) =>
                          setPersonalParticipante(
                            personalParticipante.map((w) =>
                              w.id === worker.id ? { ...w, puesto: e.target.value } : w
                            )
                          )
                        }
                        placeholder="Puesto / Rol"
                        className="sm:col-span-4 rounded-md border border-slate-300 bg-white px-2.5 py-2 text-xs"
                      />
                      <label className="sm:col-span-2 flex items-center gap-1.5 text-xs text-slate-700 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={worker.autorizado}
                          onChange={(e) =>
                            setPersonalParticipante(
                              personalParticipante.map((w) =>
                                w.id === worker.id ? { ...w, autorizado: e.target.checked } : w
                              )
                            )
                          }
                          className="h-4 w-4 rounded border-slate-300"
                        />
                        <span>Autorizado</span>
                      </label>
                      {personalParticipante.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            setPersonalParticipante(
                              personalParticipante.filter((w) => w.id !== worker.id)
                            )
                          }
                          className="sm:col-span-1 text-slate-400 hover:text-red-700 justify-self-end p-1"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* Documentos adicionales */}
              <div className="space-y-3">
                <label className="block text-xs font-medium text-slate-700">
                  Documentos o permisos adicionales necesarios
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {DOC_CHECKLIST.map((docLabel) => {
                    const checked = documentosAdicionales.includes(docLabel);
                    return (
                      <button
                        key={docLabel}
                        type="button"
                        onClick={() =>
                          toggleItem(documentosAdicionales, setDocumentosAdicionales, docLabel)
                        }
                        className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-left text-xs transition-colors ${
                          checked
                            ? 'border-slate-900 bg-slate-100 font-medium text-slate-900'
                            : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        <span
                          className={`flex h-4 w-4 items-center justify-center rounded border shrink-0 ${
                            checked ? 'border-slate-900 bg-slate-900 text-white' : 'border-slate-300'
                          }`}
                        >
                          {checked && <Check className="h-3 w-3" />}
                        </span>
                        <span className="truncate">{docLabel}</span>
                      </button>
                    );
                  })}
                </div>
                <FileUploader
                  files={archivosAdjuntos}
                  onChange={setArchivosAdjuntos}
                  uploadedBy={session.nombreUsuario}
                  label="Adjuntar AST, croquis, certificaciones o anexos del permiso"
                />
              </div>
            </div>
          )}

          {step === 3 && hasSpecialForms && (
            <SpecialPermitFormsEditor
              requiredKeys={requiredSpecialForms}
              value={formulariosEspeciales}
              onChange={setFormulariosEspeciales}
            />
          )}

          {step === confirmStepNumber && (
            <div className="space-y-5">
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-3">
                <h3 className="text-sm font-semibold text-slate-900">
                  Resumen de la Solicitud — Verificación Final
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div>
                    <span className="text-slate-500 block">Contratista</span>
                    <span className="font-semibold text-slate-900">
                      {selectedContractorObj?.razonSocial}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Supervisor asignado</span>
                    <span className="font-semibold text-slate-900">{supervisorQuery}</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Área y lugar específico</span>
                    <span className="font-medium text-slate-800">
                      {resolvedArea} · {lugarEspecifico}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Ventana de tiempo ({duracionTexto})</span>
                    <span className="font-mono text-slate-800 tabular-nums">
                      {formatDateTimeEs(fechaInicioIso)} → {formatDateTimeEs(fechaFinIso)}
                    </span>
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3 text-xs">
                <div>
                  <span className="font-semibold text-slate-900 block mb-1">
                    Descripción detallada
                  </span>
                  <p className="text-slate-700">{descripcionDetallada}</p>
                </div>
                <div>
                  <span className="font-semibold text-slate-900 block mb-1">
                    Procedimiento paso a paso
                  </span>
                  <ol className="list-decimal list-inside space-y-1 text-slate-700">
                    {procedimientoPasos
                      .map((s) => s.trim())
                      .filter(Boolean)
                      .map((p, i) => (
                        <li key={i}>{p}</li>
                      ))}
                  </ol>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
                  <div>
                    <span className="font-semibold text-slate-900 block mb-1">Riesgos identificados</span>
                    <p className="text-slate-700">{riesgosAplican.join(' · ')}</p>
                  </div>
                  <div>
                    <span className="font-semibold text-slate-900 block mb-1">EPP requerido</span>
                    <p className="text-slate-700">
                      {eppRequerido.join(' · ')}
                      {eppAdicional ? ` · ${eppAdicional}` : ''}
                    </p>
                  </div>
                </div>
                <div className="pt-2 border-t border-slate-100">
                  <span className="font-semibold text-slate-900 block mb-1">
                    Controles de seguridad
                  </span>
                  <p className="text-slate-700">{controlesSeguridad}</p>
                </div>
                <div className="pt-2 border-t border-slate-100">
                  <span className="font-semibold text-slate-900 block mb-1">
                    Personal participante ({personalParticipante.filter((w) => w.nombre.trim()).length})
                  </span>
                  <p className="text-slate-700">
                    {personalParticipante
                      .filter((w) => w.nombre.trim())
                      .map((w) => `${w.nombre} (${w.puesto || 'Operario'})`)
                      .join(' · ')}
                  </p>
                </div>
                {archivosAdjuntos.length > 0 && (
                  <div className="pt-2 border-t border-slate-100">
                    <span className="font-semibold text-slate-900 block mb-1">
                      Archivos adjuntos ({archivosAdjuntos.length})
                    </span>
                    <p className="text-slate-700">
                      {archivosAdjuntos.map((f) => f.nombre).join(' · ')}
                    </p>
                  </div>
                )}
              </div>

              {hasSpecialForms && (
                <div className="space-y-2">
                  <h4 className="text-xs font-semibold text-slate-900">
                    Formularios Adicionales Especializados
                  </h4>
                  <SpecialPermitFormsReadOnly forms={getFilteredSpecialForms()} />
                </div>
              )}

              {(() => {
                const needsMed = requiresMedicalValidation(riesgosAplican);
                const isCorrectionResubmit =
                  existingPermit &&
                  (existingPermit.estado === 'Requiere corrección' ||
                    existingPermit.aprobaciones.supervisor.decision === 'Corrección solicitada' ||
                    existingPermit.aprobaciones.facilities.decision === 'Corrección solicitada' ||
                    existingPermit.aprobaciones.seguridad.decision === 'Corrección solicitada' ||
                    existingPermit.aprobaciones.servicioMedico?.decision === 'Corrección solicitada');

                if (isCorrectionResubmit && existingPermit) {
                  const preserved: string[] = [];
                  const pending: string[] = [];
                  if (existingPermit.aprobaciones.supervisor.decision === 'Aprobado') preserved.push('Supervisor');
                  else pending.push('Supervisor');
                  if (existingPermit.aprobaciones.facilities.decision === 'Aprobado') preserved.push('Facilities');
                  else pending.push('Facilities');
                  if (existingPermit.aprobaciones.seguridad.decision === 'Aprobado') preserved.push('Seguridad');
                  else pending.push('Seguridad');
                  if (needsMed) {
                    if (existingPermit.aprobaciones.servicioMedico?.decision === 'Aprobado') {
                      preserved.push('Servicio Médico');
                    } else {
                      pending.push('Servicio Médico');
                    }
                  }

                  return (
                    <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900 space-y-1">
                      <p className="font-semibold">Reenvío de corrección:</p>
                      <p>
                        {preserved.length > 0
                          ? `Se conservan las aprobaciones previas de ${preserved.join(' y ')}. `
                          : ''}
                        El permiso regresará únicamente a revisión de{' '}
                        <strong>{pending.join(', ')}</strong>.
                      </p>
                    </div>
                  );
                }

                return (
                  <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-700">
                    Flujo configurado ({config.modoAprobacion === 'secuencial' ? 'Secuencial' : 'Paralelo'}):
                    el permiso requerirá aprobación de <strong>Supervisor de la Actividad</strong>,{' '}
                    <strong>Facilities</strong>, <strong>Seguridad (EHS)</strong>
                    {needsMed ? (
                      <>
                        {' '}
                        y <strong>Servicio Médico (toma de presión arterial)</strong>
                      </>
                    ) : null}{' '}
                    antes de notificarse a Vigilancia.
                  </div>
                );
              })()}
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 px-5 py-3.5 bg-white">
          <div>
            {step > 1 ? (
              <button
                type="button"
                onClick={() => setStep((step - 1) as 1 | 2 | 3 | 4)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 min-h-[44px]"
              >
                <ArrowLeft className="h-4 w-4" />
                <span>Anterior</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onClose}
                className="inline-flex items-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 min-h-[44px]"
              >
                Cancelar
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => handleSubmit(false)}
              className="inline-flex items-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50 min-h-[44px]"
            >
              Guardar borrador
            </button>

            {step < confirmStepNumber ? (
              <button
                type="button"
                onClick={handleNext}
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-5 py-2 text-sm font-medium text-white hover:bg-slate-800 min-h-[44px]"
              >
                <span>Siguiente</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => handleSubmit(true)}
                className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-5 py-2 text-sm font-medium text-white hover:bg-slate-800 min-h-[44px]"
              >
                <Send className="h-4 w-4" />
                <span>Enviar a aprobación</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
