import React, { useState } from 'react';
import {
  Bell,
  Building2,
  CheckCheck,
  ClipboardList,
  FlaskConical,
  LayoutDashboard,
  LogOut,
  Settings,
  ShieldAlert,
  UserCheck,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { SystemRole } from '../types';
import {
  ROLE_LABELS,
  ROLE_SHORT_LABELS,
  formatDateTimeEs,
} from '../utils/fileUtils';

export type NavSection = 'overview' | 'contractors' | 'permits' | 'chemicals' | 'vigilancia' | 'admin';

interface LayoutProps {
  activeNav: NavSection;
  onSelectNav: (nav: NavSection, refId?: string) => void;
  children: React.ReactNode;
}

export function Layout({ activeNav, onSelectNav, children }: LayoutProps) {
  const {
    session,
    activePermissions,
    logout,
    roleNotifications,
    alertDispatches,
    unreadCount,
    markNotificationRead,
    markAllNotificationsRead,
  } = useApp();

  const [notifDrawerOpen, setNotifDrawerOpen] = useState(false);

  // Permission-based visible navigation items
  const navItems: { id: NavSection; label: string; icon: React.ComponentType<{ className?: string }> }[] = [];

  navItems.push({ id: 'overview', label: 'Inicio', icon: LayoutDashboard });

  if (activePermissions.accesoContratistas) {
    navItems.push({
      id: 'contractors',
      label: session.rol === SystemRole.CONTRATISTA ? 'Mi Registro' : 'Contratistas',
      icon: Building2,
    });
  }

  if (activePermissions.accesoPermisos) {
    navItems.push({ id: 'permits', label: 'Permisos', icon: ClipboardList });
  }

  if (activePermissions.accesoQuimicos) {
    navItems.push({ id: 'chemicals', label: 'Químicos', icon: FlaskConical });
  }

  if (activePermissions.accesoVigilancia) {
    navItems.push({ id: 'vigilancia', label: 'Vigilancia', icon: ShieldAlert });
  }

  if (activePermissions.accesoConfiguracion) {
    navItems.push({ id: 'admin', label: 'Configuración', icon: Settings });
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col lg:flex-row">
      {/* Desktop Sidebar (256px) */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 border-r border-slate-200 bg-white sticky top-0 h-screen">
        <div className="h-16 px-5 border-b border-slate-200 flex items-center">
          <span className="text-[19px] font-bold tracking-tight text-[#ffffff] bg-[#ff0000] leading-tight">
            Danfoss PMC permisos de trabajo
          </span>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeNav === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectNav(item.id)}
                className={`w-full flex items-center gap-3 rounded-lg px-3.5 py-2.5 text-sm font-medium transition-colors min-h-[42px] whitespace-nowrap ${
                  active
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200 space-y-2.5 bg-slate-50/70">
          <div>
            <p className="text-[11px] font-medium text-slate-500">Sesión iniciada</p>
            <p className="text-xs font-semibold text-slate-900 truncate mt-0.5">
              {session.nombreUsuario}
            </p>
            <p className="text-[11px] text-slate-600 truncate">
              {ROLE_LABELS[session.rol]}
              {session.username ? ` · @${session.username}` : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={logout}
            className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-800 hover:bg-slate-100 min-h-[38px]"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Cerrar sesión</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar Contract (3 clean zones) */}
        <header className="sticky top-0 z-30 h-14 lg:h-16 border-b border-slate-200 bg-white/95 backdrop-blur-xs px-4 lg:px-8 flex items-center justify-between gap-4">
          {/* Zone 1: Brand on mobile / Section title on desktop */}
          <div className="flex items-center gap-3 min-w-0">
            <span className="lg:hidden text-sm font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
              Danfoss PMC
            </span>
            <span className="hidden lg:inline text-sm font-medium text-slate-600 truncate">
              Permisos de Trabajo a Riesgo
            </span>
          </div>

          {/* Zone 2 & 3: Active User + Notifications + Logout */}
          <div className="flex items-center gap-2.5 shrink-0">
            <div className="hidden sm:flex items-center gap-2 text-xs text-slate-700 pr-1">
              <UserCheck className="h-4 w-4 text-slate-500 shrink-0" aria-hidden="true" />
              <span className="font-medium text-slate-900 max-w-[160px] truncate">
                {session.nombreUsuario}
              </span>
              <span className="text-slate-400" aria-hidden="true">·</span>
              <span className="text-slate-600 whitespace-nowrap">
                {ROLE_SHORT_LABELS[session.rol]}
              </span>
            </div>

            <button
              type="button"
              onClick={() => setNotifDrawerOpen(true)}
              aria-label="Abrir notificaciones"
              className="relative inline-flex items-center justify-center rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50 min-h-[38px] min-w-[40px]"
            >
              <Bell className="h-4 w-4" />
              {unreadCount > 0 && (
                <span className="ml-1.5 font-mono text-[11px] font-semibold text-red-700 tabular-nums">
                  {unreadCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={logout}
              aria-label="Cerrar sesión"
              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50 min-h-[38px] whitespace-nowrap shrink-0"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden md:inline">Cerrar sesión</span>
            </button>
          </div>
        </header>

        {/* Main Viewport */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 pb-24 lg:pb-10 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar (height 56px, well within <=15% sticky cap) */}
      <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-30 h-14 border-t border-slate-200 bg-white/95 backdrop-blur-xs flex items-center justify-around px-1">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activeNav === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectNav(item.id)}
              className={`flex flex-col items-center justify-center flex-1 h-full min-w-[44px] transition-colors ${
                active ? 'text-slate-900 font-semibold' : 'text-slate-500'
              }`}
            >
              <Icon className="h-5 w-5" />
              <span className="text-[10px] mt-0.5 truncate max-w-[72px]">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Notifications Drawer */}
      {notifDrawerOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-slate-900/50 backdrop-blur-xs"
          onClick={() => setNotifDrawerOpen(false)}
        >
          <div
            className="w-full max-w-md h-full bg-white border-l border-slate-200 shadow-2xl flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <div>
                <h3 className="text-base font-semibold text-slate-900">Notificaciones</h3>
                <p className="text-xs text-slate-500">
                  Avisos automáticos para {ROLE_SHORT_LABELS[session.rol]}
                </p>
              </div>
              <div className="flex items-center gap-1">
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={markAllNotificationsRead}
                    className="inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
                  >
                    <CheckCheck className="h-3.5 w-3.5" />
                    <span>Marcar leídas</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setNotifDrawerOpen(false)}
                  className="p-2 text-slate-500 hover:bg-slate-100 rounded-lg min-h-[40px] min-w-[40px]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-slate-200">
              {roleNotifications.length === 0 ? (
                <div className="p-10 text-center text-sm text-slate-500">
                  No tienes notificaciones pendientes.
                </div>
              ) : (
                roleNotifications.map((n) => {
                  const isRead = n.leidaPorRoles.includes(session.rol);
                  const linkedDispatchesCount = alertDispatches.filter(
                    (d) => d.referenciaId === n.referenciaId && d.referenciaTipo === n.referenciaTipo
                  ).length;
                  return (
                    <button
                      key={n.id}
                      type="button"
                      onClick={() => {
                        markNotificationRead(n.id);
                        setNotifDrawerOpen(false);
                        if (n.referenciaTipo === 'contractor') {
                          onSelectNav('contractors', n.referenciaId);
                        } else if (n.referenciaTipo === 'chemical') {
                          onSelectNav('chemicals', n.referenciaId);
                        } else if (session.rol === SystemRole.VIGILANCIA) {
                          onSelectNav('vigilancia', n.referenciaId);
                        } else {
                          onSelectNav('permits', n.referenciaId);
                        }
                      }}
                      className={`w-full text-left px-5 py-4 hover:bg-slate-50 transition-colors space-y-1 ${
                        isRead ? 'bg-white' : 'bg-slate-50/90'
                      }`}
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
                          {!isRead ? '• ' : ''}
                          {n.titulo}
                        </span>
                        <span className="text-[11px] font-mono text-slate-400 tabular-nums shrink-0">
                          {formatDateTimeEs(n.fecha)}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 leading-relaxed">{n.mensaje}</p>
                      {linkedDispatchesCount > 0 && (
                        <p className="text-[11px] text-slate-400">
                          Correo / Mensajería: {linkedDispatchesCount} alerta(s) registrada(s)
                        </p>
                      )}
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
