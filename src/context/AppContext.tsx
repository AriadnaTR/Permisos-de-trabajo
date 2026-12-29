import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import {
  AlertDispatchRecord,
  AlertDispatchStatus,
  AlertEventKey,
  AppNotification,
  AttachmentFile,
  AuditLogEntry,
  ChemicalRequest,
  ChemicalStatus,
  ClosureStageKey,
  ContractorInvite,
  ContractorProfile,
  ContractorStatus,
  DemoUserSession,
  MedicalValidationData,
  NotificationAlertsConfig,
  PermitApprovalDecision,
  PermitStatus,
  SystemConfig,
  SystemRole,
  UserAccount,
  UserPermissions,
  WorkPermit,
} from '../types';
import {
  DEFAULT_CONFIG,
  SEED_CHEMICALS,
  SEED_CONTRACTORS,
  SEED_INVITES,
  SEED_NOTIFICATIONS,
  SEED_PERMITS,
  SEED_USERS,
} from '../data/seedData';
import {
  generateInviteToken,
  generateSalt,
  hashPasswordWithSalt,
  verifyPasswordWithSalt,
} from '../utils/authUtils';
import {
  ROLE_LABELS,
  generateId,
  getClosureRequirementsStatus,
  getContractorExpirationStatus,
  getDefaultPermissionsForRole,
  getEffectivePermissions,
  isSecurityEquivalentRole,
  requiresMedicalValidation,
} from '../utils/fileUtils';

import {
  DEFAULT_ALERTS_CONFIG,
  createAlertDispatches,
  normalizeAlertsConfig,
} from '../utils/alertUtils';

const STORAGE_KEY = 'vigiapro_enterprise_state_v1';

interface PersistedState {
  contractors: ContractorProfile[];
  permits: WorkPermit[];
  chemicals: ChemicalRequest[];
  notifications: AppNotification[];
  alertDispatches: AlertDispatchRecord[];
  config: SystemConfig;
  users: UserAccount[];
  invites: ContractorInvite[];
  session: DemoUserSession | null;
}

const GUEST_SESSION_FALLBACK: DemoUserSession = {
  rol: SystemRole.CONTRATISTA,
  nombreUsuario: 'Invitado',
};

const DEFAULT_USERS_BY_ROLE: Record<SystemRole, DemoUserSession> = {
  [SystemRole.CONTRATISTA]: {
    rol: SystemRole.CONTRATISTA,
    nombreUsuario: 'Carlos Eduardo Ramírez Vega',
    contratistaId: 'ctr_altura_mx',
  },
  [SystemRole.VALIDADOR_1]: {
    rol: SystemRole.VALIDADOR_1,
    nombreUsuario: 'Lic. Mariana Ortega',
  },
  [SystemRole.VALIDADOR_2]: {
    rol: SystemRole.VALIDADOR_2,
    nombreUsuario: 'Ing. Diego Navarro',
  },
  [SystemRole.SUPERVISOR]: {
    rol: SystemRole.SUPERVISOR,
    nombreUsuario: 'Ing. Roberto Mendoza',
    supervisorNombre: 'Ing. Roberto Mendoza',
  },
  [SystemRole.FACILITIES]: {
    rol: SystemRole.FACILITIES,
    nombreUsuario: 'Ing. Arturo Solís',
  },
  [SystemRole.SEGURIDAD]: {
    rol: SystemRole.SEGURIDAD,
    nombreUsuario: 'Ing. Patricia León',
  },
  [SystemRole.SERVICIO_MEDICO]: {
    rol: SystemRole.SERVICIO_MEDICO,
    nombreUsuario: 'Dra. Carmen Salinas',
  },
  [SystemRole.VIGILANCIA]: {
    rol: SystemRole.VIGILANCIA,
    nombreUsuario: 'Oficial Marcos Aguilar',
  },
  [SystemRole.ADMIN]: {
    rol: SystemRole.ADMIN,
    nombreUsuario: 'Dir. Alejandra Vázquez',
  },
};

function loadInitialState(): PersistedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedState>;
      if (parsed && Array.isArray(parsed.contractors) && Array.isArray(parsed.permits)) {
        const existingRisks = parsed.config?.catalogoRiesgos || DEFAULT_CONFIG.catalogoRiesgos;
        const requiredRisks = [
          'Energía viva (trabajo energizado)',
          'Energía parcial / Bloqueo LOTO',
        ];
        const mergedRisks = [...existingRisks];
        requiredRisks.forEach((rk) => {
          if (!mergedRisks.includes(rk)) mergedRisks.push(rk);
        });
        const migratedThreshold =
          parsed.config?.alertaVencimientoMinutos === 30
            ? 15
            : parsed.config?.alertaVencimientoMinutos ?? DEFAULT_CONFIG.alertaVencimientoMinutos;

        const hasUsers = Array.isArray(parsed.users) && parsed.users.length > 0;
        let migratedUsers = hasUsers ? [...parsed.users!] : [...SEED_USERS];
        const medSeedUser = SEED_USERS.find((u) => u.rol === SystemRole.SERVICIO_MEDICO);
        if (medSeedUser && !migratedUsers.some((u) => u.rol === SystemRole.SERVICIO_MEDICO)) {
          migratedUsers.push(medSeedUser);
        }
        const seg2SeedUser = SEED_USERS.find((u) => u.id === 'usr_seg2');
        if (
          seg2SeedUser &&
          !migratedUsers.some(
            (u) => u.id === seg2SeedUser.id || u.username.toLowerCase() === seg2SeedUser.username.toLowerCase()
          )
        ) {
          migratedUsers.push(seg2SeedUser);
        }

        const migratedContractors = parsed.contractors.map((c) => {
          const seedMatch = SEED_CONTRACTORS.find((sc) => sc.id === c.id);
          return {
            ...c,
            trabajadores: Array.isArray(c.trabajadores)
              ? c.trabajadores
              : seedMatch?.trabajadores || [],
            imss: {
              ...c.imss,
              fechaVigenciaSua: c.imss?.fechaVigenciaSua ?? seedMatch?.imss?.fechaVigenciaSua,
              suaArchivo: c.imss?.suaArchivo ?? seedMatch?.imss?.suaArchivo,
            },
          };
        });

        const migratedPermits = parsed.permits.map((p) => {
          const needsMed = requiresMedicalValidation(p.riesgosAplican || []);
          if (!needsMed || p.aprobaciones?.servicioMedico) return p;
          const seedMatch = SEED_PERMITS.find((sp) => sp.id === p.id);
          if (seedMatch?.aprobaciones?.servicioMedico) {
            return {
              ...p,
              aprobaciones: {
                ...p.aprobaciones,
                servicioMedico: seedMatch.aprobaciones.servicioMedico,
              },
              validacionMedica: p.validacionMedica ?? seedMatch.validacionMedica,
            };
          }
          const alreadyAuthorized =
            p.estado === PermitStatus.AUTORIZADO ||
            p.estado === PermitStatus.EN_EJECUCION ||
            p.estado === PermitStatus.CERRADO;
          return {
            ...p,
            aprobaciones: {
              ...p.aprobaciones,
              servicioMedico: alreadyAuthorized
                ? {
                    decision: 'Aprobado' as PermitApprovalDecision,
                    aprobadorNombre: 'Dra. Carmen Salinas (Servicio Médico)',
                    fecha: p.updatedAt,
                    comentario: 'Validación médica (presión arterial) verificada.',
                  }
                : { decision: 'Pendiente' as PermitApprovalDecision },
            },
          };
        });

        const hasChemicals = Array.isArray(parsed.chemicals);
        const migratedChemicals = hasChemicals ? parsed.chemicals! : SEED_CHEMICALS;

        const hasInvites = Array.isArray(parsed.invites);
        const migratedSession =
          hasUsers && parsed.session && parsed.session.userId ? parsed.session : null;

        return {
          contractors: migratedContractors,
          permits: migratedPermits,
          chemicals: migratedChemicals,
          notifications: Array.isArray(parsed.notifications) ? parsed.notifications : SEED_NOTIFICATIONS,
          alertDispatches: Array.isArray(parsed.alertDispatches) ? parsed.alertDispatches : [],
          users: migratedUsers,
          invites: hasInvites ? parsed.invites! : SEED_INVITES,
          session: migratedSession,
          config: {
            ...DEFAULT_CONFIG,
            ...parsed.config,
            alertaVencimientoMinutos: migratedThreshold,
            catalogoRiesgos: mergedRisks,
            alertasConfig: normalizeAlertsConfig(parsed.config?.alertasConfig),
          },
        };
      }
    }
  } catch {
    // Fallback to seed data
  }
  return {
    contractors: SEED_CONTRACTORS,
    permits: SEED_PERMITS,
    chemicals: SEED_CHEMICALS,
    notifications: SEED_NOTIFICATIONS,
    alertDispatches: [],
    config: {
      ...DEFAULT_CONFIG,
      alertasConfig: DEFAULT_ALERTS_CONFIG,
    },
    users: SEED_USERS,
    invites: SEED_INVITES,
    session: null,
  };
}

export type ChemicalDraftInput = Omit<
  ChemicalRequest,
  'id' | 'folio' | 'estado' | 'aprobaciones' | 'bitacora' | 'createdAt' | 'updatedAt'
> & { id?: string };

interface AppContextValue {
  contractors: ContractorProfile[];
  permits: WorkPermit[];
  chemicals: ChemicalRequest[];
  notifications: AppNotification[];
  config: SystemConfig;
  users: UserAccount[];
  invites: ContractorInvite[];
  isAuthenticated: boolean;
  session: DemoUserSession;
  activePermissions: UserPermissions;
  visibleContractors: ContractorProfile[];
  visiblePermits: WorkPermit[];
  visibleChemicals: ChemicalRequest[];
  roleNotifications: AppNotification[];
  unreadCount: number;
  activeContractorProfile: ContractorProfile | undefined;
  login: (
    username: string,
    password: string
  ) => { ok: boolean; error?: string; session?: DemoUserSession };
  logout: () => void;
  createUserAccount: (input: {
    username: string;
    nombreCompleto: string;
    email?: string;
    telefono?: string;
    rol: SystemRole;
    password: string;
    contratistaId?: string;
    supervisorNombre?: string;
    permisos?: UserPermissions;
  }) => { ok: boolean; error?: string; user?: UserAccount };
  updateUserDetails: (
    userId: string,
    input: {
      username: string;
      nombreCompleto: string;
      email?: string;
      telefono?: string;
      supervisorNombre?: string;
    }
  ) => { ok: boolean; error?: string };
  updateUserPermissions: (
    userId: string,
    rol: SystemRole,
    permisos: UserPermissions,
    supervisorNombre?: string
  ) => { ok: boolean; error?: string };
  toggleUserActive: (userId: string) => void;
  resetUserPassword: (userId: string, newPassword: string) => { ok: boolean; error?: string };
  alertDispatches: AlertDispatchRecord[];
  updateAlertsConfig: (next: NotificationAlertsConfig) => void;
  updateAlertDispatchStatus: (
    id: string,
    estado: AlertDispatchStatus,
    detalleError?: string
  ) => void;
  triggerTestAlert: (evento: AlertEventKey) => number;
  clearAlertDispatches: () => void;
  createContractorInvite: (input: {
    empresaSugerida?: string;
    emailDestino?: string;
    notaContacto?: string;
    diasVigencia: number;
  }) => ContractorInvite;
  revokeContractorInvite: (inviteId: string) => void;
  registerContractorWithInvite: (input: {
    token: string;
    username: string;
    password: string;
    contractorData: Omit<
      ContractorProfile,
      'id' | 'estado' | 'validacion1' | 'validacion2' | 'bitacora' | 'updatedAt'
    >;
    submitForValidation: boolean;
  }) => { ok: boolean; error?: string; contractor?: ContractorProfile };
  switchRole: (role: SystemRole, customContractorId?: string, customSupervisorName?: string) => void;
  saveContractor: (
    data: Omit<ContractorProfile, 'id' | 'estado' | 'validacion1' | 'validacion2' | 'bitacora' | 'updatedAt'> & { id?: string },
    submitForValidation: boolean
  ) => ContractorProfile;
  validateContractor: (
    contractorId: string,
    validatorSlot: 1 | 2,
    decision: 'Aprobado' | 'Rechazado',
    comentario: string
  ) => void;
  createOrUpdatePermit: (
    permitInput: Partial<WorkPermit> & {
      contratistaId: string;
      area: string;
      lugarEspecifico: string;
      fechaInicio: string;
      fechaFinEstimada: string;
      duracionTexto: string;
      supervisorNombre: string;
      descripcionGeneral: string;
      descripcionDetallada: string;
      procedimientoPasos: string[];
      equiposHerramientas: string;
      riesgosAplican: string[];
      controlesSeguridad: string;
      eppRequerido: string[];
      eppAdicional: string;
      personalParticipante: WorkPermit['personalParticipante'];
      documentosAdicionales: string[];
      archivosAdjuntos: AttachmentFile[];
    },
    submitForReview: boolean
  ) => WorkPermit;
  reviewPermit: (
    permitId: string,
    stage: 'supervisor' | 'facilities' | 'seguridad' | 'servicioMedico',
    decision: Exclude<PermitApprovalDecision, 'Pendiente'>,
    comentario: string,
    adjuntos?: AttachmentFile[],
    validacionMedica?: MedicalValidationData
  ) => void;
  savePermitMedicalChecks: (permitId: string, validacionMedica: MedicalValidationData) => void;
  addPermitComment: (permitId: string, comentario: string, adjuntos?: AttachmentFile[]) => void;
  startPermitExecution: (permitId: string, horaRealInicio: string) => void;
  requestActivityReview: (permitId: string, instrucciones?: string) => void;
  submitActivityReviewPhoto: (
    permitId: string,
    foto: AttachmentFile,
    observaciones?: string
  ) => void;
  uploadCleanAreaPhoto: (
    permitId: string,
    foto: AttachmentFile,
    observaciones?: string
  ) => void;
  approvePermitClosure: (
    permitId: string,
    stage: ClosureStageKey,
    comentario: string,
    evidencias?: AttachmentFile[],
    horaRealCierre?: string
  ) => void;
  closePermitExecution: (
    permitId: string,
    horaRealCierre: string,
    observaciones: string,
    evidencias: AttachmentFile[]
  ) => void;
  createOrUpdateChemical: (
    chemicalInput: ChemicalDraftInput,
    submitForReview: boolean
  ) => ChemicalRequest;
  reviewChemical: (
    chemicalId: string,
    stage: 'seguridad' | 'servicioMedico',
    decision: Exclude<PermitApprovalDecision, 'Pendiente'>,
    comentario: string,
    adjuntos?: AttachmentFile[]
  ) => void;
  updateConfig: (next: SystemConfig) => void;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  resetDemoData: () => void;
}

