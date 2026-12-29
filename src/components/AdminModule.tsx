import React, { useState } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Settings2,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserPlus,
  UserX,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { SystemRole, UserAccount, UserPermissions } from '../types';
import { generateTemporaryPassword } from '../utils/authUtils';
import {
  PERMISSION_GROUPS,
  ROLE_LABELS,
  TOTAL_PERMISSION_KEYS,
  countEnabledPermissions,
  formatDateTimeEs,
  getDefaultPermissionsForRole,
  getEffectivePermissions,
  hasCustomPermissions,
} from '../utils/fileUtils';
import { NotificationAlertsPanel } from './NotificationAlertsPanel';

interface PermissionMatrixProps {
  value: UserPermissions;
  onChange: (next: UserPermissions) => void;
  onResetToRole: () => void;
  lockConfigAccess?: boolean;
  roleLabel: string;
}

function PermissionMatrix({
  value,
  onChange,
  onResetToRole,
  lockConfigAccess = false,
  roleLabel,
}: PermissionMatrixProps) {
  const enabledCount = countEnabledPermissions(value);

  const toggleKey = (key: keyof UserPermissions) => {
    if (lockConfigAccess && key === 'accesoConfiguracion') return;
    onChange({ ...value, [key]: !value[key] });
  };

  return (
    <div className="space-y-3 rounded-lg border border-slate-200 bg-white p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-slate-600 shrink-0" />
          <span className="text-xs font-semibold text-slate-900">
            Privilegios y accesos ({enabledCount}/{TOTAL_PERMISSION_KEYS.length} activos)
          </span>
        </div>
        <button
          type="button"
          onClick={onResetToRole}
          className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100"
        >
          <RotateCcw className="h-3 w-3" />
          <span>Restablecer según {roleLabel}</span>
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3">
        {PERMISSION_GROUPS.map((group) => (
          <div
            key={group.id}
            className="rounded-lg border border-slate-200 bg-slate-50/70 p-2.5 space-y-2"
          >
            <p className="text-[11px] font-semibold text-slate-700 border-b border-slate-200 pb-1">
              {group.title}
            </p>
            <div className="space-y-1.5">
              {group.items.map((item) => {
                const locked = lockConfigAccess && item.key === 'accesoConfiguracion';
                const checked = Boolean(value[item.key]);
                return (
                  <label
                    key={item.key}
                    className={`flex items-start gap-2 text-[11px] leading-snug ${
                      locked ? 'cursor-not-allowed opacity-70' : 'cursor-pointer'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      disabled={locked}
                      onChange={() => toggleKey(item.key)}
                      className="mt-0.5 h-3.5 w-3.5 rounded border-slate-300 text-slate-900 focus:ring-slate-900"
                    />
                    <span className="min-w-0">
                      <span className="font-medium text-slate-800 block">{item.label}</span>
                      <span className="text-slate-500 block">{item.description}</span>
                    </span>
                  </label>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function AdminModule() {
  const {
    config,
    users,
    session,
    updateConfig,
    resetDemoData,
    createUserAccount,
    updateUserDetails,
    updateUserPermissions,
    toggleUserActive,
    resetUserPassword,
  } = useApp();
  const [newArea, setNewArea] = useState('');
  const [newSup, setNewSup] = useState('');
  const [newRisk, setNewRisk] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);

  // User account management state
  const [newUsername, setNewUsername] = useState('');
  const [newFullName, setNewFullName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newRole, setNewRole] = useState<SystemRole>(SystemRole.SUPERVISOR);
  const [newPassword, setNewPassword] = useState('');
  const [showNewPass, setShowNewPass] = useState(false);
  const [newPermissions, setNewPermissions] = useState<UserPermissions>(() =>
    getDefaultPermissionsForRole(SystemRole.SUPERVISOR)
  );
  const [userFormMsg, setUserFormMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [editTargetId, setEditTargetId] = useState<string | null>(null);
  const [editUsername, setEditUsername] = useState('');
  const [editFullName, setEditFullName] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editSupervisorName, setEditSupervisorName] = useState('');
  const [editUserError, setEditUserError] = useState<string | null>(null);

  const [resetTargetId, setResetTargetId] = useState<string | null>(null);
  const [resetPassValue, setResetPassValue] = useState('');
  const [showResetPass, setShowResetPass] = useState(false);
  const [resetPassError, setResetPassError] = useState<string | null>(null);
  const [copiedPassForId, setCopiedPassForId] = useState<string | null>(null);

  const [permTargetId, setPermTargetId] = useState<string | null>(null);
  const [permDraftRole, setPermDraftRole] = useState<SystemRole>(SystemRole.SUPERVISOR);
  const [permDraftValues, setPermDraftValues] = useState<UserPermissions>(() =>
    getDefaultPermissionsForRole(SystemRole.SUPERVISOR)
  );
  const [permDraftError, setPermDraftError] = useState<string | null>(null);
  const [permSavedMsg, setPermSavedMsg] = useState<string | null>(null);

  const handleNewRoleChange = (nextRole: SystemRole) => {
    setNewRole(nextRole);
    setNewPermissions(getDefaultPermissionsForRole(nextRole));
  };

  const handleOpenEditUser = (user: UserAccount) => {
    if (editTargetId === user.id) {
      setEditTargetId(null);
      return;
    }
    setPermTargetId(null);
    setResetTargetId(null);
    setEditTargetId(user.id);
    setEditUsername(user.username);
    setEditFullName(user.nombreCompleto);
    setEditEmail(user.email || '');
    setEditPhone(user.telefono || '');
    setEditSupervisorName(user.supervisorNombre || '');
    setEditUserError(null);
    setPermSavedMsg(null);
  };

  const handleSaveUserDetails = (e: React.FormEvent, userId: string) => {
    e.preventDefault();
    setEditUserError(null);
    const res = updateUserDetails(userId, {
      username: editUsername,
      nombreCompleto: editFullName,
      email: editEmail,
      telefono: editPhone,
      supervisorNombre: editSupervisorName,
    });
    if (!res.ok) {
      setEditUserError(res.error || 'No se pudieron actualizar los datos del usuario.');
      return;
    }
    setPermSavedMsg(`Datos actualizados para "${editUsername.trim()}".`);
    setEditTargetId(null);
  };

  const handleCopyTempPassword = async (text: string, idKey: string) => {
    if (!text) return;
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
    setCopiedPassForId(idKey);
    window.setTimeout(() => setCopiedPassForId((prev) => (prev === idKey ? null : prev)), 2500);
  };

  const handleOpenPermEditor = (user: UserAccount) => {
    if (permTargetId === user.id) {
      setPermTargetId(null);
      return;
    }
    setResetTargetId(null);
    setEditTargetId(null);
    setPermTargetId(user.id);
    setPermDraftRole(user.rol);
    setPermDraftValues(getEffectivePermissions(user.rol, user.permisos));
    setPermDraftError(null);
    setPermSavedMsg(null);
  };

  const handleSavePermissions = (user: UserAccount) => {
    setPermDraftError(null);
    setPermSavedMsg(null);
    const res = updateUserPermissions(user.id, permDraftRole, permDraftValues);
    if (!res.ok) {
      setPermDraftError(res.error || 'No se pudieron actualizar los privilegios.');
      return;
    }
    setPermSavedMsg(`Privilegios actualizados para "${user.username}".`);
    setPermTargetId(null);
  };

  const handleCreateUser = (e: React.FormEvent) => {
    e.preventDefault();
    setUserFormMsg(null);
    const res = createUserAccount({
      username: newUsername,
      nombreCompleto: newFullName,
      email: newEmail,
      telefono: newPhone,
      rol: newRole,
      password: newPassword,
      permisos: newPermissions,
    });
    if (!res.ok) {
      setUserFormMsg({ type: 'err', text: res.error || 'No se pudo crear la cuenta.' });
      return;
    }
    const enabledCount = countEnabledPermissions(newPermissions);
    setUserFormMsg({
      type: 'ok',
      text: `Usuario "${res.user?.username}" creado con ${enabledCount}/${TOTAL_PERMISSION_KEYS.length} privilegios activos.`,
    });
    setNewUsername('');
    setNewFullName('');
    setNewEmail('');
    setNewPhone('');
    setNewPassword('');
    setShowNewPass(false);
    setNewPermissions(getDefaultPermissionsForRole(newRole));
  };

  const handleResetPassword = (e: React.FormEvent, userId: string, username: string) => {
    e.preventDefault();
    setResetPassError(null);
    const res = resetUserPassword(userId, resetPassValue);
    if (!res.ok) {
      setResetPassError(res.error || 'No se pudo actualizar la contraseña.');
      return;
    }
    setPermSavedMsg(`Contraseña actualizada para "${username}".`);
    setResetTargetId(null);
    setResetPassValue('');
    setShowResetPass(false);
  };

  const addListItem = (
    key: 'areasDisponibles' | 'supervisoresRegistrados' | 'catalogoRiesgos',
    value: string,
    clear: () => void
  ) => {
    const trimmed = value.trim();
    if (!trimmed) return;
    if (config[key].includes(trimmed)) return;
    updateConfig({ ...config, [key]: [...config[key], trimmed] });
    clear();
  };

  const removeListItem = (
    key: 'areasDisponibles' | 'supervisoresRegistrados' | 'catalogoRiesgos',
    value: string
  ) => {
    updateConfig({
      ...config,
      [key]: config[key].filter((item) => item !== value),
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">
            Configuración Empresarial del Sistema
          </h2>
          <p className="text-sm text-slate-600 mt-0.5">
            Define el modo de aprobación de permisos, catálogos de planta y umbrales de alerta para Vigilancia.
          </p>
        </div>

        <div>
          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 min-h-[40px]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Restablecer datos demo</span>
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  resetDemoData();
                  setConfirmReset(false);
                }}
                className="rounded-lg bg-red-700 px-3.5 py-2 text-xs font-medium text-white hover:bg-red-800"
              >
                Confirmar reinicio
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700"
              >
                Cancelar
              </button>
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Flujo de aprobación y alertas */}
        <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-5">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
            <Settings2 className="h-4 w-4 text-slate-500" />
            <h3 className="text-base font-semibold text-slate-900">
              Reglas de Flujo y Alertas
            </h3>
          </div>

          <div className="space-y-2.5">
            <label className="block text-xs font-semibold text-slate-700">
              Modo de aprobación de Permisos (Supervisor · Facilities · Seguridad)
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {[
                {
                  mode: 'paralelo' as const,
                  title: 'Flujo Paralelo',
                  desc: 'Supervisor, Facilities y Seguridad pueden aprobar simultáneamente en cualquier orden.',
                },
                {
                  mode: 'secuencial' as const,
                  title: 'Flujo Secuencial',
                  desc: 'Orden estricto: 1° Supervisor → 2° Facilities → 3° Seguridad.',
                },
              ].map((opt) => (
                <button
                  key={opt.mode}
                  type="button"
                  onClick={() => updateConfig({ ...config, modoAprobacion: opt.mode })}
                  className={`rounded-lg border p-3.5 text-left transition-colors ${
                    config.modoAprobacion === opt.mode
                      ? 'border-slate-900 bg-slate-900 text-white'
                      : 'border-slate-200 bg-slate-50 text-slate-800 hover:bg-slate-100'
                  }`}
                >
                  <p className="text-sm font-semibold">{opt.title}</p>
                  <p
                    className={`text-xs mt-1 ${
                      config.modoAprobacion === opt.mode ? 'text-slate-200' : 'text-slate-600'
                    }`}
                  >
                    {opt.desc}
                  </p>
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Antelación de alerta preventiva en Vigilancia (minutos antes del término)
            </label>
            <input
              type="number"
              min={5}
              max={180}
              value={config.alertaVencimientoMinutos}
              onChange={(e) =>
                updateConfig({
                  ...config,
                  alertaVencimientoMinutos: Math.max(5, Number(e.target.value) || 15),
                })
              }
              className="w-36 rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono tabular-nums"
            />
          </div>
        </section>

        {/* Directorio de Supervisores */}
        <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
          <h3 className="text-base font-semibold text-slate-900 border-b border-slate-100 pb-3">
            Supervisores de Actividad Registrados
          </h3>
          <div className="flex gap-2">
            <input
              type="text"
              value={newSup}
              onChange={(e) => setNewSup(e.target.value)}
              placeholder="Ej. Ing. Luis Cabrera"
              className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <button
              type="button"
              onClick={() =>
                addListItem('supervisoresRegistrados', newSup, () => setNewSup(''))
              }
              className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800"
            >
              <Plus className="h-4 w-4" />
              <span>Agregar</span>
            </button>
          </div>
          <ul className="divide-y divide-slate-100">
            {config.supervisoresRegistrados.map((sup) => (
              <li key={sup} className="flex items-center justify-between py-2 text-sm">
                <span className="text-slate-800">{sup}</span>
                <button
                  type="button"
                  onClick={() => removeListItem('supervisoresRegistrados', sup)}
                  className="p-1.5 text-slate-400 hover:text-red-700"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ul>
        </section>

        {/* Áreas de Planta */}
        <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
          <h3 className="text-base font-semibold text-slate-900 border-b border-slate-100 pb-3">
            Áreas y Zonas de Trabajo
          </h3>
          <div className="flex gap-2">
            <input
              type="text"
              value={newArea}
              onChange={(e) => setNewArea(e.target.value)}
              placeholder="Nueva área o nave..."
              className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <button
              type="button"
              onClick={() => addListItem('areasDisponibles', newArea, () => setNewArea(''))}
              className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800"
            >
              <Plus className="h-4 w-4" />
              <span>Agregar</span>
            </button>
          </div>
          <ul className="divide-y divide-slate-100">
            {config.areasDisponibles.map((area) => (
              <li key={area} className="flex items-center justify-between py-2 text-sm">
                <span className="text-slate-800">{area}</span>
                <button
                  type="button"
                  onClick={() => removeListItem('areasDisponibles', area)}
                  className="p-1.5 text-slate-400 hover:text-red-700"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ul>
        </section>

        {/* Catálogo de Riesgos */}
        <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
          <h3 className="text-base font-semibold text-slate-900 border-b border-slate-100 pb-3">
            Catálogo de Riesgos Críticos
          </h3>
          <div className="flex gap-2">
            <input
              type="text"
              value={newRisk}
              onChange={(e) => setNewRisk(e.target.value)}
              placeholder="Nuevo tipo de riesgo..."
              className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <button
              type="button"
              onClick={() => addListItem('catalogoRiesgos', newRisk, () => setNewRisk(''))}
              className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800"
            >
              <Plus className="h-4 w-4" />
              <span>Agregar</span>
            </button>
          </div>
          <ul className="divide-y divide-slate-100">
            {config.catalogoRiesgos.map((risk) => (
              <li key={risk} className="flex items-center justify-between py-2 text-sm">
                <span className="text-slate-800">{risk}</span>
                <button
                  type="button"
                  onClick={() => removeListItem('catalogoRiesgos', risk)}
                  className="p-1.5 text-slate-400 hover:text-red-700"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ul>
        </section>

        {/* Gestión de Usuarios y Contraseñas */}
        <section className="lg:col-span-2 rounded-xl border border-slate-200 bg-white p-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <UserPlus className="h-4 w-4 text-slate-600" />
              <h3 className="text-base font-semibold text-slate-900">
                Usuarios y Accesos (Usuario y Contraseña)
              </h3>
            </div>
            <span className="text-xs text-slate-500">
              Los contratistas nuevos se dan de alta mediante enlace de invitación en el módulo de Contratistas.
            </span>
          </div>

          <form
            onSubmit={handleCreateUser}
            className="rounded-lg border border-slate-200 bg-slate-50/70 p-4 space-y-3"
          >
            <div className="space-y-1">
              <p className="text-xs font-semibold text-slate-900">
                Crear nueva cuenta de usuario interno
              </p>
              <p className="text-[11px] text-slate-600">
                Puedes crear múltiples cuentas con rol <strong>Seguridad (EHS)</strong> o <strong>Validador 2 (Seguridad)</strong>: todas comparten los mismos privilegios para validar contratistas, aprobar químicos y autorizar permisos. <strong>Validador 1 (Seguridad Patrimonial)</strong> también puede autorizar permisos.
              </p>
            </div>
            {userFormMsg && (
              <div
                className={`rounded-lg border px-3 py-2 text-xs font-medium flex items-center gap-2 ${
                  userFormMsg.type === 'err'
                    ? 'border-red-200 bg-red-50 text-red-800'
                    : 'border-emerald-200 bg-emerald-50 text-emerald-800'
                }`}
              >
                {userFormMsg.type === 'err' && <AlertTriangle className="h-3.5 w-3.5 shrink-0" />}
                <span>{userFormMsg.text}</span>
              </div>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              <input
                type="text"
                required
                value={newUsername}
                onChange={(e) => setNewUsername(e.target.value)}
                placeholder="Usuario (ej. sup.garcia)"
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              />
              <input
                type="text"
                required
                value={newFullName}
                onChange={(e) => setNewFullName(e.target.value)}
                placeholder="Nombre completo"
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              />
              <input
                type="email"
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                placeholder="Correo para alertas (opcional)"
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              />
              <input
                type="tel"
                value={newPhone}
                onChange={(e) => setNewPhone(e.target.value)}
                placeholder="Teléfono / WhatsApp (ej. +528112345678)"
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              />
              <select
                value={newRole}
                onChange={(e) => handleNewRoleChange(e.target.value as SystemRole)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                {Object.values(SystemRole)
                  .filter((r) => r !== SystemRole.CONTRATISTA)
                  .map((r) => (
                    <option key={r} value={r}>
                      {ROLE_LABELS[r]}
                    </option>
                  ))}
              </select>
              <div className="flex items-center gap-1.5">
                <div className="relative flex-1">
                  <input
                    type={showNewPass ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Contraseña (mín. 6)"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 pr-9 text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPass((v) => !v)}
                    aria-label={showNewPass ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                    className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700"
                  >
                    {showNewPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const generated = generateTemporaryPassword(12);
                    setNewPassword(generated);
                    setShowNewPass(true);
                  }}
                  title="Generar contraseña temporal segura"
                  className="inline-flex items-center justify-center rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 shrink-0 min-h-[38px]"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                </button>
                {newPassword && (
                  <button
                    type="button"
                    onClick={() => handleCopyTempPassword(newPassword, 'new_user')}
                    title="Copiar contraseña"
                    className="inline-flex items-center justify-center rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 shrink-0 min-h-[38px]"
                  >
                    {copiedPassForId === 'new_user' ? (
                      <Check className="h-3.5 w-3.5 text-emerald-700" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                  </button>
                )}
              </div>
            </div>

            <PermissionMatrix
              value={newPermissions}
              onChange={setNewPermissions}
              onResetToRole={() => setNewPermissions(getDefaultPermissionsForRole(newRole))}
              roleLabel={ROLE_LABELS[newRole]}
            />

            <div className="flex justify-end">
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 min-h-[38px]"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Crear usuario con estos privilegios</span>
              </button>
            </div>
          </form>

          {permSavedMsg && (
            <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800">
              {permSavedMsg}
            </div>
          )}

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2.5 pr-4 font-semibold">Usuario</th>
                  <th className="py-2.5 pr-4 font-semibold">Nombre</th>
                  <th className="py-2.5 pr-4 font-semibold">Rol base</th>
                  <th className="py-2.5 pr-4 font-semibold">Privilegios</th>
                  <th className="py-2.5 pr-4 font-semibold">Estado</th>
                  <th className="py-2.5 text-right font-semibold">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {users.map((u) => {
                  const isCurrent = u.id === session.userId;
                  const effectivePerms = getEffectivePermissions(u.rol, u.permisos);
                  const enabledCount = countEnabledPermissions(effectivePerms);
                  const isCustom = hasCustomPermissions(u.rol, u.permisos);
                  return (
                    <React.Fragment key={u.id}>
                      <tr>
                        <td className="py-2.5 pr-4 font-mono font-semibold text-slate-900">
                          {u.username}
                        </td>
                        <td className="py-2.5 pr-4 text-slate-800">
                          <span className="block">{u.nombreCompleto}</span>
                          {(u.email || u.telefono) && (
                            <span className="block text-[11px] text-slate-500">
                              {[u.email, u.telefono].filter(Boolean).join(' · ')}
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 pr-4 text-slate-700">{ROLE_LABELS[u.rol]}</td>
                        <td className="py-2.5 pr-4 whitespace-nowrap">
                          <span
                            className={`text-[11px] font-medium tabular-nums ${
                              isCustom ? 'text-amber-800' : 'text-slate-600'
                            }`}
                          >
                            {isCustom
                              ? `Personalizado · ${enabledCount}/${TOTAL_PERMISSION_KEYS.length}`
                              : `Rol base · ${enabledCount}/${TOTAL_PERMISSION_KEYS.length}`}
                          </span>
                        </td>
                        <td className="py-2.5 pr-4">
                          <span
                            className={`font-semibold ${
                              u.activo ? 'text-emerald-700' : 'text-red-700'
                            }`}
                          >
                            {u.activo ? 'Activo' : 'Inactivo'}
                          </span>
                        </td>
                        <td className="py-2.5 text-right whitespace-nowrap space-x-1.5">
                          <button
                            type="button"
                            onClick={() => handleOpenEditUser(u)}
                            className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-[11px] font-medium ${
                              editTargetId === u.id
                                ? 'border-slate-900 bg-slate-900 text-white'
                                : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                            }`}
                          >
                            <Pencil className="h-3 w-3" />
                            <span>Editar</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleOpenPermEditor(u)}
                            className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-[11px] font-medium ${
                              permTargetId === u.id
                                ? 'border-slate-900 bg-slate-900 text-white'
                                : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                            }`}
                          >
                            <ShieldCheck className="h-3 w-3" />
                            <span>Privilegios</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setPermTargetId(null);
                              setEditTargetId(null);
                              setResetTargetId(resetTargetId === u.id ? null : u.id);
                              setResetPassValue('');
                              setShowResetPass(false);
                              setResetPassError(null);
                            }}
                            className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-[11px] font-medium ${
                              resetTargetId === u.id
                                ? 'border-slate-900 bg-slate-900 text-white'
                                : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                            }`}
                          >
                            <KeyRound className="h-3 w-3" />
                            <span>Contraseña</span>
                          </button>
                          {!isCurrent && (
                            <button
                              type="button"
                              onClick={() => toggleUserActive(u.id)}
                              className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
                            >
                              {u.activo ? (
                                <>
                                  <UserX className="h-3 w-3 text-red-700" />
                                  <span>Desactivar</span>
                                </>
                              ) : (
                                <>
                                  <UserCheck className="h-3 w-3 text-emerald-700" />
                                  <span>Activar</span>
                                </>
                              )}
                            </button>
                          )}
                        </td>
                      </tr>
                      {editTargetId === u.id && (
                        <tr>
                          <td colSpan={6} className="py-3 px-3 bg-slate-50">
                            <form
                              onSubmit={(e) => handleSaveUserDetails(e, u.id)}
                              className="space-y-3"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="text-xs font-semibold text-slate-900">
                                  Editando datos de cuenta: {u.username}
                                </span>
                              </div>
                              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
                                <div>
                                  <label className="block text-[10px] font-medium text-slate-500 mb-1">
                                    Usuario
                                  </label>
                                  <input
                                    type="text"
                                    required
                                    value={editUsername}
                                    onChange={(e) => setEditUsername(e.target.value)}
                                    className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                                  />
                                </div>
                                <div>
                                  <label className="block text-[10px] font-medium text-slate-500 mb-1">
                                    Nombre completo
                                  </label>
                                  <input
                                    type="text"
                                    required
                                    value={editFullName}
                                    onChange={(e) => setEditFullName(e.target.value)}
                                    className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                                  />
                                </div>
                                <div>
                                  <label className="block text-[10px] font-medium text-slate-500 mb-1">
                                    Correo (alertas)
                                  </label>
                                  <input
                                    type="email"
                                    value={editEmail}
                                    onChange={(e) => setEditEmail(e.target.value)}
                                    placeholder="correo@empresa.com"
                                    className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                                  />
                                </div>
                                <div>
                                  <label className="block text-[10px] font-medium text-slate-500 mb-1">
                                    Teléfono / WhatsApp
                                  </label>
                                  <input
                                    type="tel"
                                    value={editPhone}
                                    onChange={(e) => setEditPhone(e.target.value)}
                                    placeholder="+528112345678"
                                    className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                                  />
                                </div>
                                {u.rol === SystemRole.SUPERVISOR && (
                                  <div>
                                    <label className="block text-[10px] font-medium text-slate-500 mb-1">
                                      Nombre de supervisor
                                    </label>
                                    <input
                                      type="text"
                                      value={editSupervisorName}
                                      onChange={(e) => setEditSupervisorName(e.target.value)}
                                      placeholder="Ing. ..."
                                      className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                                    />
                                  </div>
                                )}
                              </div>
                              {editUserError && (
                                <p className="text-xs font-medium text-red-700">{editUserError}</p>
                              )}
                              <div className="flex items-center justify-end gap-2">
                                <button
                                  type="button"
                                  onClick={() => setEditTargetId(null)}
                                  className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-700"
                                >
                                  Cancelar
                                </button>
                                <button
                                  type="submit"
                                  className="rounded-md bg-slate-900 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-slate-800"
                                >
                                  Guardar datos
                                </button>
                              </div>
                            </form>
                          </td>
                        </tr>
                      )}
                      {permTargetId === u.id && (
                        <tr>
                          <td colSpan={6} className="py-3 px-3 bg-slate-50 space-y-3">
                            <div className="flex flex-wrap items-center justify-between gap-3">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="text-xs font-semibold text-slate-900">
                                  Editando accesos de {u.nombreCompleto} ({u.username})
                                </span>
                                <select
                                  value={permDraftRole}
                                  onChange={(e) => {
                                    const nextR = e.target.value as SystemRole;
                                    setPermDraftRole(nextR);
                                    setPermDraftValues(getDefaultPermissionsForRole(nextR));
                                  }}
                                  className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs"
                                >
                                  {Object.values(SystemRole).map((r) => (
                                    <option key={r} value={r}>
                                      Rol base: {ROLE_LABELS[r]}
                                    </option>
                                  ))}
                                </select>
                              </div>
                            </div>
                            <PermissionMatrix
                              value={permDraftValues}
                              onChange={setPermDraftValues}
                              onResetToRole={() =>
                                setPermDraftValues(getDefaultPermissionsForRole(permDraftRole))
                              }
                              lockConfigAccess={isCurrent}
                              roleLabel={ROLE_LABELS[permDraftRole]}
                            />
                            {permDraftError && (
                              <p className="text-xs font-medium text-red-700">{permDraftError}</p>
                            )}
                            <div className="flex flex-wrap items-center justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => setPermTargetId(null)}
                                className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-700"
                              >
                                Cancelar
                              </button>
                              <button
                                type="button"
                                onClick={() => handleSavePermissions(u)}
                                className="rounded-md bg-slate-900 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-slate-800"
                              >
                                Guardar privilegios
                              </button>
                            </div>
                          </td>
                        </tr>
                      )}
                      {resetTargetId === u.id && (
                        <tr>
                          <td colSpan={6} className="py-3 px-3 bg-slate-50 space-y-2">
                            <p className="text-[11px] text-slate-600">
                              Por seguridad, las contraseñas actuales se almacenan cifradas (hash) y no pueden mostrarse en texto plano. Puedes asignar una nueva contraseña o generar una temporal para copiarla y compartirla.
                              {u.passwordUpdatedAt && (
                                <span className="ml-1 font-medium text-slate-700">
                                  Última actualización: {formatDateTimeEs(u.passwordUpdatedAt)}.
                                </span>
                              )}
                            </p>
                            <form
                              onSubmit={(e) => handleResetPassword(e, u.id, u.username)}
                              className="flex flex-wrap items-center gap-2"
                            >
                              <span className="text-xs text-slate-700 font-medium">
                                Nueva contraseña para {u.username}:
                              </span>
                              <div className="relative">
                                <input
                                  type={showResetPass ? 'text' : 'password'}
                                  required
                                  minLength={6}
                                  value={resetPassValue}
                                  onChange={(e) => setResetPassValue(e.target.value)}
                                  placeholder="Mínimo 6 caracteres"
                                  className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 pr-8 text-xs font-mono"
                                />
                                <button
                                  type="button"
                                  onClick={() => setShowResetPass((v) => !v)}
                                  aria-label={
                                    showResetPass ? 'Ocultar contraseña' : 'Mostrar contraseña'
                                  }
                                  className="absolute right-1.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700"
                                >
                                  {showResetPass ? (
                                    <EyeOff className="h-3.5 w-3.5" />
                                  ) : (
                                    <Eye className="h-3.5 w-3.5" />
                                  )}
                                </button>
                              </div>
                              <button
                                type="button"
                                onClick={() => {
                                  const generated = generateTemporaryPassword(12);
                                  setResetPassValue(generated);
                                  setShowResetPass(true);
                                }}
                                className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
                              >
                                <RefreshCw className="h-3 w-3" />
                                <span>Generar temporal</span>
                              </button>
                              {resetPassValue && (
                                <button
                                  type="button"
                                  onClick={() => handleCopyTempPassword(resetPassValue, u.id)}
                                  className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
                                >
                                  {copiedPassForId === u.id ? (
                                    <>
                                      <Check className="h-3 w-3 text-emerald-700" />
                                      <span>Copiada</span>
                                    </>
                                  ) : (
                                    <>
                                      <Copy className="h-3 w-3" />
                                      <span>Copiar</span>
                                    </>
                                  )}
                                </button>
                              )}
                              <button
                                type="submit"
                                className="rounded-md bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800"
                              >
                                Guardar
                              </button>
                              <button
                                type="button"
                                onClick={() => setResetTargetId(null)}
                                className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-700"
                              >
                                Cancelar
                              </button>
                              {resetPassError && (
                                <span className="text-xs text-red-700">{resetPassError}</span>
                              )}
                            </form>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        {/* Centro de Alertas Automáticas (Correo y Mensajería) */}
        <NotificationAlertsPanel />
      </div>
    </div>
  );
}
