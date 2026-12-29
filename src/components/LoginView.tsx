import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  KeyRound,
  Link2,
  Lock,
  ShieldCheck,
  User,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { ROLE_SHORT_LABELS } from '../utils/fileUtils';

interface LoginViewProps {
  onOpenInviteToken: (token: string) => void;
}

export function LoginView({ onOpenInviteToken }: LoginViewProps) {
  const { login, users, invites } = useApp();

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [showDemoAccounts, setShowDemoAccounts] = useState(false);
  const [inviteInput, setInviteInput] = useState('');
  const [inviteError, setInviteError] = useState<string | null>(null);

  const activeDemoInvite = invites.find(
    (inv) => inv.estado === 'Activo' && new Date(inv.fechaExpiracion).getTime() > Date.now()
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const res = login(username, password);
    if (!res.ok) {
      setError(res.error || 'No se pudo iniciar sesión.');
    }
  };

  const handleOpenInvite = (e: React.FormEvent) => {
    e.preventDefault();
    setInviteError(null);
    const raw = inviteInput.trim();
    if (!raw) {
      setInviteError('Pega el enlace completo o código de invitación proporcionado por tu contacto.');
      return;
    }

    let extractedToken = raw;
    try {
      if (raw.includes('http://') || raw.includes('https://') || raw.includes('?registro=')) {
        const parsed = new URL(raw.startsWith('http') ? raw : `https://local.app/${raw.replace(/^\//, '')}`);
        const param = parsed.searchParams.get('registro');
        if (param) extractedToken = param.trim();
      }
    } catch {
      // Treat as raw token if URL parsing fails
    }

    if (!extractedToken) {
      setInviteError('No se detectó un código de invitación válido.');
      return;
    }

    onOpenInviteToken(extractedToken);
  };

  const handlePrefillDemoUser = (demoUsername: string) => {
    setUsername(demoUsername);
    setPassword(['Danfoss', '2026', '!'].join(''));
    setError(null);
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col justify-between">
      {/* Minimal Header */}
      <header className="border-b border-slate-200 bg-white px-6 py-4">
        <div className="max-w-5xl mx-auto flex items-center justify-between gap-4">
          <span className="text-base font-bold tracking-tight text-slate-900">
            Danfoss PMC permisos de trabajo
          </span>
          <span className="text-xs font-medium text-slate-500">
            Control de Contratistas y Trabajos a Riesgo
          </span>
        </div>
      </header>

      {/* Main Auth Grid */}
      <main className="flex-1 flex items-center justify-center px-4 py-8 sm:py-12">
        <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left Context & Invite Link Entry */}
          <div className="lg:col-span-6 space-y-6">
            <div className="space-y-3">
              <p className="text-xs font-semibold text-slate-500 tracking-wide">
                Acceso al portal operativo
              </p>
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 text-balance">
                Gestión segura de contratistas y permisos de trabajo de alto riesgo
              </h1>
              <p className="text-sm text-slate-600 leading-relaxed">
                Cada usuario interno y contratista externo ingresa con su usuario y contraseña asignados para dar seguimiento a validaciones, autorizaciones y cierres en planta.
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
              <div className="flex items-start gap-3">
                <Link2 className="h-5 w-5 text-slate-700 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <h2 className="text-sm font-semibold text-slate-900">
                    ¿Eres contratista nuevo?
                  </h2>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    El alta de nuevos contratistas se realiza únicamente mediante el enlace personalizado que comparte tu contacto interno de la empresa.
                  </p>
                </div>
              </div>

              <form onSubmit={handleOpenInvite} className="space-y-2.5 pt-1">
                <label className="block text-xs font-medium text-slate-700">
                  Ingresar enlace o código de invitación
                </label>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={inviteInput}
                    onChange={(e) => {
                      setInviteInput(e.target.value);
                      setInviteError(null);
                    }}
                    placeholder="Pega tu enlace (?registro=...) o código"
                    className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none min-h-[42px]"
                  />
                  <button
                    type="submit"
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 min-h-[42px] whitespace-nowrap shrink-0"
                  >
                    <span>Abrir registro</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
                {inviteError && (
                  <p className="text-xs font-medium text-red-700">{inviteError}</p>
                )}
              </form>

              {activeDemoInvite && (
                <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="text-slate-500">
                    Enlace demo activo ({activeDemoInvite.creadoPorNombre})
                  </span>
                  <button
                    type="button"
                    onClick={() => onOpenInviteToken(activeDemoInvite.token)}
                    className="font-semibold text-slate-900 underline underline-offset-2 hover:text-slate-700"
                  >
                    Probar registro con enlace
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Right Login Card */}
          <div className="lg:col-span-6 space-y-4">
            <div className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8 space-y-6">
              <div className="space-y-1">
                <div className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700">
                  <ShieldCheck className="h-4 w-4 text-slate-900" />
                  <span>Inicio de Sesión</span>
                </div>
                <h2 className="text-xl font-semibold text-slate-900">
                  Ingresa con tu cuenta
                </h2>
              </div>

              {error && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-800 flex items-start gap-2">
                  <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label
                    htmlFor="login-username"
                    className="block text-xs font-medium text-slate-700 mb-1.5"
                  >
                    Usuario o correo electrónico
                  </label>
                  <div className="relative">
                    <User className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      id="login-username"
                      type="text"
                      autoComplete="username"
                      required
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="Ej. supervisor o c.ramirez"
                      className="w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 py-2.5 text-sm text-slate-900 focus:border-slate-900 focus:outline-none min-h-[44px]"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="login-password"
                    className="block text-xs font-medium text-slate-700 mb-1.5"
                  >
                    Contraseña
                  </label>
                  <div className="relative">
                    <Lock className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      id="login-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full rounded-lg border border-slate-300 bg-white pl-9 pr-10 py-2.5 text-sm text-slate-900 focus:border-slate-900 focus:outline-none min-h-[44px]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Ocultar contraseña' : 'Ver contraseña'}
                      className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-slate-500 hover:text-slate-800"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 min-h-[46px] transition-colors"
                >
                  <KeyRound className="h-4 w-4" />
                  <span>Iniciar sesión</span>
                </button>
              </form>

              {/* Collapsible Demo Accounts Reference for easy role testing */}
              <div className="pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowDemoAccounts((prev) => !prev)}
                  className="w-full flex items-center justify-between text-xs font-medium text-slate-600 hover:text-slate-900 py-1"
                >
                  <span>Cuentas de demostración disponibles ({users.filter((u) => u.activo).length})</span>
                  {showDemoAccounts ? (
                    <ChevronUp className="h-4 w-4" />
                  ) : (
                    <ChevronDown className="h-4 w-4" />
                  )}
                </button>

                {showDemoAccounts && (
                  <div className="mt-3 space-y-2.5">
                    <p className="text-[11px] text-slate-500">
                      Selecciona una cuenta para autocompletar usuario y contraseña de prueba (
                      <span className="font-mono text-slate-700">Danfoss2026!</span>):
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-56 overflow-y-auto pr-1">
                      {users
                        .filter((u) => u.activo)
                        .map((u) => (
                          <button
                            key={u.id}
                            type="button"
                            onClick={() => handlePrefillDemoUser(u.username)}
                            className="rounded-lg border border-slate-200 bg-slate-50/70 hover:bg-slate-100 px-3 py-2 text-left transition-colors"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-mono text-xs font-semibold text-slate-900 truncate">
                                {u.username}
                              </span>
                              <span className="text-[11px] font-medium text-slate-600 shrink-0">
                                {ROLE_SHORT_LABELS[u.rol]}
                              </span>
                            </div>
                            <p className="text-[11px] text-slate-500 truncate mt-0.5">
                              {u.nombreCompleto}
                            </p>
                          </button>
                        ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </main>

      <footer className="border-t border-slate-200 bg-white px-6 py-3.5 text-center text-xs text-slate-500">
        Danfoss PMC · Gestión de Contratistas y Permisos de Trabajo a Riesgo
      </footer>
    </div>
  );
}