const AppContext = createContext<AppContextValue | undefined>(undefined);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<PersistedState>(() => loadInitialState());

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {
      console.error('Error al guardar estado en localStorage:', e);
    }
  }, [state]);

  const { contractors, permits, chemicals, notifications, config, users, invites } = state;
  const isAuthenticated = Boolean(state.session);
  const session = state.session ?? GUEST_SESSION_FALLBACK;

  const activeContractorProfile = useMemo(() => {
    if (!state.session || session.rol !== SystemRole.CONTRATISTA) return undefined;
    return contractors.find((c) => c.id === session.contratistaId) || contractors[0];
  }, [contractors, session, state.session]);

  const visibleContractors = useMemo(() => {
    if (!state.session) return [];
    if (session.rol === SystemRole.CONTRATISTA) {
      return contractors.filter((c) => c.id === session.contratistaId);
    }
    return contractors;
  }, [contractors, session, state.session]);

  const activePermissions = useMemo<UserPermissions>(() => {
    const matchedUser = state.session?.userId
      ? users.find((u) => u.id === state.session?.userId)
      : undefined;
    return getEffectivePermissions(
      session.rol,
      matchedUser?.permisos ?? state.session?.permisos
    );
  }, [users, state.session, session.rol]);

  const visiblePermits = useMemo(() => {
    if (!state.session) return [];
    if (session.rol === SystemRole.ADMIN) return permits;

    const hasGlobalPermitReview =
      activePermissions.aprobarPermisoSeguridad ||
      activePermissions.aprobarPermisoFacilities ||
      activePermissions.verDc3EnPermiso ||
      activePermissions.validarContratista1 ||
      activePermissions.validarContratista2;

    if (session.rol === SystemRole.CONTRATISTA) {
      if (hasGlobalPermitReview) return permits.filter((p) => p.estado !== PermitStatus.BORRADOR);
      return permits.filter((p) => p.contratistaId === session.contratistaId);
    }

    if (hasGlobalPermitReview) {
      return permits.filter((p) => p.estado !== PermitStatus.BORRADOR);
    }

    if (activePermissions.operarVigilancia || (activePermissions.accesoVigilancia && !activePermissions.aprobarPermisoSupervisor && !activePermissions.aprobarPermisoServicioMedico)) {
      return permits.filter(
        (p) =>
          p.estado === PermitStatus.AUTORIZADO ||
          p.estado === PermitStatus.EN_EJECUCION ||
          p.estado === PermitStatus.CERRADO
      );
    }

    if (session.rol === SystemRole.SUPERVISOR) {
      return permits.filter(
        (p) =>
          p.supervisorNombre.toLowerCase().trim() ===
          (session.supervisorNombre || session.nombreUsuario).toLowerCase().trim()
      );
    }

    if (activePermissions.aprobarPermisoServicioMedico) {
      return permits.filter(
        (p) =>
          p.estado !== PermitStatus.BORRADOR &&
          requiresMedicalValidation(p.riesgosAplican || [])
      );
    }

    return permits.filter((p) => p.estado !== PermitStatus.BORRADOR);
  }, [permits, session, state.session, activePermissions]);

  const visibleChemicals = useMemo(() => {
    if (!state.session) return [];
    if (
      activePermissions.aprobarQuimicoSeguridad ||
      activePermissions.aprobarQuimicoServicioMedico ||
      session.rol === SystemRole.ADMIN
    ) {
      return session.rol === SystemRole.ADMIN
        ? chemicals
        : chemicals.filter((ch) => ch.estado !== ChemicalStatus.BORRADOR);
    }
    if (session.rol === SystemRole.CONTRATISTA) {
      return chemicals.filter(
        (ch) =>
          ch.contratistaId === session.contratistaId ||
          ch.solicitanteNombre.toLowerCase() === session.nombreUsuario.toLowerCase()
      );
    }
    if (isSecurityEquivalentRole(session.rol) || session.rol === SystemRole.SERVICIO_MEDICO) {
      return chemicals.filter((ch) => ch.estado !== ChemicalStatus.BORRADOR);
    }
    return chemicals;
  }, [chemicals, session, state.session, activePermissions]);

  const roleNotifications = useMemo(() => {
    if (!state.session) return [];
    return notifications.filter((n) => {
      const directMatch = n.rolesDestino.includes(session.rol);
      const equivalentSecurityMatch =
        isSecurityEquivalentRole(session.rol) &&
        (n.rolesDestino.includes(SystemRole.SEGURIDAD) ||
          n.rolesDestino.includes(SystemRole.VALIDADOR_2));
      const patrimonialPermitMatch =
        session.rol === SystemRole.VALIDADOR_1 &&
        n.referenciaTipo === 'permit' &&
        (n.rolesDestino.includes(SystemRole.SEGURIDAD) ||
          n.rolesDestino.includes(SystemRole.VALIDADOR_2));
      const customPermitMatch =
        n.referenciaTipo === 'permit' &&
        ((activePermissions.aprobarPermisoSeguridad &&
          (n.rolesDestino.includes(SystemRole.SEGURIDAD) ||
            n.rolesDestino.includes(SystemRole.VALIDADOR_2))) ||
          (activePermissions.aprobarPermisoFacilities &&
            n.rolesDestino.includes(SystemRole.FACILITIES)) ||
          (activePermissions.aprobarPermisoServicioMedico &&
            n.rolesDestino.includes(SystemRole.SERVICIO_MEDICO)) ||
          (activePermissions.operarVigilancia &&
            n.rolesDestino.includes(SystemRole.VIGILANCIA)));
      const customContractorMatch =
        n.referenciaTipo === 'contractor' &&
        ((activePermissions.validarContratista1 &&
          n.rolesDestino.includes(SystemRole.VALIDADOR_1)) ||
          (activePermissions.validarContratista2 &&
            (n.rolesDestino.includes(SystemRole.VALIDADOR_2) ||
              n.rolesDestino.includes(SystemRole.SEGURIDAD))));
      const customChemicalMatch =
        n.referenciaTipo === 'chemical' &&
        ((activePermissions.aprobarQuimicoSeguridad &&
          (n.rolesDestino.includes(SystemRole.SEGURIDAD) ||
            n.rolesDestino.includes(SystemRole.VALIDADOR_2))) ||
          (activePermissions.aprobarQuimicoServicioMedico &&
            n.rolesDestino.includes(SystemRole.SERVICIO_MEDICO)));

      if (
        !directMatch &&
        !equivalentSecurityMatch &&
        !patrimonialPermitMatch &&
        !customPermitMatch &&
        !customContractorMatch &&
        !customChemicalMatch
      ) {
        return false;
      }
      if (session.rol === SystemRole.CONTRATISTA && n.contratistaIdDestino) {
        return n.contratistaIdDestino === session.contratistaId;
      }
      if (session.rol === SystemRole.SUPERVISOR && n.supervisorNombreDestino && !customPermitMatch) {
        return (
          n.supervisorNombreDestino.toLowerCase().trim() ===
          (session.supervisorNombre || session.nombreUsuario).toLowerCase().trim()
        );
      }
      return true;
    });
  }, [notifications, session, state.session, activePermissions]);

  const unreadCount = useMemo(
    () => roleNotifications.filter((n) => !n.leidaPorRoles.includes(session.rol)).length,
    [roleNotifications, session.rol]
  );

  const login: AppContextValue['login'] = (usernameInput, passwordInput) => {
    const cleanUser = usernameInput.trim().toLowerCase();
    if (!cleanUser || !passwordInput) {
      return { ok: false, error: 'Ingresa tu usuario y contraseña.' };
    }
    const found = users.find(
      (u) =>
        u.username.toLowerCase() === cleanUser ||
        (u.email && u.email.toLowerCase() === cleanUser)
    );
    if (!found) {
      return { ok: false, error: 'Usuario o contraseña incorrectos.' };
    }
    if (!found.activo) {
      return {
        ok: false,
        error: 'Tu cuenta está desactivada. Contacta al Administrador de Danfoss PMC.',
      };
    }
    const isValid = verifyPasswordWithSalt(passwordInput, found.passwordSalt, found.passwordHash);
    if (!isValid) {
      return { ok: false, error: 'Usuario o contraseña incorrectos.' };
    }

    const nextSession: DemoUserSession = {
      userId: found.id,
      username: found.username,
      rol: found.rol,
      nombreUsuario: found.nombreCompleto,
      contratistaId: found.contratistaId,
      supervisorNombre: found.supervisorNombre,
      permisos: getEffectivePermissions(found.rol, found.permisos),
    };

    setState((prev) => ({ ...prev, session: nextSession }));
    return { ok: true, session: nextSession };
  };

  const logout = () => {
    setState((prev) => ({ ...prev, session: null }));
  };

  const createUserAccount: AppContextValue['createUserAccount'] = (input) => {
    const cleanUsername = input.username.trim().toLowerCase();
    if (!cleanUsername || cleanUsername.length < 3) {
      return { ok: false, error: 'El nombre de usuario debe tener al menos 3 caracteres.' };
    }
    if (!input.nombreCompleto.trim()) {
      return { ok: false, error: 'Ingresa el nombre completo del usuario.' };
    }
    if (!input.password || input.password.length < 6) {
      return { ok: false, error: 'La contraseña debe tener al menos 6 caracteres.' };
    }
    if (users.some((u) => u.username.toLowerCase() === cleanUsername)) {
      return { ok: false, error: `El usuario "${cleanUsername}" ya existe.` };
    }

    const salt = generateSalt();
    const resolvedPermissions = input.permisos
      ? getEffectivePermissions(input.rol, input.permisos)
      : getDefaultPermissionsForRole(input.rol);

    const newUser: UserAccount = {
      id: generateId('usr'),
      username: cleanUsername,
      nombreCompleto: input.nombreCompleto.trim(),
      email: input.email?.trim() || undefined,
      rol: input.rol,
      contratistaId: input.contratistaId,
      telefono: input.telefono?.trim() || undefined,
      supervisorNombre:
        input.rol === SystemRole.SUPERVISOR || resolvedPermissions.aprobarPermisoSupervisor
          ? input.supervisorNombre?.trim() || input.nombreCompleto.trim()
          : undefined,
      permisos: resolvedPermissions,
      passwordSalt: salt,
      passwordHash: hashPasswordWithSalt(input.password, salt),
      passwordUpdatedAt: new Date().toISOString(),
      activo: true,
      createdAt: new Date().toISOString(),
    };

    setState((prev) => ({
      ...prev,
      users: [newUser, ...prev.users],
    }));

    return { ok: true, user: newUser };
  };

  const updateUserDetails: AppContextValue['updateUserDetails'] = (userId, input) => {
    const cleanUsername = input.username.trim().toLowerCase();
    if (!cleanUsername || cleanUsername.length < 3) {
      return { ok: false, error: 'El nombre de usuario debe tener al menos 3 caracteres.' };
    }
    if (!input.nombreCompleto.trim()) {
      return { ok: false, error: 'Ingresa el nombre completo del usuario.' };
    }
    if (users.some((u) => u.id !== userId && u.username.toLowerCase() === cleanUsername)) {
      return { ok: false, error: `El usuario "${cleanUsername}" ya está en uso por otra cuenta.` };
    }

    setState((prev) => ({
      ...prev,
      users: prev.users.map((u) =>
        u.id === userId
          ? {
              ...u,
              username: cleanUsername,
              nombreCompleto: input.nombreCompleto.trim(),
              email: input.email?.trim() || undefined,
              telefono: input.telefono?.trim() || undefined,
              supervisorNombre:
                u.rol === SystemRole.SUPERVISOR
                  ? input.supervisorNombre?.trim() || input.nombreCompleto.trim()
                  : input.supervisorNombre?.trim() || u.supervisorNombre,
            }
          : u
      ),
      session:
        prev.session?.userId === userId
          ? {
              ...prev.session,
              username: cleanUsername,
              nombreUsuario: input.nombreCompleto.trim(),
              supervisorNombre:
                prev.session.rol === SystemRole.SUPERVISOR
                  ? input.supervisorNombre?.trim() || input.nombreCompleto.trim()
                  : input.supervisorNombre?.trim() || prev.session.supervisorNombre,
            }
          : prev.session,
    }));

    return { ok: true };
  };

  const updateUserPermissions: AppContextValue['updateUserPermissions'] = (
    userId,
    rol,
    permisos,
    supervisorNombre
  ) => {
    const target = users.find((u) => u.id === userId);
    if (!target) {
      return { ok: false, error: 'No se encontró la cuenta seleccionada.' };
    }
    if (userId === state.session?.userId && !permisos.accesoConfiguracion) {
      return {
        ok: false,
        error: 'No puedes quitarte el acceso a Configuración en tu propia sesión activa.',
      };
    }

    const resolved = getEffectivePermissions(rol, permisos);
    const nextSupervisorNombre =
      rol === SystemRole.SUPERVISOR || resolved.aprobarPermisoSupervisor
        ? supervisorNombre?.trim() || target.supervisorNombre || target.nombreCompleto
        : target.supervisorNombre;

    setState((prev) => ({
      ...prev,
      users: prev.users.map((u) =>
        u.id === userId
          ? {
              ...u,
              rol,
              permisos: resolved,
              supervisorNombre: nextSupervisorNombre,
            }
          : u
      ),
      session:
        prev.session?.userId === userId
          ? {
              ...prev.session,
              rol,
              permisos: resolved,
              supervisorNombre: nextSupervisorNombre,
            }
          : prev.session,
    }));

    return { ok: true };
  };

  const toggleUserActive: AppContextValue['toggleUserActive'] = (userId) => {
    setState((prev) => ({
      ...prev,
      users: prev.users.map((u) =>
        u.id === userId && u.id !== prev.session?.userId ? { ...u, activo: !u.activo } : u
      ),
    }));
  };

  const resetUserPassword: AppContextValue['resetUserPassword'] = (userId, newPassword) => {
    if (!newPassword || newPassword.length < 6) {
      return { ok: false, error: 'La contraseña debe tener al menos 6 caracteres.' };
    }
    const salt = generateSalt();
    const hash = hashPasswordWithSalt(newPassword, salt);
    const nowIso = new Date().toISOString();
    setState((prev) => ({
      ...prev,
      users: prev.users.map((u) =>
        u.id === userId
          ? { ...u, passwordSalt: salt, passwordHash: hash, passwordUpdatedAt: nowIso }
          : u
      ),
    }));
    return { ok: true };
  };

  const updateAlertsConfig: AppContextValue['updateAlertsConfig'] = (next) => {
    setState((prev) => ({
      ...prev,
      config: {
        ...prev.config,
        alertasConfig: normalizeAlertsConfig(next),
      },
    }));
  };

  const updateAlertDispatchStatus: AppContextValue['updateAlertDispatchStatus'] = (
    id,
    estado,
    detalleError
  ) => {
    setState((prev) => ({
      ...prev,
      alertDispatches: prev.alertDispatches.map((d) =>
        d.id === id ? { ...d, estado, detalleError } : d
      ),
    }));
  };

  const triggerTestAlert: AppContextValue['triggerTestAlert'] = (evento) => {
    const sampleData: Record<
      AlertEventKey,
      {
        roles: SystemRole[];
        asunto: string;
        mensaje: string;
        refTipo: 'contractor' | 'permit';
      }
    > = {
      contratista_aprobado: {
        roles: [
          SystemRole.CONTRATISTA,
          SystemRole.ADMIN,
          SystemRole.SEGURIDAD,
          SystemRole.VALIDADOR_2,
          SystemRole.VALIDADOR_1,
        ],
        asunto: '[PRUEBA] Contratista Autorizado — Danfoss PMC',
        mensaje:
          'Prueba de alerta automática: la empresa contratista fue aprobada por Validador 1 (Seguridad Patrimonial) y Validador 2 (Seguridad). Ya puede solicitar permisos de trabajo.',
        refTipo: 'contractor',
      },
      permiso_requiere_autorizacion: {
        roles: [
          SystemRole.SUPERVISOR,
          SystemRole.FACILITIES,
          SystemRole.SEGURIDAD,
          SystemRole.VALIDADOR_2,
          SystemRole.VALIDADOR_1,
          SystemRole.SERVICIO_MEDICO,
          SystemRole.ADMIN,
        ],
        asunto: '[PRUEBA] Permiso requiere autorización — Danfoss PMC',
        mensaje:
          'Prueba de alerta automática: hay un permiso de trabajo pendiente de revisión y firma en el portal Danfoss PMC permisos de trabajo.',
        refTipo: 'permit',
      },
      vigilancia_cierre_actividad: {
        roles: [SystemRole.VIGILANCIA, SystemRole.SUPERVISOR, SystemRole.ADMIN],
        asunto: '[PRUEBA] Cierre pendiente en Vigilancia — Danfoss PMC',
        mensaje:
          'Prueba de alerta automática: la actividad ha alcanzado su ventana de cierre o cuenta con las fotos requeridas. Vigilancia debe registrar el cierre en caseta.',
        refTipo: 'permit',
      },
    };

    const meta = sampleData[evento];
    const generated = createAlertDispatches({
      alertsConfig: state.config.alertasConfig,
      users: state.users,
      evento,
      rolesDestino: meta.roles,
      asunto: meta.asunto,
      mensaje: meta.mensaje,
      referenciaTipo: meta.refTipo,
      referenciaId: 'prueba_manual',
    });

    if (generated.length > 0) {
      setState((prev) => ({
        ...prev,
        alertDispatches: [...generated, ...prev.alertDispatches].slice(0, 150),
      }));
    }

    return generated.length;
  };

  const clearAlertDispatches: AppContextValue['clearAlertDispatches'] = () => {
    setState((prev) => ({ ...prev, alertDispatches: [] }));
  };

  const createContractorInvite: AppContextValue['createContractorInvite'] = (input) => {
    const nowMs = Date.now();
    const invite: ContractorInvite = {
      id: generateId('inv'),
      token: generateInviteToken(),
      creadoPorNombre: session.nombreUsuario,
      creadoPorRol: session.rol,
      empresaSugerida: input.empresaSugerida?.trim() || undefined,
      emailDestino: input.emailDestino?.trim() || undefined,
      notaContacto: input.notaContacto?.trim() || undefined,
      fechaCreacion: new Date(nowMs).toISOString(),
      fechaExpiracion: new Date(nowMs + Math.max(1, input.diasVigencia) * 86400000).toISOString(),
      estado: 'Activo',
    };

    setState((prev) => ({
      ...prev,
      invites: [invite, ...prev.invites],
    }));

    return invite;
  };

  const revokeContractorInvite: AppContextValue['revokeContractorInvite'] = (inviteId) => {
    setState((prev) => ({
      ...prev,
      invites: prev.invites.map((inv) =>
        inv.id === inviteId && inv.estado === 'Activo' ? { ...inv, estado: 'Revocado' } : inv
      ),
    }));
  };

  const registerContractorWithInvite: AppContextValue['registerContractorWithInvite'] = ({
    token,
    username,
    password,
    contractorData,
    submitForValidation,
  }) => {
    const cleanUsername = username.trim().toLowerCase();
    if (!cleanUsername || cleanUsername.length < 3) {
      return { ok: false, error: 'El usuario debe tener al menos 3 caracteres.' };
    }
    if (!password || password.length < 6) {
      return { ok: false, error: 'La contraseña debe tener al menos 6 caracteres.' };
    }
    if (users.some((u) => u.username.toLowerCase() === cleanUsername)) {
      return {
        ok: false,
        error: `El usuario "${cleanUsername}" ya está registrado. Elige otro nombre de usuario.`,
      };
    }

    const invite = invites.find((i) => i.token === token);
    if (!invite) {
      return { ok: false, error: 'El enlace de registro no es válido.' };
    }
    if (invite.estado !== 'Activo') {
      return {
        ok: false,
        error:
          invite.estado === 'Utilizado'
            ? 'Este enlace ya fue utilizado para registrar a un contratista.'
            : 'Este enlace fue revocado. Solicita un nuevo enlace a tu contacto en la empresa.',
      };
    }
    if (new Date(invite.fechaExpiracion).getTime() <= Date.now()) {
      return {
        ok: false,
        error: 'Este enlace ha expirado. Solicita un nuevo enlace a tu contacto en la empresa.',
      };
    }

    const nowIso = new Date().toISOString();
    const contractorId = generateId('ctr');
    const nextStatus = submitForValidation
      ? ContractorStatus.EN_VALIDACION
      : ContractorStatus.BORRADOR;

    const logEntry: AuditLogEntry = {
      id: generateId('log'),
      fecha: nowIso,
      usuario: contractorData.nombreCompleto,
      rol: SystemRole.CONTRATISTA,
      accion: submitForValidation
        ? `Alta por enlace de invitación (${invite.creadoPorNombre}) y envío a validación dual`
        : `Cuenta y borrador creados mediante enlace de invitación (${invite.creadoPorNombre})`,
      estadoResultante: nextStatus,
    };

    const newContractor: ContractorProfile = {
      ...contractorData,
      id: contractorId,
      estado: nextStatus,
      validacion1: { decision: 'Pendiente' },
      validacion2: { decision: 'Pendiente' },
      bitacora: [logEntry],
      updatedAt: nowIso,
      contactoEmpresaNombre: invite.creadoPorNombre,
      contactoEmpresaRol: ROLE_LABELS[invite.creadoPorRol],
      inviteToken: invite.token,
    };

    const salt = generateSalt();
    const newUser: UserAccount = {
      id: generateId('usr'),
      username: cleanUsername,
      nombreCompleto: contractorData.nombreCompleto.trim(),
      email: contractorData.email.trim(),
      rol: SystemRole.CONTRATISTA,
      contratistaId: contractorId,
      passwordSalt: salt,
      passwordHash: hashPasswordWithSalt(password, salt),
      activo: true,
      createdAt: nowIso,
    };

    const nextSession: DemoUserSession = {
      userId: newUser.id,
      username: newUser.username,
      rol: SystemRole.CONTRATISTA,
      nombreUsuario: newUser.nombreCompleto,
      contratistaId: contractorId,
    };

    setState((prev) => {
      let nextNotifications = prev.notifications;
      if (submitForValidation) {
        nextNotifications = pushNotification(nextNotifications, {
          titulo: 'Nuevo contratista registrado por invitación',
          mensaje: `${newContractor.razonSocial} (invitado por ${invite.creadoPorNombre}) completó su alta y espera validación de Validador 1 y 2.`,
          rolesDestino: Array.from(
            new Set([
              SystemRole.VALIDADOR_1,
              SystemRole.VALIDADOR_2,
              SystemRole.SEGURIDAD,
              SystemRole.ADMIN,
              invite.creadoPorRol,
            ])
          ),
          referenciaTipo: 'contractor',
          referenciaId: newContractor.id,
          severidad: 'info',
        });
      }

      return {
        ...prev,
        contractors: [newContractor, ...prev.contractors],
        users: [newUser, ...prev.users],
        invites: prev.invites.map((inv) =>
          inv.id === invite.id
            ? {
                ...inv,
                estado: 'Utilizado',
                usadoPorContratistaId: contractorId,
                usadoFecha: nowIso,
              }
            : inv
        ),
        notifications: nextNotifications,
        session: nextSession,
      };
    });

    return { ok: true, contractor: newContractor };
  };

  const switchRole = (
    role: SystemRole,
    customContractorId?: string,
    customSupervisorName?: string
  ) => {
    setState((prev) => {
      const base = DEFAULT_USERS_BY_ROLE[role];
      let nextSession: DemoUserSession = { ...base };

      if (role === SystemRole.CONTRATISTA) {
        const targetId = customContractorId || prev.session?.contratistaId || prev.contractors[0]?.id;
        const found = prev.contractors.find((c) => c.id === targetId) || prev.contractors[0];
        nextSession = {
          rol: SystemRole.CONTRATISTA,
          nombreUsuario: found ? found.nombreCompleto : 'Nuevo Contratista',
          contratistaId: found?.id,
        };
      } else if (role === SystemRole.SUPERVISOR) {
        const supName = customSupervisorName || base.supervisorNombre || prev.config.supervisoresRegistrados[0];
        nextSession = {
          rol: SystemRole.SUPERVISOR,
          nombreUsuario: supName,
          supervisorNombre: supName,
        };
      }

      return { ...prev, session: nextSession };
    });
  };

  const pushNotification = (
    prevNotifications: AppNotification[],
    notif: Omit<AppNotification, 'id' | 'fecha' | 'leidaPorRoles'>
  ): AppNotification[] => {
    const newNotif: AppNotification = {
      ...notif,
      id: generateId('ntf'),
      fecha: new Date().toISOString(),
      leidaPorRoles: [],
    };
    return [newNotif, ...prevNotifications].slice(0, 80);
  };

  const saveContractor: AppContextValue['saveContractor'] = (data, submitForValidation) => {
    const nowIso = new Date().toISOString();
    let savedProfile!: ContractorProfile;

    setState((prev) => {
      const actor = prev.session ?? GUEST_SESSION_FALLBACK;
      const existing = data.id ? prev.contractors.find((c) => c.id === data.id) : undefined;
      const existingExpiration = existing ? getContractorExpirationStatus(existing) : null;
      const nextExpiration = getContractorExpirationStatus({
        cursos: data.cursos,
        imss: data.imss,
        trabajadores: data.trabajadores,
      });

      const suaChanged = Boolean(
        existing &&
          ((existing.imss.fechaVigenciaSua || '') !== (data.imss.fechaVigenciaSua || '') ||
            existing.imss.fechaPago !== data.imss.fechaPago ||
            existing.imss.folio !== data.imss.folio ||
            existing.imss.archivo?.id !== data.imss.archivo?.id ||
            existing.imss.suaArchivo?.id !== data.imss.suaArchivo?.id)
      );

      const coursesSignature = (courses: ContractorProfile['cursos'] = []) =>
        courses
          .map((c) => `${c.id}:${c.nombreCurso}:${c.fechaVigencia}:${c.archivo?.id || ''}`)
          .join('|');

      const workersCoursesSignature = (workers: ContractorProfile['trabajadores'] = []) =>
        workers
          .map((w) => `${w.id}=>[${coursesSignature(w.cursos)}]`)
          .join('||');

      const dc3Changed = Boolean(
        existing &&
          (coursesSignature(existing.cursos) !== coursesSignature(data.cursos) ||
            workersCoursesSignature(existing.trabajadores) !==
              workersCoursesSignature(data.trabajadores))
      );

      const updatedExpiredDocs = Boolean(
        existing && existingExpiration?.hasAnyExpiredDoc && (suaChanged || dc3Changed)
      );
      const forceRevalidation = submitForValidation || updatedExpiredDocs;

      const nextStatus = forceRevalidation
        ? ContractorStatus.EN_VALIDACION
        : existing?.estado === ContractorStatus.AUTORIZADO &&
            !existingExpiration?.hasAnyExpiredDoc &&
            !nextExpiration.hasAnyExpiredDoc
          ? ContractorStatus.AUTORIZADO
          : ContractorStatus.BORRADOR;

      const logEntry: AuditLogEntry = {
        id: generateId('log'),
        fecha: nowIso,
        usuario: data.nombreCompleto || actor.nombreUsuario,
        rol: actor.rol,
        accion: updatedExpiredDocs
          ? 'Actualización de SUA o DC-3 vencido — Enviado nuevamente a validación (Validador 1 y Validador 2)'
          : forceRevalidation
            ? 'Expediente enviado a validación (Validador 1 y Validador 2)'
            : existing
              ? 'Información de contratista actualizada'
              : 'Registro de contratista creado en borrador',
        comentario: updatedExpiredDocs
          ? `Motivo previo de vencimiento: ${existingExpiration?.reasons.join('; ')}`
          : undefined,
        estadoResultante: nextStatus,
      };

      if (existing) {
        savedProfile = {
          ...existing,
          ...data,
          id: existing.id,
          estado: nextStatus,
          validacion1: forceRevalidation
            ? { decision: 'Pendiente' }
            : existing.validacion1,
          validacion2: forceRevalidation
            ? { decision: 'Pendiente' }
            : existing.validacion2,
          bitacora: [logEntry, ...existing.bitacora],
          updatedAt: nowIso,
        };
      } else {
        savedProfile = {
          ...data,
          id: generateId('ctr'),
          estado: nextStatus,
          validacion1: { decision: 'Pendiente' },
          validacion2: { decision: 'Pendiente' },
          bitacora: [logEntry],
          updatedAt: nowIso,
        };
      }

      const nextContractors = existing
        ? prev.contractors.map((c) => (c.id === existing.id ? savedProfile : c))
        : [savedProfile, ...prev.contractors];

      let nextNotifications = prev.notifications;
      if (forceRevalidation) {
        nextNotifications = pushNotification(nextNotifications, {
          titulo: updatedExpiredDocs
            ? 'Revalidación requerida: SUA / DC-3 actualizado'
            : 'Nuevo expediente de contratista en validación',
          mensaje: updatedExpiredDocs
            ? `${savedProfile.razonSocial} actualizó su documentación vencida (SUA / DC-3) y requiere nueva revisión de Validador 1 y Validador 2.`
            : `${savedProfile.razonSocial} (${savedProfile.nombreCompleto}) envió su documentación para validación dual.`,
          rolesDestino: [
            SystemRole.VALIDADOR_1,
            SystemRole.VALIDADOR_2,
            SystemRole.SEGURIDAD,
            SystemRole.ADMIN,
          ],
          referenciaTipo: 'contractor',
          referenciaId: savedProfile.id,
          severidad: updatedExpiredDocs ? 'warning' : 'info',
        });
      }

      const nextSession =
        prev.session && prev.session.rol === SystemRole.CONTRATISTA
          ? {
              ...prev.session,
              contratistaId: savedProfile.id,
              nombreUsuario: savedProfile.nombreCompleto,
            }
          : prev.session;

      return {
        ...prev,
        contractors: nextContractors,
        notifications: nextNotifications,
        session: nextSession,
      };
    });

    return savedProfile;
  };

  const validateContractor: AppContextValue['validateContractor'] = (
    contractorId,
    validatorSlot,
    decision,
    comentario
  ) => {
    const nowIso = new Date().toISOString();
    setState((prev) => {
      const actor = prev.session ?? GUEST_SESSION_FALLBACK;
      const target = prev.contractors.find((c) => c.id === contractorId);
      if (!target) return prev;

      const stepUpdate = {
        decision,
        validadorNombre: actor.nombreUsuario,
        fecha: nowIso,
        comentario: comentario.trim() || undefined,
      };

      const v1 = validatorSlot === 1 ? stepUpdate : target.validacion1;
      const v2 = validatorSlot === 2 ? stepUpdate : target.validacion2;

      let nextEstado = ContractorStatus.EN_VALIDACION;
      if (v1.decision === 'Rechazado' || v2.decision === 'Rechazado') {
        nextEstado = ContractorStatus.RECHAZADO;
      } else if (v1.decision === 'Aprobado' && v2.decision === 'Aprobado') {
        nextEstado = ContractorStatus.AUTORIZADO;
      }

      const logEntry: AuditLogEntry = {
        id: generateId('log'),
        fecha: nowIso,
        usuario: actor.nombreUsuario,
        rol: actor.rol,
        accion:
          decision === 'Aprobado'
            ? nextEstado === ContractorStatus.AUTORIZADO
              ? `Validación ${validatorSlot} (${validatorSlot === 1 ? 'Seguridad Patrimonial' : 'Seguridad'}) aprobada — Contratista Autorizado`
              : `Validación ${validatorSlot} (${validatorSlot === 1 ? 'Seguridad Patrimonial' : 'Seguridad'}) aprobada`
            : `Validación ${validatorSlot} (${validatorSlot === 1 ? 'Seguridad Patrimonial' : 'Seguridad'}) rechazada para corrección`,
        comentario: comentario.trim() || undefined,
        estadoResultante: nextEstado,
      };

      const updated: ContractorProfile = {
        ...target,
        validacion1: v1,
        validacion2: v2,
        estado: nextEstado,
        bitacora: [logEntry, ...target.bitacora],
        updatedAt: nowIso,
      };

      let nextNotifications = prev.notifications;
      let nextDispatches = prev.alertDispatches;
      const alertsCfg = normalizeAlertsConfig(prev.config.alertasConfig);
      if (decision === 'Rechazado') {
        nextNotifications = pushNotification(nextNotifications, {
          titulo: `Expediente rechazado por Validador ${validatorSlot} (${validatorSlot === 1 ? 'Seguridad Patrimonial' : 'Seguridad'})`,
          mensaje: `${target.razonSocial}: ${comentario || 'Revisar observaciones y corregir expediente.'}`,
          rolesDestino: [SystemRole.CONTRATISTA, SystemRole.ADMIN],
          contratistaIdDestino: target.id,
          referenciaTipo: 'contractor',
          referenciaId: target.id,
          severidad: 'error',
        });
      } else if (nextEstado === ContractorStatus.AUTORIZADO) {
        const authRoles = [
          SystemRole.CONTRATISTA,
          SystemRole.ADMIN,
          SystemRole.SEGURIDAD,
          SystemRole.VALIDADOR_2,
          SystemRole.VALIDADOR_1,
        ];
        const msg = `${target.razonSocial} cuenta con ambas aprobaciones (Validador 1 · Seguridad Patrimonial y Validador 2 · Seguridad) y ya puede solicitar permisos de trabajo.`;
        if (!alertsCfg.habilitado || alertsCfg.reglas.contratista_aprobado.inApp) {
          nextNotifications = pushNotification(nextNotifications, {
            titulo: 'Contratista Autorizado',
            mensaje: msg,
            rolesDestino: authRoles,
            contratistaIdDestino: target.id,
            referenciaTipo: 'contractor',
            referenciaId: target.id,
            severidad: 'success',
          });
        }
        const newDispatches = createAlertDispatches({
          alertsConfig: alertsCfg,
          users: prev.users,
          evento: 'contratista_aprobado',
          rolesDestino: authRoles,
          contratistaIdDestino: target.id,
          asunto: `Contratista Autorizado: ${target.razonSocial}`,
          mensaje: msg,
          referenciaTipo: 'contractor',
          referenciaId: target.id,
          fecha: nowIso,
        });
        if (newDispatches.length > 0) {
          nextDispatches = [...newDispatches, ...nextDispatches].slice(0, 150);
        }
      } else {
        const nextRoles =
          validatorSlot === 1
            ? [SystemRole.VALIDADOR_2, SystemRole.SEGURIDAD]
            : [SystemRole.VALIDADOR_1];
        nextNotifications = pushNotification(nextNotifications, {
          titulo: `Validación ${validatorSlot} completada`,
          mensaje: `${target.razonSocial} fue aprobado por Validador ${validatorSlot} (${validatorSlot === 1 ? 'Seguridad Patrimonial' : 'Seguridad'}). Pendiente tu revisión.`,
          rolesDestino: nextRoles,
          referenciaTipo: 'contractor',
          referenciaId: target.id,
          severidad: 'info',
        });
      }

      return {
        ...prev,
        contractors: prev.contractors.map((c) => (c.id === contractorId ? updated : c)),
        notifications: nextNotifications,
        alertDispatches: nextDispatches,
      };
    });
  };

  const createOrUpdatePermit: AppContextValue['createOrUpdatePermit'] = (
    permitInput,
    submitForReview
  ) => {
    const nowIso = new Date().toISOString();
    let savedPermit!: WorkPermit;

    setState((prev) => {
      const actor = prev.session ?? GUEST_SESSION_FALLBACK;
      const contractor = prev.contractors.find((c) => c.id === permitInput.contratistaId);
      const existing = permitInput.id ? prev.permits.find((p) => p.id === permitInput.id) : undefined;
      const nextEstado = submitForReview ? PermitStatus.EN_REVISION : PermitStatus.BORRADOR;

      const folio =
        existing?.folio ||
        `PTR-${new Date().getFullYear()}-${String(146 + prev.permits.length).padStart(4, '0')}`;

      const needsMed = requiresMedicalValidation(permitInput.riesgosAplican || []);

      const resetApprovals: WorkPermit['aprobaciones'] = {
        supervisor: { decision: 'Pendiente' as PermitApprovalDecision },
        facilities: { decision: 'Pendiente' as PermitApprovalDecision },
        seguridad: { decision: 'Pendiente' as PermitApprovalDecision },
        ...(needsMed ? { servicioMedico: { decision: 'Pendiente' as PermitApprovalDecision } } : {}),
      };

      const isResubmittingCorrection = Boolean(
        existing &&
          (existing.estado === PermitStatus.REQUIERE_CORRECCION ||
            existing.aprobaciones.supervisor.decision === 'Corrección solicitada' ||
            existing.aprobaciones.facilities.decision === 'Corrección solicitada' ||
            existing.aprobaciones.seguridad.decision === 'Corrección solicitada' ||
            existing.aprobaciones.servicioMedico?.decision === 'Corrección solicitada')
      );

      const nextApprovals: WorkPermit['aprobaciones'] = !submitForReview
        ? existing
          ? {
              ...existing.aprobaciones,
              ...(needsMed && !existing.aprobaciones.servicioMedico
                ? { servicioMedico: { decision: 'Pendiente' as PermitApprovalDecision } }
                : {}),
            }
          : resetApprovals
        : existing && isResubmittingCorrection
          ? {
              supervisor:
                existing.aprobaciones.supervisor.decision === 'Aprobado'
                  ? existing.aprobaciones.supervisor
                  : { decision: 'Pendiente' as PermitApprovalDecision },
              facilities:
                existing.aprobaciones.facilities.decision === 'Aprobado'
                  ? existing.aprobaciones.facilities
                  : { decision: 'Pendiente' as PermitApprovalDecision },
              seguridad:
                existing.aprobaciones.seguridad.decision === 'Aprobado'
                  ? existing.aprobaciones.seguridad
                  : { decision: 'Pendiente' as PermitApprovalDecision },
              ...(needsMed
                ? {
                    servicioMedico:
                      existing.aprobaciones.servicioMedico?.decision === 'Aprobado'
                        ? existing.aprobaciones.servicioMedico
                        : { decision: 'Pendiente' as PermitApprovalDecision },
                  }
                : {}),
            }
          : resetApprovals;

      const pendingStageNames: string[] = [];
      if (nextApprovals.supervisor.decision !== 'Aprobado') pendingStageNames.push('Supervisor');
      if (nextApprovals.facilities.decision !== 'Aprobado') pendingStageNames.push('Facilities');
      if (nextApprovals.seguridad.decision !== 'Aprobado') pendingStageNames.push('Seguridad');
      if (needsMed && nextApprovals.servicioMedico?.decision !== 'Aprobado') {
        pendingStageNames.push('Servicio Médico');
      }

      const logEntry: AuditLogEntry = {
        id: generateId('log'),
        fecha: nowIso,
        usuario: actor.nombreUsuario,
        rol: actor.rol,
        accion: submitForReview
          ? existing
            ? isResubmittingCorrection
              ? `Permiso corregido y reenviado a ${pendingStageNames.join(', ')} (aprobaciones previas conservadas)`
              : 'Permiso corregido y reenviado a aprobación'
            : needsMed
              ? 'Permiso de trabajo enviado a revisión (incluye valoración de Servicio Médico)'
              : 'Permiso de trabajo enviado a revisión'
          : 'Borrador de permiso guardado',
        estadoResultante: nextEstado,
      };

      if (existing) {
        savedPermit = {
          ...existing,
          ...permitInput,
          contratistaNombre: contractor?.nombreCompleto || existing.contratistaNombre,
          contratistaRazonSocial: contractor?.razonSocial || existing.contratistaRazonSocial,
          estado: nextEstado,
          aprobaciones: nextApprovals,
          bitacora: [logEntry, ...existing.bitacora],
          updatedAt: nowIso,
        };
      } else {
        savedPermit = {
          id: generateId('prm'),
          folio,
          contratistaId: permitInput.contratistaId,
          contratistaNombre: contractor?.nombreCompleto || actor.nombreUsuario,
          contratistaRazonSocial: contractor?.razonSocial || 'Empresa Contratista',
          area: permitInput.area,
          lugarEspecifico: permitInput.lugarEspecifico,
          fechaInicio: permitInput.fechaInicio,
          fechaFinEstimada: permitInput.fechaFinEstimada,
          duracionTexto: permitInput.duracionTexto,
          supervisorNombre: permitInput.supervisorNombre,
          descripcionGeneral: permitInput.descripcionGeneral,
          descripcionDetallada: permitInput.descripcionDetallada,
          procedimientoPasos: permitInput.procedimientoPasos,
          equiposHerramientas: permitInput.equiposHerramientas,
          riesgosAplican: permitInput.riesgosAplican,
          controlesSeguridad: permitInput.controlesSeguridad,
          eppRequerido: permitInput.eppRequerido,
          eppAdicional: permitInput.eppAdicional,
          personalParticipante: permitInput.personalParticipante,
          documentosAdicionales: permitInput.documentosAdicionales,
          archivosAdjuntos: permitInput.archivosAdjuntos,
          formulariosEspeciales: permitInput.formulariosEspeciales,
          estado: nextEstado,
          aprobaciones: resetApprovals,
          evidenciasCierre: [],
          bitacora: [logEntry],
          createdAt: nowIso,
          updatedAt: nowIso,
        };
      }

      let nextNotifications = prev.notifications;
      let nextDispatches = prev.alertDispatches;
      if (submitForReview) {
        const pendingRoles: SystemRole[] = [];
        if (prev.config.modoAprobacion === 'secuencial') {
          if (savedPermit.aprobaciones.supervisor.decision !== 'Aprobado') {
            pendingRoles.push(SystemRole.SUPERVISOR);
          } else if (savedPermit.aprobaciones.facilities.decision !== 'Aprobado') {
            pendingRoles.push(SystemRole.FACILITIES);
          } else if (savedPermit.aprobaciones.seguridad.decision !== 'Aprobado') {
            pendingRoles.push(SystemRole.SEGURIDAD, SystemRole.VALIDADOR_2, SystemRole.VALIDADOR_1);
          } else if (needsMed && savedPermit.aprobaciones.servicioMedico?.decision !== 'Aprobado') {
            pendingRoles.push(SystemRole.SERVICIO_MEDICO);
          }
        } else {
          if (savedPermit.aprobaciones.supervisor.decision !== 'Aprobado') {
            pendingRoles.push(SystemRole.SUPERVISOR);
          }
          if (savedPermit.aprobaciones.facilities.decision !== 'Aprobado') {
            pendingRoles.push(SystemRole.FACILITIES);
          }
          if (savedPermit.aprobaciones.seguridad.decision !== 'Aprobado') {
            pendingRoles.push(SystemRole.SEGURIDAD, SystemRole.VALIDADOR_2, SystemRole.VALIDADOR_1);
          }
          if (needsMed && savedPermit.aprobaciones.servicioMedico?.decision !== 'Aprobado') {
            pendingRoles.push(SystemRole.SERVICIO_MEDICO);
          }
        }

        const rolesToNotify = Array.from(new Set([...pendingRoles, SystemRole.ADMIN]));
        const alertsCfg = normalizeAlertsConfig(prev.config.alertasConfig);
        const title = isResubmittingCorrection
          ? `Permiso ${savedPermit.folio} corregido para ${pendingStageNames.join(', ')}`
          : needsMed
            ? `Nuevo permiso ${savedPermit.folio} requiere validación médica`
            : `Nuevo permiso ${savedPermit.folio} en revisión`;
        const message = isResubmittingCorrection
          ? `${savedPermit.contratistaRazonSocial} atendió la corrección solicitada en ${savedPermit.area}. Pendiente revisión de ${pendingStageNames.join(', ')}.`
          : needsMed
            ? `${savedPermit.contratistaRazonSocial} solicitó permiso de Alturas, Espacio Confinado o Energía Viva en ${savedPermit.area}. Requiere toma de presión por Servicio Médico y firmas técnicas.`
            : `${savedPermit.contratistaRazonSocial} solicitó permiso en ${savedPermit.area}. Supervisor asignado: ${savedPermit.supervisorNombre}.`;

        if (!alertsCfg.habilitado || alertsCfg.reglas.permiso_requiere_autorizacion.inApp) {
          nextNotifications = pushNotification(nextNotifications, {
            titulo: title,
            mensaje: message,
            rolesDestino: rolesToNotify,
            supervisorNombreDestino: savedPermit.supervisorNombre,
            referenciaTipo: 'permit',
            referenciaId: savedPermit.id,
            severidad: needsMed ? 'warning' : 'info',
          });
        }

        const newDispatches = createAlertDispatches({
          alertsConfig: alertsCfg,
          users: prev.users,
          evento: 'permiso_requiere_autorizacion',
          rolesDestino: rolesToNotify,
          supervisorNombreDestino: savedPermit.supervisorNombre,
          asunto: title,
          mensaje: message,
          referenciaTipo: 'permit',
          referenciaId: savedPermit.id,
          fecha: nowIso,
        });
        if (newDispatches.length > 0) {
          nextDispatches = [...newDispatches, ...nextDispatches].slice(0, 150);
        }
      }

      return {
        ...prev,
        permits: existing
          ? prev.permits.map((p) => (p.id === existing.id ? savedPermit : p))
          : [savedPermit, ...prev.permits],
        notifications: nextNotifications,
        alertDispatches: nextDispatches,
      };
    });

    return savedPermit;
  };

  const reviewPermit: AppContextValue['reviewPermit'] = (
    permitId,
    stage,
    decision,
    comentario,
    adjuntos = [],
    validacionMedica
  ) => {
    const nowIso = new Date().toISOString();
    setState((prev) => {
      const actor = prev.session ?? GUEST_SESSION_FALLBACK;
      const target = prev.permits.find((p) => p.id === permitId);
      if (!target) return prev;

      const needsMed = requiresMedicalValidation(target.riesgosAplican || []);
      const securityRoleLabel =
        actor.rol === SystemRole.VALIDADOR_1
          ? 'Seguridad Patrimonial (Validador 1)'
          : actor.rol === SystemRole.VALIDADOR_2
            ? 'Seguridad (Validador 2)'
            : actor.rol === SystemRole.ADMIN
              ? 'Administrador'
              : 'Seguridad (EHS)';

      const stageLabel =
        stage === 'supervisor'
          ? 'Supervisor'
          : stage === 'facilities'
            ? 'Facilities'
            : stage === 'seguridad'
              ? securityRoleLabel
              : 'Servicio Médico';

      const medSummaryText =
        stage === 'servicioMedico' && validacionMedica?.evaluacionesTrabajadores?.length
          ? validacionMedica.evaluacionesTrabajadores
              .map(
                (w) =>
                  `${w.nombre}: TA ${w.presionArterial} (${w.apto ? 'Apto' : 'No apto'})`
              )
              .join(' | ')
          : '';

      const combinedComment = [comentario.trim(), medSummaryText ? `Presión arterial: ${medSummaryText}` : '']
        .filter(Boolean)
        .join(' — ');

      const aprobadorDisplay =
        stage === 'seguridad' ? `${actor.nombreUsuario} (${securityRoleLabel})` : actor.nombreUsuario;

      const nextApprovals: WorkPermit['aprobaciones'] = {
        ...target.aprobaciones,
        [stage]: {
          decision,
          aprobadorNombre: aprobadorDisplay,
          fecha: nowIso,
          comentario: combinedComment || undefined,
        },
      };

      const medApproved = !needsMed || nextApprovals.servicioMedico?.decision === 'Aprobado';

      let nextEstado = PermitStatus.EN_REVISION;
      if (decision === 'Rechazado') {
        nextEstado = PermitStatus.RECHAZADO;
      } else if (decision === 'Corrección solicitada') {
        nextEstado = PermitStatus.REQUIERE_CORRECCION;
      } else if (
        nextApprovals.supervisor.decision === 'Aprobado' &&
        nextApprovals.facilities.decision === 'Aprobado' &&
        nextApprovals.seguridad.decision === 'Aprobado' &&
        medApproved
      ) {
        nextEstado = PermitStatus.AUTORIZADO;
      }

      const logEntry: AuditLogEntry = {
        id: generateId('log'),
        fecha: nowIso,
        usuario: actor.nombreUsuario,
        rol: actor.rol,
        accion:
          nextEstado === PermitStatus.AUTORIZADO
            ? `Aprobación de ${stageLabel} — Permiso Autorizado`
            : `${decision} por ${stageLabel}`,
        comentario: combinedComment || undefined,
        estadoResultante: nextEstado,
        adjuntos: adjuntos.length > 0 ? adjuntos : undefined,
      };

      const updated: WorkPermit = {
        ...target,
        aprobaciones: nextApprovals,
        validacionMedica: validacionMedica ?? target.validacionMedica,
        estado: nextEstado,
        archivosAdjuntos:
          adjuntos.length > 0 ? [...target.archivosAdjuntos, ...adjuntos] : target.archivosAdjuntos,
        bitacora: [logEntry, ...target.bitacora],
        updatedAt: nowIso,
      };

      let nextNotifications = prev.notifications;
      let nextDispatches = prev.alertDispatches;
      const alertsCfg = normalizeAlertsConfig(prev.config.alertasConfig);
      if (nextEstado === PermitStatus.AUTORIZADO) {
        nextNotifications = pushNotification(nextNotifications, {
          titulo: `Permiso ${target.folio} Autorizado`,
          mensaje: needsMed
            ? `Todas las firmas completadas (Supervisor, Facilities, Seguridad y Servicio Médico). Habilitado en Vigilancia para ingreso en ${target.area}.`
            : `Todas las firmas completadas (Supervisor, Facilities y Seguridad). Habilitado en Vigilancia para ingreso en ${target.area}.`,
          rolesDestino: [
            SystemRole.VIGILANCIA,
            SystemRole.CONTRATISTA,
            SystemRole.SUPERVISOR,
            SystemRole.ADMIN,
          ],
          contratistaIdDestino: target.contratistaId,
          supervisorNombreDestino: target.supervisorNombre,
          referenciaTipo: 'permit',
          referenciaId: target.id,
          severidad: 'success',
        });
      } else if (decision === 'Rechazado' || decision === 'Corrección solicitada') {
        nextNotifications = pushNotification(nextNotifications, {
          titulo: `${target.folio}: ${decision} (${stageLabel})`,
          mensaje: combinedComment || 'Revisa los comentarios registrados en el permiso.',
          rolesDestino: [SystemRole.CONTRATISTA, SystemRole.SUPERVISOR, SystemRole.ADMIN],
          contratistaIdDestino: target.contratistaId,
          supervisorNombreDestino: target.supervisorNombre,
          referenciaTipo: 'permit',
          referenciaId: target.id,
          severidad: decision === 'Rechazado' ? 'error' : 'warning',
        });
      } else {
        const nextPendingRoles: SystemRole[] = [];
        if (nextApprovals.facilities.decision !== 'Aprobado') nextPendingRoles.push(SystemRole.FACILITIES);
        if (nextApprovals.seguridad.decision !== 'Aprobado') {
          nextPendingRoles.push(SystemRole.SEGURIDAD, SystemRole.VALIDADOR_2, SystemRole.VALIDADOR_1);
        }
        if (nextApprovals.supervisor.decision !== 'Aprobado') nextPendingRoles.push(SystemRole.SUPERVISOR);
        if (needsMed && nextApprovals.servicioMedico?.decision !== 'Aprobado') {
          nextPendingRoles.push(SystemRole.SERVICIO_MEDICO);
        }

        const title = `${target.folio} aprobado por ${stageLabel}`;
        const msg = `${actor.nombreUsuario} registró su aprobación. Pendiente completar firmas restantes para autorizar el permiso en ${target.area}.`;

        if (!alertsCfg.habilitado || alertsCfg.reglas.permiso_requiere_autorizacion.inApp) {
          nextNotifications = pushNotification(nextNotifications, {
            titulo: title,
            mensaje: msg,
            rolesDestino: [...nextPendingRoles, SystemRole.CONTRATISTA],
            contratistaIdDestino: target.contratistaId,
            supervisorNombreDestino: target.supervisorNombre,
            referenciaTipo: 'permit',
            referenciaId: target.id,
            severidad: 'info',
          });
        }

        if (nextPendingRoles.length > 0) {
          const newDispatches = createAlertDispatches({
            alertsConfig: alertsCfg,
            users: prev.users,
            evento: 'permiso_requiere_autorizacion',
            rolesDestino: Array.from(new Set(nextPendingRoles)),
            supervisorNombreDestino: target.supervisorNombre,
            asunto: `Autorización pendiente: ${target.folio}`,
            mensaje: msg,
            referenciaTipo: 'permit',
            referenciaId: target.id,
            fecha: nowIso,
          });
          if (newDispatches.length > 0) {
            nextDispatches = [...newDispatches, ...nextDispatches].slice(0, 150);
          }
        }
      }

      return {
        ...prev,
        permits: prev.permits.map((p) => (p.id === permitId ? updated : p)),
        notifications: nextNotifications,
        alertDispatches: nextDispatches,
      };
    });
  };

  const savePermitMedicalChecks: AppContextValue['savePermitMedicalChecks'] = (
    permitId,
    validacionMedica
  ) => {
    const nowIso = new Date().toISOString();
    setState((prev) => {
      const actor = prev.session ?? GUEST_SESSION_FALLBACK;
      const target = prev.permits.find((p) => p.id === permitId);
      if (!target) return prev;

      const summary = validacionMedica.evaluacionesTrabajadores
        .filter((w) => w.presionArterial.trim())
        .map(
          (w) =>
            `${w.nombre}: TA ${w.presionArterial}${w.frecuenciaCardiaca ? ` (${w.frecuenciaCardiaca} lpm)` : ''} — ${w.apto ? 'Apto' : 'No apto'}`
        )
        .join(' | ');

      const logEntry: AuditLogEntry = {
        id: generateId('log'),
        fecha: nowIso,
        usuario: actor.nombreUsuario,
        rol: actor.rol,
        accion: 'Registro de presión arterial por Servicio Médico',
        comentario: summary || validacionMedica.observacionesMedicas || 'Lecturas médicas actualizadas.',
      };

      const updated: WorkPermit = {
        ...target,
        validacionMedica,
        bitacora: [logEntry, ...target.bitacora],
        updatedAt: nowIso,
      };

      return {
        ...prev,
        permits: prev.permits.map((p) => (p.id === permitId ? updated : p)),
      };
    });
  };

  const addPermitComment: AppContextValue['addPermitComment'] = (
    permitId,
    comentario,
    adjuntos = []
  ) => {
    const nowIso = new Date().toISOString();
    setState((prev) => {
      const actor = prev.session ?? GUEST_SESSION_FALLBACK;
      const target = prev.permits.find((p) => p.id === permitId);
      if (!target) return prev;

      const logEntry: AuditLogEntry = {
        id: generateId('log'),
        fecha: nowIso,
        usuario: actor.nombreUsuario,
        rol: actor.rol,
        accion: 'Nota / evidencia adjunta en bitácora',
        comentario: comentario.trim(),
        adjuntos: adjuntos.length > 0 ? adjuntos : undefined,
      };

      const updated: WorkPermit = {
        ...target,
        archivosAdjuntos:
          adjuntos.length > 0 ? [...target.archivosAdjuntos, ...adjuntos] : target.archivosAdjuntos,
        bitacora: [logEntry, ...target.bitacora],
        updatedAt: nowIso,
      };

      return {
        ...prev,
        permits: prev.permits.map((p) => (p.id === permitId ? updated : p)),
      };
    });
  };

  const startPermitExecution: AppContextValue['startPermitExecution'] = (permitId, horaRealInicio) => {
    const nowIso = new Date().toISOString();
    setState((prev) => {
      const actor = prev.session ?? GUEST_SESSION_FALLBACK;
      const target = prev.permits.find((p) => p.id === permitId);
      if (!target) return prev;

      const logEntry: AuditLogEntry = {
        id: generateId('log'),
        fecha: nowIso,
        usuario: actor.nombreUsuario,
        rol: actor.rol,
        accion: 'Ingreso registrado por Vigilancia — Trabajo en ejecución',
        estadoResultante: PermitStatus.EN_EJECUCION,
      };

      const updated: WorkPermit = {
        ...target,
        estado: PermitStatus.EN_EJECUCION,
        horaRealInicio,
        vigilanciaInicioPor: actor.nombreUsuario,
        aprobacionesCierre: target.aprobacionesCierre ?? {
          supervisor: { decision: 'Pendiente' },
          ejecutante: { decision: 'Pendiente' },
          vigilancia: { decision: 'Pendiente' },
        },
        bitacora: [logEntry, ...target.bitacora],
        updatedAt: nowIso,
      };

      const nextNotifications = pushNotification(prev.notifications, {
        titulo: `Inicio de ejecución: ${target.folio}`,
        mensaje: `Vigilancia registró el ingreso de ${target.contratistaRazonSocial} a ${target.area}. Durante la vigencia se debe solicitar una revisión de la actividad con foto.`,
        rolesDestino: [
          SystemRole.SUPERVISOR,
          SystemRole.SEGURIDAD,
          SystemRole.VALIDADOR_2,
          SystemRole.VALIDADOR_1,
          SystemRole.CONTRATISTA,
        ],
        contratistaIdDestino: target.contratistaId,
        supervisorNombreDestino: target.supervisorNombre,
        referenciaTipo: 'permit',
        referenciaId: target.id,
        severidad: 'info',
      });

      return {
        ...prev,
        permits: prev.permits.map((p) => (p.id === permitId ? updated : p)),
        notifications: nextNotifications,
      };
    });
  };

  const requestActivityReview: AppContextValue['requestActivityReview'] = (
    permitId,
    instrucciones
  ) => {
    const nowIso = new Date().toISOString();
    setState((prev) => {
      const actor = prev.session ?? GUEST_SESSION_FALLBACK;
      const target = prev.permits.find((p) => p.id === permitId);
      if (!target || target.estado !== PermitStatus.EN_EJECUCION) return prev;
      if (actor.rol !== SystemRole.SUPERVISOR && actor.rol !== SystemRole.ADMIN) return prev;

      const cleanNote = instrucciones?.trim() || undefined;
      const logEntry: AuditLogEntry = {
        id: generateId('log'),
        fecha: nowIso,
        usuario: actor.nombreUsuario,
        rol: actor.rol,
        accion: 'Revisión de actividad solicitada por Supervisor',
        comentario: cleanNote || 'Se solicita enviar fotografía de la actividad en curso.',
      };

      const updated: WorkPermit = {
        ...target,
        revisionActividad: {
          estado: 'solicitada',
          solicitadoPor: actor.nombreUsuario,
          fechaSolicitud: nowIso,
          instrucciones: cleanNote,
        },
        bitacora: [logEntry, ...target.bitacora],
        updatedAt: nowIso,
      };

      const nextNotifications = pushNotification(prev.notifications, {
        titulo: `Revisión con foto solicitada (${target.folio})`,
        mensaje: cleanNote
          ? `${actor.nombreUsuario} solicita foto de la actividad: ${cleanNote}`
          : `${actor.nombreUsuario} solicita enviar una foto de la actividad en curso antes de poder cerrar el permiso.`,
        rolesDestino: [SystemRole.CONTRATISTA, SystemRole.SUPERVISOR, SystemRole.ADMIN],
        contratistaIdDestino: target.contratistaId,
        supervisorNombreDestino: target.supervisorNombre,
        referenciaTipo: 'permit',
        referenciaId: target.id,
        severidad: 'warning',
      });

      return {
        ...prev,
        permits: prev.permits.map((p) => (p.id === permitId ? updated : p)),
        notifications: nextNotifications,
      };
    });
  };

  const submitActivityReviewPhoto: AppContextValue['submitActivityReviewPhoto'] = (
    permitId,
    foto,
    observaciones
  ) => {
    const nowIso = new Date().toISOString();
    setState((prev) => {
      const actor = prev.session ?? GUEST_SESSION_FALLBACK;
      const target = prev.permits.find((p) => p.id === permitId);
      if (!target || target.estado !== PermitStatus.EN_EJECUCION) return prev;
      const actorUser = prev.session?.userId
        ? prev.users.find((u) => u.id === prev.session?.userId)
        : undefined;
      const actorPerms = getEffectivePermissions(actor.rol, actorUser?.permisos ?? actor.permisos);
      if (
        actor.rol !== SystemRole.CONTRATISTA &&
        !actorPerms.revisarActividadEnEjecucion
      ) {
        return prev;
      }

      const cleanObs = observaciones?.trim() || undefined;
      const logEntry: AuditLogEntry = {
        id: generateId('log'),
        fecha: nowIso,
        usuario: actor.nombreUsuario,
        rol: actor.rol,
        accion: 'Foto de revisión de actividad cargada',
        comentario: cleanObs || 'Evidencia fotográfica de la actividad durante la vigencia.',
        adjuntos: [foto],
      };

      const updated: WorkPermit = {
        ...target,
        revisionActividad: {
          ...target.revisionActividad,
          estado: 'completada',
          solicitadoPor: target.revisionActividad?.solicitadoPor || actor.nombreUsuario,
          fechaSolicitud: target.revisionActividad?.fechaSolicitud || nowIso,
          foto,
          observaciones: cleanObs,
          enviadoPor: actor.nombreUsuario,
          fechaEnvio: nowIso,
        },
        bitacora: [logEntry, ...target.bitacora],
        updatedAt: nowIso,
      };

      const nextNotifications = pushNotification(prev.notifications, {
        titulo: `Foto de revisión registrada (${target.folio})`,
        mensaje: `${actor.nombreUsuario} cargó la fotografía de revisión de la actividad en ${target.area}.`,
        rolesDestino: [SystemRole.SUPERVISOR, SystemRole.VIGILANCIA, SystemRole.ADMIN],
        contratistaIdDestino: target.contratistaId,
        supervisorNombreDestino: target.supervisorNombre,
        referenciaTipo: 'permit',
        referenciaId: target.id,
        severidad: 'success',
      });

      return {
        ...prev,
        permits: prev.permits.map((p) => (p.id === permitId ? updated : p)),
        notifications: nextNotifications,
      };
    });
  };

  const uploadCleanAreaPhoto: AppContextValue['uploadCleanAreaPhoto'] = (
    permitId,
    foto,
    observaciones
  ) => {
    const nowIso = new Date().toISOString();
    setState((prev) => {
      const actor = prev.session ?? GUEST_SESSION_FALLBACK;
      const target = prev.permits.find((p) => p.id === permitId);
      if (!target || target.estado !== PermitStatus.EN_EJECUCION) return prev;
      if (actor.rol !== SystemRole.CONTRATISTA && actor.rol !== SystemRole.ADMIN) return prev;

      const cleanObs = observaciones?.trim() || undefined;
      const logEntry: AuditLogEntry = {
        id: generateId('log'),
        fecha: nowIso,
        usuario: actor.nombreUsuario,
        rol: actor.rol,
        accion: 'Foto de área limpia cargada por Contratista',
        comentario: cleanObs || 'Evidencia de que el área se entrega limpia y ordenada.',
        adjuntos: [foto],
      };

      const updated: WorkPermit = {
        ...target,
        evidenciaAreaLimpia: {
          foto,
          observaciones: cleanObs,
          subidoPor: actor.nombreUsuario,
          fecha: nowIso,
        },
        evidenciasCierre: [...target.evidenciasCierre, foto],
        bitacora: [logEntry, ...target.bitacora],
        updatedAt: nowIso,
      };

      const nextNotifications = pushNotification(prev.notifications, {
        titulo: `Foto de área limpia lista (${target.folio})`,
        mensaje: `${actor.nombreUsuario} subió la foto de área limpia en ${target.area}.`,
        rolesDestino: [SystemRole.SUPERVISOR, SystemRole.VIGILANCIA, SystemRole.ADMIN],
        contratistaIdDestino: target.contratistaId,
        supervisorNombreDestino: target.supervisorNombre,
        referenciaTipo: 'permit',
        referenciaId: target.id,
        severidad: 'info',
      });

      return {
        ...prev,
        permits: prev.permits.map((p) => (p.id === permitId ? updated : p)),
        notifications: nextNotifications,
      };
    });
  };

  const approvePermitClosure: AppContextValue['approvePermitClosure'] = (
    permitId,
    stage,
    comentario,
    evidencias = [],
    horaRealCierre
  ) => {
    const nowIso = new Date().toISOString();
    setState((prev) => {
      const actor = prev.session ?? GUEST_SESSION_FALLBACK;
      const target = prev.permits.find((p) => p.id === permitId);
      if (!target || target.estado !== PermitStatus.EN_EJECUCION) return prev;
      if (!getClosureRequirementsStatus(target).canClose) return prev;

      const currentClosure = target.aprobacionesCierre ?? {
        supervisor: { decision: 'Pendiente' as const },
        ejecutante: { decision: 'Pendiente' as const },
        vigilancia: { decision: 'Pendiente' as const },
      };

      const nextClosure = {
        ...currentClosure,
        [stage]: {
          decision: 'Aprobado' as const,
          aprobadorNombre: actor.nombreUsuario,
          fecha: nowIso,
          comentario: comentario.trim() || undefined,
        },
      };

      const allThreeApproved =
        nextClosure.supervisor.decision === 'Aprobado' &&
        nextClosure.ejecutante.decision === 'Aprobado' &&
        nextClosure.vigilancia.decision === 'Aprobado';

      const nextEstado = allThreeApproved ? PermitStatus.CERRADO : PermitStatus.EN_EJECUCION;
      const stageLabel =
        stage === 'supervisor'
          ? 'Supervisor de la Actividad'
          : stage === 'ejecutante'
            ? 'Quien realiza la actividad (Contratista)'
            : 'Vigilancia';

      const resolvedCloseTime =
        stage === 'vigilancia'
          ? horaRealCierre || nowIso
          : target.horaRealCierre || (allThreeApproved ? nowIso : undefined);

      const logEntry: AuditLogEntry = {
        id: generateId('log'),
        fecha: nowIso,
        usuario: actor.nombreUsuario,
        rol: actor.rol,
        accion: allThreeApproved
          ? `Aprobación de cierre (${stageLabel}) — Permiso Cerrado`
          : `Aprobación de cierre registrada por ${stageLabel}`,
        comentario: comentario.trim() || undefined,
        estadoResultante: nextEstado,
        adjuntos: evidencias.length > 0 ? evidencias : undefined,
      };

      const updated: WorkPermit = {
        ...target,
        estado: nextEstado,
        aprobacionesCierre: nextClosure,
        horaRealCierre: resolvedCloseTime,
        vigilanciaCierrePor:
          stage === 'vigilancia' ? actor.nombreUsuario : target.vigilanciaCierrePor,
        observacionesCierre:
          stage === 'vigilancia' && comentario.trim()
            ? comentario.trim()
            : target.observacionesCierre || (allThreeApproved && comentario.trim() ? comentario.trim() : undefined),
        evidenciasCierre:
          evidencias.length > 0 ? [...target.evidenciasCierre, ...evidencias] : target.evidenciasCierre,
        bitacora: [logEntry, ...target.bitacora],
        updatedAt: nowIso,
      };

      let nextNotifications = prev.notifications;
      let nextDispatches = prev.alertDispatches;
      const alertsCfg = normalizeAlertsConfig(prev.config.alertasConfig);
      if (allThreeApproved) {
        nextNotifications = pushNotification(nextNotifications, {
          titulo: `Permiso ${target.folio} cerrado`,
          mensaje: `Cierre completado con las 3 aprobaciones (Supervisor, Quien realiza la actividad y Vigilancia) en ${target.area}.`,
          rolesDestino: [
            SystemRole.CONTRATISTA,
            SystemRole.SUPERVISOR,
            SystemRole.VIGILANCIA,
            SystemRole.SEGURIDAD,
            SystemRole.VALIDADOR_2,
            SystemRole.VALIDADOR_1,
            SystemRole.FACILITIES,
            SystemRole.ADMIN,
          ],
          contratistaIdDestino: target.contratistaId,
          supervisorNombreDestino: target.supervisorNombre,
          referenciaTipo: 'permit',
          referenciaId: target.id,
          severidad: 'success',
        });
      } else {
        const pendingRoles: SystemRole[] = [];
        const pendingNames: string[] = [];
        if (nextClosure.supervisor.decision !== 'Aprobado') {
          pendingRoles.push(SystemRole.SUPERVISOR);
          pendingNames.push('Supervisor');
        }
        if (nextClosure.ejecutante.decision !== 'Aprobado') {
          pendingRoles.push(SystemRole.CONTRATISTA);
          pendingNames.push('Quien realiza la actividad');
        }
        if (nextClosure.vigilancia.decision !== 'Aprobado') {
          pendingRoles.push(SystemRole.VIGILANCIA);
          pendingNames.push('Vigilancia');
        }

        const msg = `${actor.nombreUsuario} aprobó el cierre. Pendiente firma de cierre de: ${pendingNames.join(', ')}.`;
        nextNotifications = pushNotification(nextNotifications, {
          titulo: `Cierre parcial en ${target.folio} (${stageLabel})`,
          mensaje: msg,
          rolesDestino: Array.from(new Set([...pendingRoles, SystemRole.ADMIN])),
          contratistaIdDestino: target.contratistaId,
          supervisorNombreDestino: target.supervisorNombre,
          referenciaTipo: 'permit',
          referenciaId: target.id,
          severidad: 'info',
        });

        if (nextClosure.vigilancia.decision !== 'Aprobado') {
          const newDispatches = createAlertDispatches({
            alertsConfig: alertsCfg,
            users: prev.users,
            evento: 'vigilancia_cierre_actividad',
            rolesDestino: [SystemRole.VIGILANCIA, SystemRole.ADMIN],
            supervisorNombreDestino: target.supervisorNombre,
            asunto: `Vigilancia: cierre pendiente en ${target.folio}`,
            mensaje: `${msg} Área: ${target.area} (${target.contratistaRazonSocial}).`,
            referenciaTipo: 'permit',
            referenciaId: target.id,
            fecha: nowIso,
          });
          if (newDispatches.length > 0) {
            nextDispatches = [...newDispatches, ...nextDispatches].slice(0, 150);
          }
        }
      }

      return {
        ...prev,
        permits: prev.permits.map((p) => (p.id === permitId ? updated : p)),
        notifications: nextNotifications,
        alertDispatches: nextDispatches,
      };
    });
  };

  const closePermitExecution: AppContextValue['closePermitExecution'] = (
    permitId,
    horaRealCierre,
    observaciones,
    evidencias
  ) => {
    approvePermitClosure(permitId, 'vigilancia', observaciones, evidencias, horaRealCierre);
  };

  // Monitor active permits and alert Vigilancia 15 minutes before expiry (or when overdue)
  useEffect(() => {
    const checkExpiringPermits = () => {
      setState((prev) => {
        const thresholdMs = (prev.config.alertaVencimientoMinutos || 15) * 60000;
        const now = Date.now();
        const additions: AppNotification[] = [];
        const dispatchAdditions: AlertDispatchRecord[] = [];
        const alertsCfg = normalizeAlertsConfig(prev.config.alertasConfig);

        prev.permits.forEach((p) => {
          if (p.estado !== PermitStatus.EN_EJECUCION) return;
          const endMs = new Date(p.fechaFinEstimada).getTime();
          if (Number.isNaN(endMs)) return;
          const diffMs = endMs - now;

          if (diffMs > 0 && diffMs <= thresholdMs) {
            const warnId = `warn15_${p.id}`;
            if (!prev.notifications.some((n) => n.id === warnId)) {
              const minsLeft = Math.max(1, Math.ceil(diffMs / 60000));
              const title = `Alerta: ${p.folio} vence en ${minsLeft} min`;
              const msg = `El trabajo en ${p.area} (${p.contratistaRazonSocial}) está por alcanzar su hora fin estimada. Vigilancia debe verificar avance o coordinar cierre.`;
              if (!alertsCfg.habilitado || alertsCfg.reglas.vigilancia_cierre_actividad.inApp) {
                additions.push({
                  id: warnId,
                  fecha: new Date(now).toISOString(),
                  titulo: title,
                  mensaje: msg,
                  rolesDestino: [SystemRole.VIGILANCIA, SystemRole.SUPERVISOR, SystemRole.ADMIN],
                  supervisorNombreDestino: p.supervisorNombre,
                  referenciaTipo: 'permit',
                  referenciaId: p.id,
                  leidaPorRoles: [],
                  severidad: 'warning',
                });
              }
              dispatchAdditions.push(
                ...createAlertDispatches({
                  alertsConfig: alertsCfg,
                  users: prev.users,
                  evento: 'vigilancia_cierre_actividad',
                  rolesDestino: [SystemRole.VIGILANCIA, SystemRole.SUPERVISOR, SystemRole.ADMIN],
                  supervisorNombreDestino: p.supervisorNombre,
                  asunto: title,
                  mensaje: msg,
                  referenciaTipo: 'permit',
                  referenciaId: p.id,
                  fecha: new Date(now).toISOString(),
                })
              );
            }
          } else if (diffMs <= 0) {
            const overId = `overdue_${p.id}`;
            if (!prev.notifications.some((n) => n.id === overId)) {
              const title = `Tiempo vencido: ${p.folio}`;
              const msg = `El permiso en ${p.area} (${p.contratistaRazonSocial}) superó su hora límite estimada. Contactar al Supervisor y registrar cierre en Vigilancia.`;
              const roles = [
                SystemRole.VIGILANCIA,
                SystemRole.SUPERVISOR,
                SystemRole.SEGURIDAD,
                SystemRole.VALIDADOR_2,
                SystemRole.VALIDADOR_1,
                SystemRole.ADMIN,
              ];
              if (!alertsCfg.habilitado || alertsCfg.reglas.vigilancia_cierre_actividad.inApp) {
                additions.push({
                  id: overId,
                  fecha: new Date(now).toISOString(),
                  titulo: title,
                  mensaje: msg,
                  rolesDestino: roles,
                  supervisorNombreDestino: p.supervisorNombre,
                  referenciaTipo: 'permit',
                  referenciaId: p.id,
                  leidaPorRoles: [],
                  severidad: 'error',
                });
              }
              dispatchAdditions.push(
                ...createAlertDispatches({
                  alertsConfig: alertsCfg,
                  users: prev.users,
                  evento: 'vigilancia_cierre_actividad',
                  rolesDestino: roles,
                  supervisorNombreDestino: p.supervisorNombre,
                  asunto: title,
                  mensaje: msg,
                  referenciaTipo: 'permit',
                  referenciaId: p.id,
                  fecha: new Date(now).toISOString(),
                })
              );
            }
          }
        });

        if (additions.length === 0 && dispatchAdditions.length === 0) return prev;
        return {
          ...prev,
          notifications: [...additions, ...prev.notifications].slice(0, 80),
          alertDispatches: [...dispatchAdditions, ...prev.alertDispatches].slice(0, 150),
        };
      });
    };

    checkExpiringPermits();
    const intervalId = window.setInterval(checkExpiringPermits, 15000);
    return () => window.clearInterval(intervalId);
  }, []);

  const createOrUpdateChemical: AppContextValue['createOrUpdateChemical'] = (
    chemicalInput,
    submitForReview
  ) => {
    const nowIso = new Date().toISOString();
    let savedChemical!: ChemicalRequest;

    setState((prev) => {
      const actor = prev.session ?? GUEST_SESSION_FALLBACK;
      const existing = chemicalInput.id
        ? prev.chemicals.find((c) => c.id === chemicalInput.id)
        : undefined;

      const nextEstado = submitForReview ? ChemicalStatus.EN_REVISION : ChemicalStatus.BORRADOR;
      const folio =
        existing?.folio ||
        `QMC-${new Date().getFullYear()}-${String(13 + prev.chemicals.length).padStart(4, '0')}`;

      const resetApprovals = {
        seguridad: { decision: 'Pendiente' as PermitApprovalDecision },
        servicioMedico: { decision: 'Pendiente' as PermitApprovalDecision },
      };

      const isResubmittingCorrection = Boolean(
        existing &&
          (existing.estado === ChemicalStatus.REQUIERE_CORRECCION ||
            existing.aprobaciones.seguridad.decision === 'Corrección solicitada' ||
            existing.aprobaciones.servicioMedico.decision === 'Corrección solicitada')
      );

      const nextApprovals = !submitForReview
        ? existing
          ? existing.aprobaciones
          : resetApprovals
        : existing && isResubmittingCorrection
          ? {
              seguridad:
                existing.aprobaciones.seguridad.decision === 'Aprobado'
                  ? existing.aprobaciones.seguridad
                  : { decision: 'Pendiente' as PermitApprovalDecision },
              servicioMedico:
                existing.aprobaciones.servicioMedico.decision === 'Aprobado'
                  ? existing.aprobaciones.servicioMedico
                  : { decision: 'Pendiente' as PermitApprovalDecision },
            }
          : resetApprovals;

      const pendingAreas: string[] = [];
      if (nextApprovals.seguridad.decision !== 'Aprobado') pendingAreas.push('Seguridad');
      if (nextApprovals.servicioMedico.decision !== 'Aprobado') pendingAreas.push('Servicio Médico');

      const logEntry: AuditLogEntry = {
        id: generateId('log'),
        fecha: nowIso,
        usuario: actor.nombreUsuario,
        rol: actor.rol,
        accion: submitForReview
          ? existing
            ? isResubmittingCorrection
              ? `Alta de químico corregida y reenviada a ${pendingAreas.join(' y ')}`
              : 'Solicitud de alta de químico enviada a Seguridad y Servicio Médico'
            : 'Solicitud de alta de químico enviada a Seguridad y Servicio Médico'
          : 'Borrador de alta de químico guardado',
        estadoResultante: nextEstado,
      };

      if (existing) {
        savedChemical = {
          ...existing,
          ...chemicalInput,
          id: existing.id,
          folio,
          estado: nextEstado,
          aprobaciones: nextApprovals,
          bitacora: [logEntry, ...existing.bitacora],
          updatedAt: nowIso,
        };
      } else {
        savedChemical = {
          ...chemicalInput,
          id: generateId('chm'),
          folio,
          estado: nextEstado,
          aprobaciones: resetApprovals,
          bitacora: [logEntry],
          createdAt: nowIso,
          updatedAt: nowIso,
        };
      }

      let nextNotifications = prev.notifications;
      if (submitForReview) {
        const pendingRoles: SystemRole[] = [];
        if (nextApprovals.seguridad.decision !== 'Aprobado') {
          pendingRoles.push(SystemRole.SEGURIDAD, SystemRole.VALIDADOR_2);
        }
        if (nextApprovals.servicioMedico.decision !== 'Aprobado') {
          pendingRoles.push(SystemRole.SERVICIO_MEDICO);
        }

        nextNotifications = pushNotification(nextNotifications, {
          titulo: `Alta de químico ${savedChemical.folio} en revisión`,
          mensaje: `${savedChemical.nombreComercial} (${savedChemical.empresaSolicitante}) requiere revisión de ${pendingAreas.join(' y ')}.`,
          rolesDestino: Array.from(new Set([...pendingRoles, SystemRole.ADMIN])),
          referenciaTipo: 'chemical',
          referenciaId: savedChemical.id,
          severidad: 'info',
        });
      }

      return {
        ...prev,
        chemicals: existing
          ? prev.chemicals.map((c) => (c.id === existing.id ? savedChemical : c))
          : [savedChemical, ...prev.chemicals],
        notifications: nextNotifications,
      };
    });

    return savedChemical;
  };

  const reviewChemical: AppContextValue['reviewChemical'] = (
    chemicalId,
    stage,
    decision,
    comentario,
    adjuntos = []
  ) => {
    const nowIso = new Date().toISOString();
    setState((prev) => {
      const actor = prev.session ?? GUEST_SESSION_FALLBACK;
      const target = prev.chemicals.find((c) => c.id === chemicalId);
      if (!target) return prev;

      const stageLabel = stage === 'seguridad' ? 'Seguridad (EHS)' : 'Servicio Médico';
      const nextApprovals = {
        ...target.aprobaciones,
        [stage]: {
          decision,
          aprobadorNombre: actor.nombreUsuario,
          fecha: nowIso,
          comentario: comentario.trim() || undefined,
        },
      };

      let nextEstado = ChemicalStatus.EN_REVISION;
      if (decision === 'Rechazado') {
        nextEstado = ChemicalStatus.RECHAZADO;
      } else if (decision === 'Corrección solicitada') {
        nextEstado = ChemicalStatus.REQUIERE_CORRECCION;
      } else if (
        nextApprovals.seguridad.decision === 'Aprobado' &&
        nextApprovals.servicioMedico.decision === 'Aprobado'
      ) {
        nextEstado = ChemicalStatus.AUTORIZADO;
      }

      const logEntry: AuditLogEntry = {
        id: generateId('log'),
        fecha: nowIso,
        usuario: actor.nombreUsuario,
        rol: actor.rol,
        accion:
          nextEstado === ChemicalStatus.AUTORIZADO
            ? `Aprobación de ${stageLabel} — Químico Autorizado`
            : `${decision} por ${stageLabel}`,
        comentario: comentario.trim() || undefined,
        estadoResultante: nextEstado,
        adjuntos: adjuntos.length > 0 ? adjuntos : undefined,
      };

      const updated: ChemicalRequest = {
        ...target,
        aprobaciones: nextApprovals,
        estado: nextEstado,
        bitacora: [logEntry, ...target.bitacora],
        updatedAt: nowIso,
      };

      let nextNotifications = prev.notifications;
      if (nextEstado === ChemicalStatus.AUTORIZADO) {
        nextNotifications = pushNotification(nextNotifications, {
          titulo: `Químico ${target.folio} Autorizado`,
          mensaje: `${target.nombreComercial} cuenta con aprobación de Seguridad y Servicio Médico para uso en planta.`,
          rolesDestino: [
            SystemRole.CONTRATISTA,
            SystemRole.SEGURIDAD,
            SystemRole.VALIDADOR_2,
            SystemRole.SERVICIO_MEDICO,
            SystemRole.SUPERVISOR,
            SystemRole.ADMIN,
          ],
          contratistaIdDestino: target.contratistaId,
          referenciaTipo: 'chemical',
          referenciaId: target.id,
          severidad: 'success',
        });
      } else if (decision === 'Rechazado' || decision === 'Corrección solicitada') {
        nextNotifications = pushNotification(nextNotifications, {
          titulo: `${target.folio}: ${decision} (${stageLabel})`,
          mensaje: comentario || 'Revisar observaciones registradas en el alta de químico.',
          rolesDestino: [SystemRole.CONTRATISTA, SystemRole.SUPERVISOR, SystemRole.ADMIN],
          contratistaIdDestino: target.contratistaId,
          referenciaTipo: 'chemical',
          referenciaId: target.id,
          severidad: decision === 'Rechazado' ? 'error' : 'warning',
        });
      } else {
        const pendingRoles =
          nextApprovals.seguridad.decision !== 'Aprobado'
            ? [SystemRole.SEGURIDAD, SystemRole.VALIDADOR_2]
            : [SystemRole.SERVICIO_MEDICO];
        nextNotifications = pushNotification(nextNotifications, {
          titulo: `${target.folio} aprobado por ${stageLabel}`,
          mensaje: `${actor.nombreUsuario} aprobó ${target.nombreComercial}. Pendiente dictamen de ${
            nextApprovals.seguridad.decision !== 'Aprobado' ? 'Seguridad' : 'Servicio Médico'
          }.`,
          rolesDestino: [...pendingRoles, SystemRole.CONTRATISTA, SystemRole.ADMIN],
          contratistaIdDestino: target.contratistaId,
          referenciaTipo: 'chemical',
          referenciaId: target.id,
          severidad: 'info',
        });
      }

      return {
        ...prev,
        chemicals: prev.chemicals.map((c) => (c.id === chemicalId ? updated : c)),
        notifications: nextNotifications,
      };
    });
  };

  const updateConfig = (next: SystemConfig) => {
    setState((prev) => ({ ...prev, config: next }));
  };

  const markNotificationRead = (id: string) => {
    setState((prev) => {
      const actor = prev.session;
      if (!actor) return prev;
      return {
        ...prev,
        notifications: prev.notifications.map((n) =>
          n.id === id && !n.leidaPorRoles.includes(actor.rol)
            ? { ...n, leidaPorRoles: [...n.leidaPorRoles, actor.rol] }
            : n
        ),
      };
    });
  };

  const markAllNotificationsRead = () => {
    setState((prev) => {
      const actor = prev.session;
      if (!actor) return prev;
      return {
        ...prev,
        notifications: prev.notifications.map((n) =>
          n.leidaPorRoles.includes(actor.rol)
            ? n
            : { ...n, leidaPorRoles: [...n.leidaPorRoles, actor.rol] }
        ),
      };
    });
  };

  const resetDemoData = () => {
    const fresh: PersistedState = {
      contractors: SEED_CONTRACTORS,
      permits: SEED_PERMITS,
      chemicals: SEED_CHEMICALS,
      notifications: SEED_NOTIFICATIONS,
      alertDispatches: [],
      config: {
        ...DEFAULT_CONFIG,
        alertasConfig: DEFAULT_ALERTS_CONFIG,
      },
      users: SEED_USERS,
      invites: SEED_INVITES,
      session: state.session,
    };
    setState(fresh);
  };

  return (
    <AppContext.Provider
      value={{
        contractors,
        permits,
        chemicals,
        notifications,
        alertDispatches: state.alertDispatches,
        config,
        users,
        invites,
        isAuthenticated,
        session,
        activePermissions,
        visibleContractors,
        visiblePermits,
        visibleChemicals,
        roleNotifications,
        unreadCount,
        activeContractorProfile,
        login,
        logout,
        createUserAccount,
        updateUserDetails,
        updateUserPermissions,
        toggleUserActive,
        resetUserPassword,
        updateAlertsConfig,
        updateAlertDispatchStatus,
        triggerTestAlert,
        clearAlertDispatches,
        createContractorInvite,
        revokeContractorInvite,
        registerContractorWithInvite,
        switchRole,
        saveContractor,
        validateContractor,
        createOrUpdatePermit,
        reviewPermit,
        savePermitMedicalChecks,
        addPermitComment,
        startPermitExecution,
        requestActivityReview,
        submitActivityReviewPhoto,
        uploadCleanAreaPhoto,
        approvePermitClosure,
        closePermitExecution,
        createOrUpdateChemical,
        reviewChemical,
        updateConfig,
        markNotificationRead,
        markAllNotificationsRead,
        resetDemoData,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useApp debe utilizarse dentro de AppProvider');
  }
  return ctx;
}
