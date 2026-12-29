import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  Clock,
  FileCheck2,
  History,
  Link2,
  Plus,
  Search,
  Send,
  ShieldCheck,
  Trash2,
  UserCheck,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  ContractorCourse,
  ContractorProfile,
  ContractorStatus,
  ContractorWorker,
  SystemRole,
} from '../types';
import {
  formatDateTimeEs,
  generateId,
  getContractorExpirationStatus,
  isDateExpired,
  isSuaDateExpired,
} from '../utils/fileUtils';
import { FileUploader } from './FileUploader';
import { InviteLinkManager } from './InviteLinkManager';
import { StatusLabel } from './StatusLabel';

function emptyContractorDraft(): Omit<
  ContractorProfile,
  'id' | 'estado' | 'validacion1' | 'validacion2' | 'bitacora' | 'updatedAt'
> {
  return {
    nombreCompleto: '',
    razonSocial: '',
    rfc: '',
    regimenFiscal: '601 - General de Ley Personas Morales',
    domicilioFiscal: '',
    telefono: '',
    email: '',
    contactoEmergencia: '',
    telefonoEmergencia: '',
    cursos: [],
    imss: {
      numeroRegistroPatronal: '',
      fechaPago: '',
      fechaVigenciaSua: '',
      folio: '',
    },
    trabajadores: [
      {
        id: generateId('wrk'),
        nombreCompleto: '',
        puesto: '',
        nss: '',
        curp: '',
        cursosDc3: '',
        cursos: [
          {
            id: generateId('crs'),
            nombreCurso: '',
            fechaVigencia: '',
          },
        ],
        activo: true,
      },
    ],
  };
}

