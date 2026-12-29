import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Eye,
  EyeOff,
  KeyRound,
  Link2,
  Plus,
  Send,
  ShieldAlert,
  Trash2,
  Users,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { AttachmentFile, ContractorWorker } from '../types';
import {
  ROLE_LABELS,
  formatDateTimeEs,
  generateId,
  getWorkerDc3Summary,
  isDateExpired,
} from '../utils/fileUtils';
import { FileUploader } from './FileUploader';

interface ContractorInviteRegisterViewProps {
  token: string;
  onCancel: () => void;
  onRegistered: () => void;
}

export function ContractorInviteRegisterView({
  token,
  onCancel,
  onRegistered,
}: ContractorInviteRegisterViewProps) {
  const { invites, registerContractorWithInvite } = useApp();

  const invite = useMemo(
    () => invites.find((inv) => inv.token === token),
    [invites, token]
  );

  const inviteInvalidReason = useMemo(() => {
    if (!invite) return 'El enlace de invitación no existe o es incorrecto.';
    if (invite.estado === 'Utilizado') {
      return 'Este enlace de invitación ya fue utilizado para completar un registro.';
    }
    if (invite.estado === 'Revocado') {
      return 'Este enlace fue cancelado por la empresa.';
    }
    if (new Date(invite.fechaExpiracion).getTime() <= Date.now()) {
      return 'Este enlace de invitación ha caducado.';
    }
    return null;
  }, [invite]);

  // Credentials
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPass, setShowPass] = useState(false);

  // Contractor profile form
  const [nombreCompleto, setNombreCompleto] = useState('');
  const [razonSocial, setRazonSocial] = useState(invite?.empresaSugerida || '');
  const [rfc, setRfc] = useState('');
  const [regimenFiscal, setRegimenFiscal] = useState('601 - General de Ley Personas Morales');
  const [domicilioFiscal, setDomicilioFiscal] = useState('');
  const [telefono, setTelefono] = useState('');
  const [email, setEmail] = useState(invite?.emailDestino || '');
  const [contactoEmergencia, setContactoEmergencia] = useState('');
  const [telefonoEmergencia, setTelefonoEmergencia] = useState('');

  const [imssRegistro, setImssRegistro] = useState('');
  const [imssFechaPago, setImssFechaPago] = useState('');
  const [imssVigenciaSua, setImssVigenciaSua] = useState('');
  const [imssFolio, setImssFolio] = useState('');
  const [imssArchivo, setImssArchivo] = useState<AttachmentFile | undefined>(undefined);
  const [suaArchivo, setSuaArchivo] = useState<AttachmentFile | undefined>(undefined);

  const [trabajadores, setTrabajadores] = useState<ContractorWorker[]>([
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
  ]);

  const [error, setError] = useState<string | null>(null);

  if (inviteInvalidReason || !invite) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col justify-between">
        <header className="border-b border-slate-200 bg-white px-6 py-4">
          <div className="max-w-3xl mx-auto flex items-center justify-between">
            <span className="text-base font-bold tracking-tight text-slate-900">
              Danfoss PMC permisos de trabajo
            </span>
          </div>
        </header>

        <main className="flex-1 flex items-center justify-center px-4 py-12">
          <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-8 text-center space-y-4">
            <ShieldAlert className="h-10 w-10 text-red-700 mx-auto" />
            <h1 className="text-xl font-semibold text-slate-900">
              Enlace de registro no disponible
            </h1>
            <p className="text-sm text-slate-600 leading-relaxed">{inviteInvalidReason}</p>
            <p className="text-xs text-slate-500">
              Solicita un nuevo enlace de invitación a tu contacto dentro de Danfoss PMC.
            </p>
            <div className="pt-2">
              <button
                type="button"
                onClick={onCancel}
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-medium text-white hover:bg-slate-800 min-h-[44px]"
              >
                <ArrowLeft className="h-4 w-4" />
                <span>Ir a inicio de sesión</span>
              </button>
            </div>
          </div>
        </main>
      </div>
    );
  }

  const handleSubmit = (submitForValidation: boolean) => {
    setError(null);
    const cleanUser = username.trim().toLowerCase();
    if (!cleanUser || cleanUser.length < 3) {
      setError('Define un nombre de usuario de al menos 3 caracteres.');
      return;
    }
    if (/\s/.test(cleanUser)) {
      setError('El nombre de usuario no debe contener espacios.');
      return;
    }
    if (!password || password.length < 6) {
      setError('La contraseña debe tener al menos 6 caracteres.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Las contraseñas ingresadas no coinciden.');
      return;
    }
    if (!nombreCompleto.trim() || !razonSocial.trim() || !rfc.trim() || !email.trim()) {
      setError('Completa los campos obligatorios: Nombre completo, Razón social, RFC y Correo.');
      return;
    }
    if (submitForValidation) {
      if (!imssRegistro.trim() || !imssFechaPago || !imssVigenciaSua) {
        setError(
          'Para enviar a validación debes capturar Registro Patronal, Fecha de pago IMSS y Vigencia del SUA.'
        );
        return;
      }
      if (isDateExpired(imssVigenciaSua)) {
        setError('La vigencia del SUA capturada ya se encuentra vencida. Adjunta un SUA vigente.');
        return;
      }
      if (!imssArchivo) {
        setError('Adjunta el comprobante de pago del IMSS.');
        return;
      }
      if (!suaArchivo) {
        setError('Adjunta el archivo SUA vigente.');
        return;
      }
      const validWorkers = trabajadores.filter((w) => w.nombreCompleto.trim());
      if (validWorkers.length === 0) {
        setError('Registra al menos un trabajador dentro de la cuenta de la empresa contratista.');
        return;
      }
      for (const wrk of validWorkers) {
        const wCourses = wrk.cursos || [];
        const hasValidCourse = wCourses.some(
          (c) => c.nombreCurso.trim() && c.fechaVigencia
        );
        if (!hasValidCourse) {
          setError(
            `El trabajador "${wrk.nombreCompleto.trim()}" debe tener al menos un curso / DC-3 con nombre y fecha de vigencia.`
          );
          return;
        }
        const expiredCourse = wCourses.find((c) => isDateExpired(c.fechaVigencia));
        if (expiredCourse) {
          setError(
            `El DC-3 "${expiredCourse.nombreCurso || 'Curso'}" de ${wrk.nombreCompleto.trim()} está vencido (${expiredCourse.fechaVigencia}). Actualízalo antes de enviar.`
          );
          return;
        }
      }
    }

    const cleanWorkers = trabajadores
      .filter((w) => w.nombreCompleto.trim())
      .map((w) => {
        const cleanedCourses = (w.cursos || []).filter(
          (c) => c.nombreCurso.trim() || c.fechaVigencia || c.archivo
        );
        return {
          ...w,
          cursos: cleanedCourses,
          cursosDc3:
            cleanedCourses.length > 0
              ? cleanedCourses
                  .map((c) => c.nombreCurso.trim())
                  .filter(Boolean)
                  .join(' · ')
              : getWorkerDc3Summary(w) === '—'
                ? ''
                : getWorkerDc3Summary(w),
        };
      });

    const result = registerContractorWithInvite({
      token: invite.token,
      username: cleanUser,
      password,
      submitForValidation,
      contractorData: {
        nombreCompleto: nombreCompleto.trim(),
        razonSocial: razonSocial.trim(),
        rfc: rfc.trim().toUpperCase(),
        regimenFiscal: regimenFiscal.trim(),
        domicilioFiscal: domicilioFiscal.trim(),
        telefono: telefono.trim(),
        email: email.trim(),
        contactoEmergencia: contactoEmergencia.trim(),
        telefonoEmergencia: telefonoEmergencia.trim(),
        cursos: [],
        imss: {
          numeroRegistroPatronal: imssRegistro.trim(),
          fechaPago: imssFechaPago,
          fechaVigenciaSua: imssVigenciaSua,
          folio: imssFolio.trim(),
          archivo: imssArchivo,
          suaArchivo,
        },
        trabajadores: cleanWorkers,
      },
    });

    if (!result.ok) {
      setError(result.error || 'No se pudo completar el registro.');
      return;
    }

    onRegistered();
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white px-4 sm:px-6 py-4">
        <div className="max-w-5xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="text-base font-bold tracking-tight text-slate-900 block">
              Danfoss PMC permisos de trabajo
            </span>
            <span className="text-xs text-slate-500">
              Alta de Contratista por Invitación
            </span>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 min-h-[40px]"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Volver al inicio</span>
          </button>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
        {/* Verified invite banner */}
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 flex items-start gap-3">
          <Link2 className="h-5 w-5 text-emerald-700 shrink-0 mt-0.5" />
          <div className="space-y-1 text-xs sm:text-sm">
            <p className="font-semibold text-slate-900">
              Invitación emitida por {invite.creadoPorNombre} ({ROLE_LABELS[invite.creadoPorRol]})
            </p>
            <p className="text-slate-700">
              Se crea <strong>una cuenta única por empresa contratista</strong> donde estarán registrados todos sus trabajadores. Completa el <strong>SUA</strong>, <strong>Pago del IMSS</strong> y da de alta a cada persona con sus <strong>propios DC-3 o cursos</strong> (por persona, no por empresa) para revisión de Validador 1 y Validador 2.
              <span className="block text-xs text-slate-500 mt-1 font-mono tabular-nums">
                Enlace vigente hasta: {formatDateTimeEs(invite.fechaExpiracion)}
              </span>
            </p>
          </div>
        </div>

        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 flex items-start gap-2.5">
            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {/* Section 00: Account Credentials */}
        <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
            <KeyRound className="h-4 w-4 text-slate-700" />
            <h2 className="text-base font-semibold text-slate-900">
              00. Cuenta Única de Acceso por Empresa Contratista
            </h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Usuario de acceso *
              </label>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Ej. j.perez o empresa.norte"
                className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Contraseña (mín. 6 caracteres) *
              </label>
              <div className="relative">
                <input
                  type={showPass ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-lg border border-slate-300 px-3 pr-10 py-2.5 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPass((p) => !p)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-slate-500"
                >
                  {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Confirmar contraseña *
              </label>
              <input
                type={showPass ? 'text' : 'password'}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
              />
            </div>
          </div>
        </section>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* 01. Fiscal */}
          <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
            <h2 className="text-base font-semibold text-slate-900 border-b border-slate-100 pb-3">
              01. Identidad y Datos Fiscales
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Nombre completo del representante / responsable *
                </label>
                <input
                  type="text"
                  value={nombreCompleto}
                  onChange={(e) => setNombreCompleto(e.target.value)}
                  placeholder="Ej. Laura Hernández Soto"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Razón Social *
                </label>
                <input
                  type="text"
                  value={razonSocial}
                  onChange={(e) => setRazonSocial(e.target.value)}
                  placeholder="Ej. Servicios Electromecánicos S.A. de C.V."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">RFC *</label>
                <input
                  type="text"
                  value={rfc}
                  onChange={(e) => setRfc(e.target.value.toUpperCase())}
                  placeholder="SEC210510H81"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm font-mono uppercase"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Régimen Fiscal
                </label>
                <input
                  type="text"
                  value={regimenFiscal}
                  onChange={(e) => setRegimenFiscal(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Domicilio Fiscal
                </label>
                <input
                  type="text"
                  value={domicilioFiscal}
                  onChange={(e) => setDomicilioFiscal(e.target.value)}
                  placeholder="Calle, número, parque industrial, C.P., entidad"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm"
                />
              </div>
            </div>
          </section>

          {/* 02. Contacto & IMSS */}
          <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
            <h2 className="text-base font-semibold text-slate-900 border-b border-slate-100 pb-3">
              02. Contacto e IMSS
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Teléfono de contacto *
                </label>
                <input
                  type="tel"
                  value={telefono}
                  onChange={(e) => setTelefono(e.target.value)}
                  placeholder="+52 55 0000 0000"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Correo electrónico *
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="contacto@empresa.mx"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Contacto de emergencia
                </label>
                <input
                  type="text"
                  value={contactoEmergencia}
                  onChange={(e) => setContactoEmergencia(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Teléfono de emergencia
                </label>
                <input
                  type="tel"
                  value={telefonoEmergencia}
                  onChange={(e) => setTelefonoEmergencia(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm"
                />
              </div>
            </div>

            <div className="pt-2 border-t border-slate-100 space-y-3">
              <h3 className="text-sm font-semibold text-slate-900">
                SUA y Comprobante de Pago del IMSS *
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Registro Patronal *
                  </label>
                  <input
                    type="text"
                    value={imssRegistro}
                    onChange={(e) => setImssRegistro(e.target.value)}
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
                    value={imssFolio}
                    onChange={(e) => setImssFolio(e.target.value)}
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
                    value={imssFechaPago}
                    onChange={(e) => setImssFechaPago(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Vigencia del SUA *
                  </label>
                  <input
                    type="date"
                    value={imssVigenciaSua}
                    onChange={(e) => setImssVigenciaSua(e.target.value)}
                    className={`w-full rounded-lg border px-3 py-2 text-sm ${
                      isDateExpired(imssVigenciaSua)
                        ? 'border-red-300 bg-red-50/40 text-red-900'
                        : 'border-slate-300'
                    }`}
                  />
                  {isDateExpired(imssVigenciaSua) && (
                    <span className="mt-1 block text-[11px] font-medium text-red-700">
                      SUA vencido
                    </span>
                  )}
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <FileUploader
                  files={suaArchivo ? [suaArchivo] : []}
                  onChange={(files) => setSuaArchivo(files[0])}
                  uploadedBy={nombreCompleto || username || 'Contratista'}
                  multiple={false}
                  compact
                  label="1. Cargar archivo SUA *"
                />
                <FileUploader
                  files={imssArchivo ? [imssArchivo] : []}
                  onChange={(files) => setImssArchivo(files[0])}
                  uploadedBy={nombreCompleto || username || 'Contratista'}
                  multiple={false}
                  compact
                  label="2. Cargar comprobante de pago del IMSS *"
                />
              </div>
            </div>
          </section>

          {/* 03. Trabajadores de la Empresa y sus DC-3 / Cursos por Persona */}
          <section className="lg:col-span-2 rounded-xl border border-slate-200 bg-white p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
              <div>
                <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
                  <Users className="h-4 w-4 text-slate-700" />
                  <span>03. Trabajadores de la Empresa y sus DC-3 / Cursos (por persona)</span>
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Los DC-3 y constancias de cursos se registran individualmente por cada trabajador, no a nivel empresa.
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  setTrabajadores((prev) => [
                    ...prev,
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
                  ])
                }
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50 min-h-[36px] shrink-0"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Agregar trabajador</span>
              </button>
            </div>
            <div className="space-y-4">
              {trabajadores.map((wrk, idx) => {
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
                      {trabajadores.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            setTrabajadores((prev) => prev.filter((w) => w.id !== wrk.id))
                          }
                          className="text-xs text-red-700 hover:underline inline-flex items-center gap-1"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>Quitar persona</span>
                        </button>
                      )}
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
                            setTrabajadores((prev) =>
                              prev.map((w) =>
                                w.id === wrk.id ? { ...w, nombreCompleto: e.target.value } : w
                              )
                            )
                          }
                          placeholder="Ej. Luis Fernando Gómez Cruz"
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
                            setTrabajadores((prev) =>
                              prev.map((w) =>
                                w.id === wrk.id ? { ...w, puesto: e.target.value } : w
                              )
                            )
                          }
                          placeholder="Ej. Técnico Electromecánico"
                          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          NSS (Número de Seguridad Social IMSS)
                        </label>
                        <input
                          type="text"
                          value={wrk.nss}
                          onChange={(e) =>
                            setTrabajadores((prev) =>
                              prev.map((w) =>
                                w.id === wrk.id ? { ...w, nss: e.target.value } : w
                              )
                            )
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
                          onClick={() =>
                            setTrabajadores((prev) =>
                              prev.map((w) =>
                                w.id === wrk.id
                                  ? {
                                      ...w,
                                      cursos: [
                                        ...(w.cursos || []),
                                        {
                                          id: generateId('crs'),
                                          nombreCurso: '',
                                          fechaVigencia: '',
                                        },
                                      ],
                                    }
                                  : w
                              )
                            )
                          }
                          className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-800 hover:bg-slate-50 min-h-[32px]"
                        >
                          <Plus className="h-3 w-3" />
                          <span>Agregar DC-3 / curso</span>
                        </button>
                      </div>

                      {workerCourses.length === 0 ? (
                        <p className="text-xs text-red-700">
                          Agrega al menos una constancia DC-3 o curso para esta persona.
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
                                      setTrabajadores((prev) =>
                                        prev.map((w) =>
                                          w.id === wrk.id
                                            ? {
                                                ...w,
                                                cursos: (w.cursos || []).filter(
                                                  (c) => c.id !== curso.id
                                                ),
                                              }
                                            : w
                                        )
                                      )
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
                                      setTrabajadores((prev) =>
                                        prev.map((w) =>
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
                                        )
                                      )
                                    }
                                    placeholder="Ej. DC-3 Trabajos en Altura (NOM-009)"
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
                                      setTrabajadores((prev) =>
                                        prev.map((w) =>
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
                                        )
                                      )
                                    }
                                    className={`w-full rounded-lg border px-3 py-2 text-xs ${
                                      isDateExpired(curso.fechaVigencia)
                                        ? 'border-red-300 bg-red-50/40 text-red-900'
                                        : 'bg-white border-slate-300'
                                    }`}
                                  />
                                  {isDateExpired(curso.fechaVigencia) && (
                                    <span className="mt-1 block text-[11px] font-medium text-red-700">
                                      DC-3 vencido
                                    </span>
                                  )}
                                </div>
                              </div>
                              <FileUploader
                                files={curso.archivo ? [curso.archivo] : []}
                                onChange={(files) =>
                                  setTrabajadores((prev) =>
                                    prev.map((w) =>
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
                                    )
                                  )
                                }
                                uploadedBy={nombreCompleto || username || 'Contratista'}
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

        {/* Submit bar */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-3 border-t border-slate-200 pt-4 pb-10">
          <button
            type="button"
            onClick={() => handleSubmit(false)}
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-medium text-slate-800 hover:bg-slate-50 min-h-[44px]"
          >
            <span>Crear cuenta y guardar borrador</span>
          </button>
          <button
            type="button"
            onClick={() => handleSubmit(true)}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-medium text-white hover:bg-slate-800 min-h-[44px]"
          >
            <Send className="h-4 w-4" />
            <span>Crear cuenta y enviar a validación</span>
          </button>
        </div>
      </main>
    </div>
  );
}