export function ContractorModule({
  focusedContractorId,
  onClearFocus,
  onNavigateToPermits,
  onOpenInviteToken,
}: {
  focusedContractorId?: string | null;
  onClearFocus?: () => void;
  onNavigateToPermits?: () => void;
  onOpenInviteToken?: (token: string) => void;
}) {
  const {
    contractors,
    visibleContractors,
    invites,
    session,
    activePermissions,
    activeContractorProfile,
    saveContractor,
    validateContractor,
  } = useApp();

  const isContractorRole = session.rol === SystemRole.CONTRATISTA;
  const canValidate1 = activePermissions.validarContratista1;
  const canValidate2 = activePermissions.validarContratista2;
  const canInviteContractors = activePermissions.invitarContratistas;

  const [internalTab, setInternalTab] = useState<'list' | 'invites'>('list');
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [selectedContractorId, setSelectedContractorId] = useState<string | null>(
    focusedContractorId || null
  );
  const [isEditingOwn, setIsEditingOwn] = useState(false);
  const [isCreatingNew, setIsCreatingNew] = useState(false);

  // Form state for contractor editor
  const [formState, setFormState] = useState(() => emptyContractorDraft());
  const [formError, setFormError] = useState<string | null>(null);

  // Validator review state
  const [reviewComment, setReviewComment] = useState('');
  const [reviewError, setReviewError] = useState<string | null>(null);

  const activeSelectedId = focusedContractorId || selectedContractorId;

  const selectedContractor = useMemo(() => {
    if (isContractorRole && !activeSelectedId) return activeContractorProfile;
    return contractors.find((c) => c.id === activeSelectedId);
  }, [contractors, activeSelectedId, isContractorRole, activeContractorProfile]);

  const activeContractorExpiration = useMemo(
    () => getContractorExpirationStatus(activeContractorProfile),
    [activeContractorProfile]
  );

  const selectedContractorExpiration = useMemo(
    () => getContractorExpirationStatus(selectedContractor),
    [selectedContractor]
  );

  const formExpiration = useMemo(
    () =>
      getContractorExpirationStatus({
        cursos: formState.cursos,
        imss: formState.imss,
        trabajadores: formState.trabajadores,
      }),
    [formState.cursos, formState.imss, formState.trabajadores]
  );

  const filteredList = useMemo(() => {
    return visibleContractors.filter((c) => {
      const matchesStatus = statusFilter === 'ALL' || c.estado === statusFilter;
      const q = searchTerm.trim().toLowerCase();
      const matchesSearch =
        !q ||
        c.nombreCompleto.toLowerCase().includes(q) ||
        c.razonSocial.toLowerCase().includes(q) ||
        c.rfc.toLowerCase().includes(q);
      return matchesStatus && matchesSearch;
    });
  }, [visibleContractors, statusFilter, searchTerm]);

  const startEditingProfile = (profile?: ContractorProfile) => {
    setFormError(null);
    if (profile) {
      setIsCreatingNew(false);
      const rawWorkers =
        profile.trabajadores && profile.trabajadores.length > 0
          ? profile.trabajadores
          : [
              {
                id: generateId('wrk'),
                nombreCompleto: profile.nombreCompleto || '',
                puesto: '',
                nss: '',
                curp: '',
                cursosDc3: '',
                cursos: [],
                activo: true,
              },
            ];

      const hasAnyWorkerCourses = rawWorkers.some((w) => (w.cursos || []).length > 0);
      const migratedWorkers: ContractorWorker[] = rawWorkers.map((w, idx) => ({
        ...w,
        cursos:
          (w.cursos || []).length > 0
            ? (w.cursos || []).map((c) => ({ ...c }))
            : !hasAnyWorkerCourses && idx === 0 && profile.cursos.length > 0
              ? profile.cursos.map((c) => ({ ...c }))
              : [],
      }));

      setFormState({
        nombreCompleto: profile.nombreCompleto,
        razonSocial: profile.razonSocial,
        rfc: profile.rfc,
        regimenFiscal: profile.regimenFiscal,
        domicilioFiscal: profile.domicilioFiscal,
        telefono: profile.telefono,
        email: profile.email,
        contactoEmergencia: profile.contactoEmergencia,
        telefonoEmergencia: profile.telefonoEmergencia,
        cursos: [],
        imss: { ...profile.imss },
        trabajadores: migratedWorkers,
      });
    } else {
      setIsCreatingNew(true);
      setFormState(emptyContractorDraft());
    }
    setIsEditingOwn(true);
  };

  const handleSaveForm = (submitForValidation: boolean) => {
    setFormError(null);
    if (
      !formState.nombreCompleto.trim() ||
      !formState.razonSocial.trim() ||
      !formState.rfc.trim() ||
      !formState.email.trim()
    ) {
      setFormError('Completa los campos obligatorios: Nombre completo, Razón social, RFC y Correo.');
      return;
    }

    const cleanWorkers = formState.trabajadores
      .filter((w) => w.nombreCompleto.trim())
      .map((w) => {
        const cleanedCourses = (w.cursos || []).filter(
          (c) => c.nombreCurso.trim() || c.fechaVigencia || c.archivo
        );
        return {
          ...w,
          cursos: cleanedCourses,
          cursosDc3: cleanedCourses
            .map((c) => c.nombreCurso.trim())
            .filter(Boolean)
            .join(' · '),
        };
      });

    if (submitForValidation) {
      if (
        !formState.imss.numeroRegistroPatronal.trim() ||
        !formState.imss.fechaPago ||
        !formState.imss.fechaVigenciaSua
      ) {
        setFormError(
          'Para enviar a validación debes capturar Registro Patronal, Fecha de pago IMSS y Vigencia del SUA.'
        );
        return;
      }
      if (cleanWorkers.length === 0) {
        setFormError('Registra al menos un trabajador en la cuenta de la empresa contratista.');
        return;
      }
      for (const wrk of cleanWorkers) {
        const wCourses = wrk.cursos || [];
        const hasValidCourse = wCourses.some(
          (c) => c.nombreCurso.trim() && c.fechaVigencia
        );
        if (!hasValidCourse) {
          setFormError(
            `El trabajador "${wrk.nombreCompleto.trim()}" debe tener al menos un curso / DC-3 con nombre y fecha de vigencia.`
          );
          return;
        }
      }
      if (formExpiration.hasAnyExpiredDoc) {
        setFormError(
          `No puedes enviar a validación con documentos vencidos: ${formExpiration.reasons.join(' · ')}. Actualiza las vigencias antes de enviar.`
        );
        return;
      }
    }

    const saved = saveContractor(
      {
        ...formState,
        cursos: [],
        trabajadores: cleanWorkers,
        id: isCreatingNew ? undefined : activeContractorProfile?.id,
      },
      submitForValidation
    );

    setIsEditingOwn(false);
    setIsCreatingNew(false);
    setSelectedContractorId(saved.id);
  };

  const addWorkerRow = () => {
    const newWorker: ContractorWorker = {
      id: generateId('wrk'),
      nombreCompleto: '',
      puesto: '',
      nss: '',
      curp: '',
      cursosDc3: '',
      cursos: [
        {
          id: generateId('crs'),
          nombreCurso: '',
          fechaVigencia: '',
        },
      ],
      activo: true,
    };
    setFormState((prev) => ({
      ...prev,
      trabajadores: [...prev.trabajadores, newWorker],
    }));
  };

  const addWorkerCourseRow = (workerId: string) => {
    const newCourse: ContractorCourse = {
      id: generateId('crs'),
      nombreCurso: '',
      fechaVigencia: '',
    };
    setFormState((prev) => ({
      ...prev,
      trabajadores: prev.trabajadores.map((w) =>
        w.id === workerId
          ? { ...w, cursos: [...(w.cursos || []), newCourse] }
          : w
      ),
    }));
  };

  const handleValidationAction = (
    contractor: ContractorProfile,
    slot: 1 | 2,
    decision: 'Aprobado' | 'Rechazado'
  ) => {
    setReviewError(null);
    if (decision === 'Rechazado' && !reviewComment.trim()) {
      setReviewError('Debes ingresar un comentario explicando las correcciones requeridas para rechazar.');
      return;
    }
    validateContractor(contractor.id, slot, decision, reviewComment);
    setReviewComment('');
  };

  // Render Contractor Portal Form when editing/creating
  if (isContractorRole && isEditingOwn) {
    return (
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-4">
          <div>
            <h2 className="text-xl font-semibold text-slate-900">
              {isCreatingNew ? 'Nuevo Registro de Contratista' : 'Editar Expediente de Contratista'}
            </h2>
            <p className="text-sm text-slate-600 mt-0.5">
              Cuenta única de la empresa: mantiene actualizado tu SUA, pago del IMSS y el padrón de trabajadores con los DC-3 / cursos individuales de cada persona.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setIsEditingOwn(false);
              setIsCreatingNew(false);
            }}
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 min-h-[44px] whitespace-nowrap shrink-0"
          >
            <X className="h-4 w-4" />
            <span>Cancelar</span>
          </button>
        </div>

        {(activeContractorExpiration.hasAnyExpiredDoc || formExpiration.hasAnyExpiredDoc) && (
          <div className="rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-950 flex items-start gap-2.5">
            <AlertTriangle className="h-4 w-4 text-amber-700 shrink-0 mt-0.5" />
            <div className="space-y-1 text-xs sm:text-sm">
              <p className="font-semibold">
                SUA o DC-3 vencido — Se requiere pasar por validación nuevamente
              </p>
              <p className="text-amber-900">
                Al actualizar información vencida de SUA o constancias DC-3, el expediente pasará automáticamente a estado <strong>En validación</strong> para nueva aprobación de Validador 1 y Validador 2.
              </p>
            </div>
          </div>
        )}

        {formError && (
          <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 flex items-start gap-2.5">
            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{formError}</span>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Datos Generales y Fiscales */}
          <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
            <h3 className="text-base font-semibold text-slate-900 border-b border-slate-100 pb-3">
              01. Identidad y Datos Fiscales
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Nombre completo del representante / responsable *
                </label>
                <input
                  type="text"
                  value={formState.nombreCompleto}
                  onChange={(e) => setFormState({ ...formState, nombreCompleto: e.target.value })}
                  placeholder="Ej. Carlos Eduardo Ramírez Vega"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Razón Social *
                </label>
                <input
                  type="text"
                  value={formState.razonSocial}
                  onChange={(e) => setFormState({ ...formState, razonSocial: e.target.value })}
                  placeholder="Ej. Instalaciones Industriales S.A. de C.V."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">RFC *</label>
                <input
                  type="text"
                  value={formState.rfc}
                  onChange={(e) => setFormState({ ...formState, rfc: e.target.value.toUpperCase() })}
                  placeholder="IMI180422K91"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm font-mono uppercase text-slate-900 focus:border-slate-900 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Régimen Fiscal
                </label>
                <input
                  type="text"
                  value={formState.regimenFiscal}
                  onChange={(e) => setFormState({ ...formState, regimenFiscal: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Domicilio Fiscal
                </label>
                <input
                  type="text"
                  value={formState.domicilioFiscal}
                  onChange={(e) => setFormState({ ...formState, domicilioFiscal: e.target.value })}
                  placeholder="Calle, número, parque industrial, C.P., entidad"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                />
              </div>
            </div>
          </section>

          {/* Contacto y Emergencias */}
          <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
            <h3 className="text-base font-semibold text-slate-900 border-b border-slate-100 pb-3">
              02. Datos de Contacto y Emergencia
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Teléfono de contacto *
                </label>
                <input
                  type="tel"
                  value={formState.telefono}
                  onChange={(e) => setFormState({ ...formState, telefono: e.target.value })}
                  placeholder="+52 55 0000 0000"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Correo electrónico *
                </label>
                <input
                  type="email"
                  value={formState.email}
                  onChange={(e) => setFormState({ ...formState, email: e.target.value })}
                  placeholder="contacto@empresa.mx"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Contacto en caso de emergencia
                </label>
                <input
                  type="text"
                  value={formState.contactoEmergencia}
                  onChange={(e) =>
                    setFormState({ ...formState, contactoEmergencia: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Teléfono de emergencia
                </label>
                <input
                  type="tel"
                  value={formState.telefonoEmergencia}
                  onChange={(e) =>
                    setFormState({ ...formState, telefonoEmergencia: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                />
              </div>
            </div>

            <div className="pt-2 border-t border-slate-100 space-y-3">
              <h4 className="text-sm font-semibold text-slate-900">
                SUA y Comprobante de Pago del IMSS *
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Registro Patronal *
                  </label>
                  <input
                    type="text"
                    value={formState.imss.numeroRegistroPatronal}
                    onChange={(e) =>
                      setFormState({
                        ...formState,
                        imss: { ...formState.imss, numeroRegistroPatronal: e.target.value },
                      })
                    }
                    placeholder="Y54-88291-10-4"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Folio SUA
                  </label>
                  <input
                    type="text"
                    value={formState.imss.folio}
                    onChange={(e) =>
                      setFormState({
                        ...formState,
                        imss: { ...formState.imss, folio: e.target.value },
                      })
                    }
                    placeholder="SUA-2026-..."
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Fecha de pago IMSS *
                  </label>
                  <input
                    type="date"
                    value={formState.imss.fechaPago}
                    onChange={(e) =>
                      setFormState({
                        ...formState,
                        imss: { ...formState.imss, fechaPago: e.target.value },
                      })
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Vigencia del SUA *
                  </label>
                  <input
                    type="date"
                    value={formState.imss.fechaVigenciaSua || ''}
                    onChange={(e) =>
                      setFormState({
                        ...formState,
                        imss: { ...formState.imss, fechaVigenciaSua: e.target.value },
                      })
                    }
                    className={`w-full rounded-lg border px-3 py-2 text-sm ${
                      isSuaDateExpired(formState.imss)
                        ? 'border-red-300 bg-red-50/40 text-red-900'
                        : 'border-slate-300'
                    }`}
                  />
                  {isSuaDateExpired(formState.imss) && (
                    <span className="mt-1 block text-[11px] font-medium text-red-700">
                      SUA vencido — actualiza fecha y archivo para revalidación
                    </span>
                  )}
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <FileUploader
                  files={formState.imss.suaArchivo ? [formState.imss.suaArchivo] : []}
                  onChange={(files) =>
                    setFormState({
                      ...formState,
                      imss: { ...formState.imss, suaArchivo: files[0] },
                    })
                  }
                  uploadedBy={formState.nombreCompleto || session.nombreUsuario}
                  multiple={false}
                  compact
                  label="1. Archivo SUA *"
                />
                <FileUploader
                  files={formState.imss.archivo ? [formState.imss.archivo] : []}
                  onChange={(files) =>
                    setFormState({
                      ...formState,
                      imss: { ...formState.imss, archivo: files[0] },
                    })
                  }
                  uploadedBy={formState.nombreCompleto || session.nombreUsuario}
                  multiple={false}
                  compact
                  label="2. Comprobante de pago del IMSS *"
                />
              </div>
            </div>
          </section>

          {/* Trabajadores de la empresa contratista con DC-3 por persona */}
          <section className="lg:col-span-2 rounded-xl border border-slate-200 bg-white p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-base font-semibold text-slate-900 flex items-center gap-2">
                  <Users className="h-4 w-4 text-slate-700" />
                  <span>03. Trabajadores de la Empresa y sus DC-3 / Cursos (por persona)</span>
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Las constancias DC-3 y cursos se cargan y renuevan de forma individual por cada trabajador, no por empresa.
                </p>
              </div>
              <button
                type="button"
                onClick={addWorkerRow}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50 min-h-[36px] shrink-0"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Agregar trabajador</span>
              </button>
            </div>
            <div className="space-y-4">
              {formState.trabajadores.map((wrk, idx) => {
                const workerCourses = wrk.cursos || [];
                return (
                  <div
                    key={wrk.id}
                    className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-4"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-800">
                        Trabajador #{idx + 1}
                        {wrk.nombreCompleto.trim() ? ` — ${wrk.nombreCompleto.trim()}` : ''}
                      </span>
                      <div className="flex items-center gap-3">
                        <label className="inline-flex items-center gap-1.5 text-xs text-slate-700 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={wrk.activo}
                            onChange={(e) =>
                              setFormState({
                                ...formState,
                                trabajadores: formState.trabajadores.map((w) =>
                                  w.id === wrk.id ? { ...w, activo: e.target.checked } : w
                                ),
                              })
                            }
                            className="h-3.5 w-3.5 rounded border-slate-300"
                          />
                          <span>Activo</span>
                        </label>
                        {formState.trabajadores.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              setFormState({
                                ...formState,
                                trabajadores: formState.trabajadores.filter((w) => w.id !== wrk.id),
                              })
                            }
                            className="text-xs text-red-700 hover:underline inline-flex items-center gap-1"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            <span>Quitar persona</span>
                          </button>
                        )}
                      </div>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          Nombre completo *
                        </label>
                        <input
                          type="text"
                          value={wrk.nombreCompleto}
                          onChange={(e) =>
                            setFormState({
                              ...formState,
                              trabajadores: formState.trabajadores.map((w) =>
                                w.id === wrk.id ? { ...w, nombreCompleto: e.target.value } : w
                              ),
                            })
                          }
                          placeholder="Nombre completo del trabajador"
                          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          Puesto / Especialidad *
                        </label>
                        <input
                          type="text"
                          value={wrk.puesto}
                          onChange={(e) =>
                            setFormState({
                              ...formState,
                              trabajadores: formState.trabajadores.map((w) =>
                                w.id === wrk.id ? { ...w, puesto: e.target.value } : w
                              ),
                            })
                          }
                          placeholder="Ej. Técnico Electromecánico"
                          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          NSS (Número IMSS)
                        </label>
                        <input
                          type="text"
                          value={wrk.nss}
                          onChange={(e) =>
                            setFormState({
                              ...formState,
                              trabajadores: formState.trabajadores.map((w) =>
                                w.id === wrk.id ? { ...w, nss: e.target.value } : w
                              ),
                            })
                          }
                          placeholder="11 dígitos"
                          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-mono"
                        />
                      </div>
                    </div>

                    {/* Per-worker DC-3 / Courses */}
                    <div className="rounded-lg border border-slate-200 bg-white p-3.5 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-slate-800">
                          Constancias DC-3 y cursos de esta persona ({workerCourses.length}) *
                        </span>
                        <button
                          type="button"
                          onClick={() => addWorkerCourseRow(wrk.id)}
                          className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-800 hover:bg-slate-50 min-h-[32px]"
                        >
                          <Plus className="h-3 w-3" />
                          <span>Agregar DC-3 / curso</span>
                        </button>
                      </div>

                      {workerCourses.length === 0 ? (
                        <p className="text-xs text-red-700">
                          Sin constancias DC-3 registradas para esta persona. Agrega al menos una.
                        </p>
                      ) : (
                        <div className="space-y-3">
                          {workerCourses.map((curso, cIdx) => (
                            <div
                              key={curso.id}
                              className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 space-y-2.5"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-[11px] font-semibold text-slate-600">
                                  DC-3 / Curso #{cIdx + 1}
                                </span>
                                {workerCourses.length > 1 && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setFormState({
                                        ...formState,
                                        trabajadores: formState.trabajadores.map((w) =>
                                          w.id === wrk.id
                                            ? {
                                                ...w,
                                                cursos: (w.cursos || []).filter(
                                                  (c) => c.id !== curso.id
                                                ),
                                              }
                                            : w
                                        ),
                                      })
                                    }
                                    className="text-[11px] text-red-700 hover:underline inline-flex items-center gap-1"
                                  >
                                    <Trash2 className="h-3 w-3" />
                                    <span>Quitar</span>
                                  </button>
                                )}
                              </div>
                              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                                <div className="sm:col-span-2">
                                  <label className="block text-[11px] font-medium text-slate-700 mb-1">
                                    Nombre del curso / DC-3 *
                                  </label>
                                  <input
                                    type="text"
                                    value={curso.nombreCurso}
                                    onChange={(e) =>
                                      setFormState({
                                        ...formState,
                                        trabajadores: formState.trabajadores.map((w) =>
                                          w.id === wrk.id
                                            ? {
                                                ...w,
                                                cursos: (w.cursos || []).map((c) =>
                                                  c.id === curso.id
                                                    ? { ...c, nombreCurso: e.target.value }
                                                    : c
                                                ),
                                              }
                                            : w
                                        ),
                                      })
                                    }
                                    placeholder="Ej. DC-3 Trabajos en Altura"
                                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                                  />
                                </div>
                                <div>
                                  <label className="block text-[11px] font-medium text-slate-700 mb-1">
                                    Fecha de vigencia *
                                  </label>
                                  <input
                                    type="date"
                                    value={curso.fechaVigencia}
                                    onChange={(e) =>
                                      setFormState({
                                        ...formState,
                                        trabajadores: formState.trabajadores.map((w) =>
                                          w.id === wrk.id
                                            ? {
                                                ...w,
                                                cursos: (w.cursos || []).map((c) =>
                                                  c.id === curso.id
                                                    ? { ...c, fechaVigencia: e.target.value }
                                                    : c
                                                ),
                                              }
                                            : w
                                        ),
                                      })
                                    }
                                    className={`w-full rounded-lg border px-3 py-2 text-xs ${
                                      isDateExpired(curso.fechaVigencia)
                                        ? 'border-red-300 bg-red-50/40 text-red-900'
                                        : 'bg-white border-slate-300'
                                    }`}
                                  />
                                  {isDateExpired(curso.fechaVigencia) && (
                                    <span className="mt-1 block text-[11px] font-medium text-red-700">
                                      DC-3 vencido — requiere actualización y revalidación
                                    </span>
                                  )}
                                </div>
                              </div>
                              <FileUploader
                                files={curso.archivo ? [curso.archivo] : []}
                                onChange={(files) =>
                                  setFormState({
                                    ...formState,
                                    trabajadores: formState.trabajadores.map((w) =>
                                      w.id === wrk.id
                                        ? {
                                            ...w,
                                            cursos: (w.cursos || []).map((c) =>
                                              c.id === curso.id
                                                ? { ...c, archivo: files[0] }
                                                : c
                                            ),
                                          }
                                        : w
                                    ),
                                  })
                                }
                                uploadedBy={formState.nombreCompleto || session.nombreUsuario}
                                multiple={false}
                                compact
                                label="Adjuntar constancia DC-3 / certificado"
                              />
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>

        {/* Bottom action bar */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-3 border-t border-slate-200 pt-4">
          <button
            type="button"
            onClick={() => handleSaveForm(false)}
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-medium text-slate-800 hover:bg-slate-50 min-h-[44px]"
          >
            <span>
              {activeContractorProfile?.estado === ContractorStatus.AUTORIZADO &&
              !activeContractorExpiration.hasAnyExpiredDoc &&
              !formExpiration.hasAnyExpiredDoc
                ? 'Guardar cambios (mantener autorización)'
                : 'Guardar borrador'}
            </span>
          </button>
          <button
            type="button"
            onClick={() => handleSaveForm(true)}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-medium text-white hover:bg-slate-800 min-h-[44px]"
          >
            <Send className="h-4 w-4" />
            <span>
              {activeContractorExpiration.hasAnyExpiredDoc
                ? 'Actualizar y enviar a validación nuevamente (Validador 1 y 2)'
                : 'Enviar a validación (Validador 1 y 2)'}
            </span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header row */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">
            {isContractorRole
              ? 'Mi Expediente y Validación de Contratista'
              : 'Padrón y Validación de Contratistas'}
          </h2>
          <p className="text-sm text-slate-600 mt-0.5">
            {isContractorRole
              ? 'Requiere aprobación de Validador 1 y Validador 2 para habilitar la solicitud de permisos.'
              : 'Revisión dual obligatoria (Validador 1 y Validador 2) antes de autorizar al contratista.'}
          </p>
        </div>

        {isContractorRole ? (
          activeContractorProfile && (
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => startEditingProfile(activeContractorProfile)}
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 min-h-[44px] whitespace-nowrap shrink-0"
              >
                <span>Editar mi expediente</span>
              </button>
            </div>
          )
        ) : (
          canInviteContractors && (
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start md:self-auto">
              <button
                type="button"
                onClick={() => setInternalTab('list')}
                className={`px-3.5 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap min-h-[38px] ${
                  internalTab === 'list'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Expedientes ({contractors.length})
              </button>
              <button
                type="button"
                onClick={() => setInternalTab('invites')}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap min-h-[38px] ${
                  internalTab === 'invites'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Link2 className="h-3.5 w-3.5" />
                <span>
                  Enlaces de invitación ({invites.filter((i) => i.estado === 'Activo').length})
                </span>
              </button>
            </div>
          )
        )}
      </div>

      {!isContractorRole && internalTab === 'invites' ? (
        <InviteLinkManager
          onOpenInviteToken={(tk) => {
            if (onOpenInviteToken) onOpenInviteToken(tk);
          }}
        />
      ) : (
        <>

      {/* Contractor gate notice if Contractor role */}
      {isContractorRole && activeContractorProfile && (
        <div
          className={`rounded-xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
            activeContractorProfile.estado === ContractorStatus.AUTORIZADO &&
            !activeContractorExpiration.hasAnyExpiredDoc
              ? 'border-emerald-200 bg-emerald-50/70'
              : activeContractorProfile.estado === ContractorStatus.RECHAZADO ||
                  activeContractorExpiration.hasAnyExpiredDoc
                ? 'border-red-200 bg-red-50/70'
                : 'border-amber-200 bg-amber-50/70'
          }`}
        >
          <div className="flex items-start gap-3">
            {activeContractorProfile.estado === ContractorStatus.AUTORIZADO &&
            !activeContractorExpiration.hasAnyExpiredDoc ? (
              <ShieldCheck className="h-5 w-5 text-emerald-700 shrink-0 mt-0.5" />
            ) : activeContractorProfile.estado === ContractorStatus.RECHAZADO ||
              activeContractorExpiration.hasAnyExpiredDoc ? (
              <AlertTriangle className="h-5 w-5 text-red-700 shrink-0 mt-0.5" />
            ) : (
              <Clock className="h-5 w-5 text-amber-700 shrink-0 mt-0.5" />
            )}
            <div className="space-y-1">
              <p className="text-sm font-semibold text-slate-900">
                {activeContractorExpiration.hasAnyExpiredDoc
                  ? 'Documentación vencida (SUA / DC-3) — Requiere nueva validación'
                  : `Estado actual: ${activeContractorProfile.estado}`}
              </p>
              <p className="text-sm text-slate-700">
                {activeContractorExpiration.hasAnyExpiredDoc
                  ? `Se detectaron documentos vencidos: ${activeContractorExpiration.reasons.join(' · ')}. Actualiza tu SUA o constancias DC-3 y vuelve a pasar por validación de Validador 1 y Validador 2 para solicitar permisos.`
                  : activeContractorProfile.estado === ContractorStatus.AUTORIZADO
                    ? 'Tu empresa cuenta con las aprobaciones de Validador 1 y Validador 2. Ya puedes solicitar Permisos de Trabajo a Riesgo.'
                    : activeContractorProfile.estado === ContractorStatus.RECHAZADO
                      ? 'Uno de los validadores solicitó correcciones. Edita tu expediente, corrige los documentos y vuelve a enviarlo.'
                      : 'Solo los contratistas en estado "Contratista Autorizado" y con documentación vigente pueden solicitar permisos de trabajo. Espera a que ambos validadores aprueben tu expediente.'}
              </p>
            </div>
          </div>
          {activeContractorProfile.estado === ContractorStatus.AUTORIZADO &&
          !activeContractorExpiration.hasAnyExpiredDoc &&
          onNavigateToPermits ? (
            <button
              type="button"
              onClick={onNavigateToPermits}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-medium text-white hover:bg-slate-800 min-h-[44px] whitespace-nowrap shrink-0"
            >
              <span>Solicitar permiso</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => startEditingProfile(activeContractorProfile)}
              className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-800 hover:bg-slate-50 min-h-[44px] whitespace-nowrap shrink-0"
            >
              <span>
                {activeContractorExpiration.hasAnyExpiredDoc
                  ? 'Actualizar SUA / DC-3 y revalidar'
                  : 'Actualizar / Reenviar'}
              </span>
            </button>
          )}
        </div>
      )}

      {/* Search & Filters for internal validators/admin */}
      {!isContractorRole && (
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3.5">
          <div className="relative flex-1 max-w-md">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Buscar por razón social, responsable o RFC..."
              className="w-full rounded-lg border border-slate-200 bg-slate-50 pl-9 pr-3 py-2 text-sm text-slate-900 focus:bg-white focus:border-slate-900 focus:outline-none min-h-[40px]"
            />
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto">
            {[
              { key: 'ALL', label: 'Todos' },
              { key: ContractorStatus.EN_VALIDACION, label: 'En validación' },
              { key: ContractorStatus.AUTORIZADO, label: 'Autorizados' },
              { key: ContractorStatus.RECHAZADO, label: 'Rechazados' },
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
      )}

      {/* Split / List + Detail Layout */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left List (only shown when > 1 contractor or internal roles) */}
        {!isContractorRole && (
          <div className="xl:col-span-5 rounded-xl border border-slate-200 bg-white overflow-hidden">
            <div className="border-b border-slate-200 px-4 py-3 flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-600">
                Expedientes registrados ({filteredList.length})
              </span>
            </div>
            {filteredList.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">
                No hay contratistas que coincidan con los filtros actuales.
              </div>
            ) : (
              <ul className="divide-y divide-slate-200">
                {filteredList.map((c) => {
                  const isSelected = selectedContractor?.id === c.id;
                  const itemExp = getContractorExpirationStatus(c);
                  return (
                    <li key={c.id}>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedContractorId(c.id);
                          setReviewComment('');
                          setReviewError(null);
                          if (onClearFocus) onClearFocus();
                        }}
                        className={`w-full text-left px-4 py-3.5 transition-colors hover:bg-slate-50 ${
                          isSelected ? 'bg-slate-100/80' : 'bg-white'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-slate-900 truncate">
                              {c.razonSocial}
                            </p>
                            <p className="text-xs text-slate-600 mt-0.5 truncate">
                              {c.nombreCompleto} · <span className="font-mono">{c.rfc}</span>
                            </p>
                          </div>
                          <StatusLabel status={c.estado} />
                        </div>
                        <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                          <span>
                            V1:{' '}
                            <strong
                              className={
                                c.validacion1.decision === 'Aprobado'
                                  ? 'text-emerald-700'
                                  : c.validacion1.decision === 'Rechazado'
                                    ? 'text-red-700'
                                    : 'text-amber-700'
                              }
                            >
                              {c.validacion1.decision}
                            </strong>
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>
                            V2:{' '}
                            <strong
                              className={
                                c.validacion2.decision === 'Aprobado'
                                  ? 'text-emerald-700'
                                  : c.validacion2.decision === 'Rechazado'
                                    ? 'text-red-700'
                                    : 'text-amber-700'
                              }
                            >
                              {c.validacion2.decision}
                            </strong>
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{itemExp.totalCoursesCount} DC-3</span>
                          <span aria-hidden="true">·</span>
                          <span>{(c.trabajadores || []).length} trabajadores</span>
                          {itemExp.hasAnyExpiredDoc && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-semibold text-red-700">SUA / DC-3 vencido</span>
                            </>
                          )}
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        )}

        {/* Right Detail Panel */}
        <div className={isContractorRole ? 'xl:col-span-12' : 'xl:col-span-7'}>
          {!selectedContractor ? (
            <div className="rounded-xl border border-slate-200 bg-white p-10 text-center space-y-2">
              <Building2 className="h-8 w-8 text-slate-400 mx-auto" />
              <p className="text-sm font-medium text-slate-900">
                Selecciona un contratista para inspeccionar su expediente
              </p>
              <p className="text-xs text-slate-500">
                Podrás revisar documentos fiscales, IMSS, constancias DC-3 y emitir validación.
              </p>
            </div>
          ) : (
            <div className="rounded-xl border border-slate-200 bg-white divide-y divide-slate-200">
              {/* Top summary */}
              <div className="p-5 flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-lg font-semibold text-slate-900">
                      {selectedContractor.razonSocial}
                    </h3>
                    <StatusLabel status={selectedContractor.estado} />
                  </div>
                  <p className="text-sm text-slate-600">
                    Responsable: <span className="font-medium text-slate-800">{selectedContractor.nombreCompleto}</span> · RFC{' '}
                    <span className="font-mono text-slate-800">{selectedContractor.rfc}</span>
                  </p>
                  <p className="text-xs text-slate-500">
                    {selectedContractor.email} · {selectedContractor.telefono} · Emergencia: {selectedContractor.contactoEmergencia} ({selectedContractor.telefonoEmergencia})
                  </p>
                  {selectedContractor.contactoEmpresaNombre && (
                    <p className="text-xs text-slate-600">
                      Invitado por contacto Danfoss:{' '}
                      <span className="font-medium text-slate-800">
                        {selectedContractor.contactoEmpresaNombre}
                      </span>
                    </p>
                  )}
                </div>
                {isContractorRole && (
                  <button
                    type="button"
                    onClick={() => startEditingProfile(selectedContractor)}
                    className="inline-flex items-center justify-center rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 min-h-[40px] whitespace-nowrap shrink-0"
                  >
                    Editar información
                  </button>
                )}
              </div>

              {selectedContractorExpiration.hasAnyExpiredDoc && (
                <div className="bg-red-50/70 px-5 py-3.5 flex items-start gap-2.5 text-xs text-red-900">
                  <AlertTriangle className="h-4 w-4 text-red-700 shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <p className="font-semibold">
                      Documentación vencida — Requiere actualización y nueva validación
                    </p>
                    <p>{selectedContractorExpiration.reasons.join(' · ')}</p>
                    <p className="text-red-800">
                      Cuando se actualice el SUA o constancia DC-3 vencida, el expediente volverá automáticamente a revisión de Validador 1 y Validador 2.
                    </p>
                  </div>
                </div>
              )}

              {/* Dual Validation Gate Card */}
              <div className="p-5 space-y-4">
                <h4 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                  <UserCheck className="h-4 w-4 text-slate-500" />
                  <span>Flujo de Validación Dual (Validador 1 y Validador 2)</span>
                </h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {[
                    { slot: 1 as const, label: 'Validador 1 (Seguridad Patrimonial)', step: selectedContractor.validacion1 },
                    { slot: 2 as const, label: 'Validador 2 (Seguridad)', step: selectedContractor.validacion2 },
                  ].map(({ slot, label, step }) => (
                    <div
                      key={slot}
                      className="rounded-lg border border-slate-200 bg-slate-50/70 p-4 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-slate-700">{label}</span>
                        <StatusLabel status={step.decision} />
                      </div>
                      {step.validadorNombre ? (
                        <div className="text-xs text-slate-600 space-y-1">
                          <p>
                            Revisor: <span className="font-medium text-slate-800">{step.validadorNombre}</span>
                          </p>
                          <p className="tabular-nums text-slate-500">
                            {formatDateTimeEs(step.fecha)}
                          </p>
                          {step.comentario && (
                            <p className="mt-1.5 rounded-md border border-slate-200 bg-white p-2 text-slate-700">
                              {step.comentario}
                            </p>
                          )}
                        </div>
                      ) : (
                        <p className="text-xs text-slate-500">En espera de revisión.</p>
                      )}
                    </div>
                  ))}
                </div>

                {/* Validator action box */}
                {selectedContractor.estado === ContractorStatus.EN_VALIDACION &&
                  ((canValidate1 && selectedContractor.validacion1.decision === 'Pendiente') ||
                    (canValidate2 && selectedContractor.validacion2.decision === 'Pendiente')) && (
                    <div className="rounded-lg border border-slate-300 bg-slate-50 p-4 space-y-3">
                      <p className="text-xs font-semibold text-slate-900">
                        Emitir dictamen como {session.nombreUsuario}
                      </p>
                      <textarea
                        rows={2}
                        value={reviewComment}
                        onChange={(e) => setReviewComment(e.target.value)}
                        placeholder="Comentarios de validación (obligatorios si rechazas para corrección)..."
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                      />
                      {reviewError && (
                        <p className="text-xs font-medium text-red-700">{reviewError}</p>
                      )}
                      <div className="flex flex-wrap gap-2.5">
                        {canValidate1 && selectedContractor.validacion1.decision === 'Pendiente' && (
                          <>
                            <button
                              type="button"
                              onClick={() => handleValidationAction(selectedContractor, 1, 'Aprobado')}
                              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-4 py-2 text-xs font-medium text-white hover:bg-emerald-800 min-h-[40px]"
                            >
                              <CheckCircle2 className="h-4 w-4" />
                              <span>Aprobar Val. 1 (Patrimonial)</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleValidationAction(selectedContractor, 1, 'Rechazado')}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-red-300 bg-white px-4 py-2 text-xs font-medium text-red-700 hover:bg-red-50 min-h-[40px]"
                            >
                              <XCircle className="h-4 w-4" />
                              <span>Rechazar (Val. 1)</span>
                            </button>
                          </>
                        )}
                        {canValidate2 && selectedContractor.validacion2.decision === 'Pendiente' && (
                          <>
                            <button
                              type="button"
                              onClick={() => handleValidationAction(selectedContractor, 2, 'Aprobado')}
                              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-4 py-2 text-xs font-medium text-white hover:bg-emerald-800 min-h-[40px]"
                            >
                              <CheckCircle2 className="h-4 w-4" />
                              <span>Aprobar Val. 2 (Seguridad)</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleValidationAction(selectedContractor, 2, 'Rechazado')}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-red-300 bg-white px-4 py-2 text-xs font-medium text-red-700 hover:bg-red-50 min-h-[40px]"
                            >
                              <XCircle className="h-4 w-4" />
                              <span>Rechazar (Val. 2)</span>
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  )}
              </div>

              {/* IMSS / SUA & Fiscal details */}
              <div className="p-5 grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2.5">
                  <h4 className="text-sm font-semibold text-slate-900">Datos de la Empresa</h4>
                  <dl className="text-xs space-y-1.5 text-slate-600">
                    <div>
                      <dt className="text-slate-500">Régimen fiscal</dt>
                      <dd className="font-medium text-slate-800">{selectedContractor.regimenFiscal || '—'}</dd>
                    </div>
                    <div>
                      <dt className="text-slate-500">Domicilio fiscal</dt>
                      <dd className="font-medium text-slate-800">{selectedContractor.domicilioFiscal || '—'}</dd>
                    </div>
                  </dl>
                </div>
                <div className="space-y-3">
                  <h4 className="text-sm font-semibold text-slate-900">SUA y Pago del IMSS</h4>
                  <div className="text-xs text-slate-600 tabular-nums space-y-1">
                    <p>
                      Reg. Patronal:{' '}
                      <span className="font-mono font-medium text-slate-800">
                        {selectedContractor.imss.numeroRegistroPatronal || '—'}
                      </span>{' '}
                      · Pago: {selectedContractor.imss.fechaPago || '—'} · Folio SUA:{' '}
                      <span className="font-mono">{selectedContractor.imss.folio || '—'}</span>
                    </p>
                    <p
                      className={`font-medium ${
                        selectedContractorExpiration.isSuaExpired ? 'text-red-700' : 'text-slate-700'
                      }`}
                    >
                      Vigencia SUA: {selectedContractor.imss.fechaVigenciaSua || 'Sin fecha'}{' '}
                      {selectedContractorExpiration.isSuaExpired ? '(Vencido)' : ''}
                    </p>
                  </div>
                  <div className="space-y-2">
                    <FileUploader
                      files={selectedContractor.imss.suaArchivo ? [selectedContractor.imss.suaArchivo] : []}
                      onChange={() => {}}
                      uploadedBy=""
                      label="Archivo SUA"
                      readOnly
                    />
                    <FileUploader
                      files={selectedContractor.imss.archivo ? [selectedContractor.imss.archivo] : []}
                      onChange={() => {}}
                      uploadedBy=""
                      label="Comprobante de pago del IMSS"
                      readOnly
                    />
                  </div>
                </div>
              </div>

              {/* Company Workers Roster with individual DC-3 certificates */}
              <div className="p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                    <Users className="h-4 w-4 text-slate-500" />
                    <span>
                      Trabajadores y DC-3 / Cursos por Persona (
                      {(selectedContractor.trabajadores || []).length} personas ·{' '}
                      {selectedContractorExpiration.totalCoursesCount} DC-3)
                    </span>
                  </h4>
                  {isContractorRole && (
                    <button
                      type="button"
                      onClick={() => startEditingProfile(selectedContractor)}
                      className="text-xs font-medium text-slate-700 hover:text-slate-900 underline underline-offset-2"
                    >
                      Gestionar personal y DC-3
                    </button>
                  )}
                </div>

                {!selectedContractor.trabajadores || selectedContractor.trabajadores.length === 0 ? (
                  <p className="text-xs text-slate-500">
                    No hay trabajadores registrados aún en esta cuenta empresarial.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {selectedContractor.trabajadores.map((wrk) => {
                      const wCourses = wrk.cursos || [];
                      const hasExpired = wCourses.some((c) => isDateExpired(c.fechaVigencia));
                      return (
                        <div
                          key={wrk.id}
                          className={`rounded-lg border p-4 space-y-3 ${
                            hasExpired
                              ? 'border-red-200 bg-red-50/30'
                              : 'border-slate-200 bg-slate-50/50'
                          }`}
                        >
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div>
                              <p className="text-sm font-semibold text-slate-900">
                                {wrk.nombreCompleto}
                              </p>
                              <p className="text-xs text-slate-600 mt-0.5">
                                {wrk.puesto || 'Sin puesto'} · NSS:{' '}
                                <span className="font-mono tabular-nums">{wrk.nss || '—'}</span>
                              </p>
                            </div>
                            <span
                              className={`text-xs font-semibold ${
                                wrk.activo ? 'text-emerald-700' : 'text-slate-400'
                              }`}
                            >
                              {wrk.activo ? 'Activo' : 'Inactivo'}
                            </span>
                          </div>

                          <div className="space-y-2">
                            <p className="text-[11px] font-semibold text-slate-600 flex items-center gap-1.5">
                              <FileCheck2 className="h-3.5 w-3.5 text-slate-500" />
                              <span>DC-3 / Cursos individuales ({wCourses.length})</span>
                            </p>
                            {wCourses.length === 0 ? (
                              <p className="text-xs text-slate-500">
                                {wrk.cursosDc3
                                  ? `Referencia previa: ${wrk.cursosDc3} (sin archivo individual cargado)`
                                  : 'Sin constancias DC-3 registradas para esta persona.'}
                              </p>
                            ) : (
                              <div className="space-y-2">
                                {wCourses.map((curso) => {
                                  const isExpired = isDateExpired(curso.fechaVigencia);
                                  return (
                                    <div
                                      key={curso.id}
                                      className="rounded-md border border-slate-200 bg-white p-3 space-y-2"
                                    >
                                      <div className="flex flex-wrap items-center justify-between gap-2">
                                        <p className="text-xs font-medium text-slate-900">
                                          {curso.nombreCurso || 'Curso sin nombre'}
                                        </p>
                                        <span
                                          className={`text-xs font-medium tabular-nums ${
                                            isExpired ? 'text-red-700' : 'text-slate-600'
                                          }`}
                                        >
                                          Vigencia: {curso.fechaVigencia || 'Sin fecha'}{' '}
                                          {isExpired ? '(Vencido)' : ''}
                                        </span>
                                      </div>
                                      <FileUploader
                                        files={curso.archivo ? [curso.archivo] : []}
                                        onChange={() => {}}
                                        uploadedBy=""
                                        readOnly
                                      />
                                    </div>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Legacy company-level DC-3 display only if an older stored record still has them and workers have none */}
                {!(selectedContractor.trabajadores || []).some((w) => (w.cursos || []).length > 0) &&
                  selectedContractor.cursos.length > 0 && (
                    <div className="rounded-lg border border-amber-200 bg-amber-50/50 p-3.5 space-y-2.5">
                      <p className="text-xs font-semibold text-amber-900">
                        Constancias DC-3 previas (pendientes de asignar por persona al editar)
                      </p>
                      <div className="space-y-2">
                        {selectedContractor.cursos.map((curso) => {
                          const isExpired = isDateExpired(curso.fechaVigencia);
                          return (
                            <div
                              key={curso.id}
                              className="rounded-md border border-slate-200 bg-white p-3 space-y-2"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <p className="text-xs font-medium text-slate-900">
                                  {curso.nombreCurso || 'Curso sin nombre'}
                                </p>
                                <span
                                  className={`text-xs font-medium tabular-nums ${
                                    isExpired ? 'text-red-700' : 'text-slate-600'
                                  }`}
                                >
                                  Vigencia: {curso.fechaVigencia || 'Sin fecha'}{' '}
                                  {isExpired ? '(Vencido)' : ''}
                                </span>
                              </div>
                              <FileUploader
                                files={curso.archivo ? [curso.archivo] : []}
                                onChange={() => {}}
                                uploadedBy=""
                                readOnly
                              />
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
              </div>

              {/* Audit trail */}
              <div className="p-5 space-y-3">
                <h4 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                  <History className="h-4 w-4 text-slate-500" />
                  <span>Bitácora y Historial de Validación</span>
                </h4>
                <ul className="space-y-3">
                  {selectedContractor.bitacora.map((entry) => (
                    <li
                      key={entry.id}
                      className="text-xs border-b border-slate-100 pb-2.5 last:border-b-0 last:pb-0"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-semibold text-slate-800">{entry.accion}</span>
                        <span className="text-slate-500 tabular-nums">
                          {formatDateTimeEs(entry.fecha)}
                        </span>
                      </div>
                      <p className="text-slate-600 mt-0.5">
                        Por {entry.usuario}
                      </p>
                      {entry.comentario && (
                        <p className="mt-1 rounded-md bg-slate-50 border border-slate-200 px-2.5 py-1.5 text-slate-700">
                          {entry.comentario}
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
        </>
      )}
    </div>
  );
}
