export enum SystemRole {
  CONTRATISTA = 'CONTRATISTA',
  VALIDADOR_1 = 'VALIDADOR_1',
  VALIDADOR_2 = 'VALIDADOR_2',
  SUPERVISOR = 'SUPERVISOR',
  FACILITIES = 'FACILITIES',
  SEGURIDAD = 'SEGURIDAD',
  SERVICIO_MEDICO = 'SERVICIO_MEDICO',
  VIGILANCIA = 'VIGILANCIA',
  ADMIN = 'ADMIN',
}

export enum ContractorStatus {
  BORRADOR = 'Borrador',
  EN_VALIDACION = 'En validación de contratista',
  AUTORIZADO = 'Contratista Autorizado',
  RECHAZADO = 'Rechazado / Cancelado',
}

export enum PermitStatus {
  BORRADOR = 'Borrador',
  EN_REVISION = 'Permiso en revisión',
  REQUIERE_CORRECCION = 'Requiere corrección',
  AUTORIZADO = 'Permiso Autorizado',
  EN_EJECUCION = 'En ejecución',
  CERRADO = 'Cerrado',
  RECHAZADO = 'Rechazado / Cancelado',
}

export enum ChemicalStatus {
  BORRADOR = 'Borrador',
  EN_REVISION = 'En revisión (Seguridad y Servicio Médico)',
  REQUIERE_CORRECCION = 'Requiere corrección',
  AUTORIZADO = 'Químico Autorizado',
  RECHAZADO = 'Rechazado',
}

export type ValidationDecision = 'Pendiente' | 'Aprobado' | 'Rechazado';
export type PermitApprovalDecision = 'Pendiente' | 'Aprobado' | 'Rechazado' | 'Corrección solicitada';

export interface AttachmentFile {
  id: string;
  nombre: string;
  tipoMime: string;
  tamanoBytes: number;
  dataUrl: string;
  subidoPor: string;
  fechaSubida: string;
}

export interface ContractorCourse {
  id: string;
  nombreCurso: string;
  fechaVigencia: string;
  archivo?: AttachmentFile;
}

export interface ContractorOtherDoc {
  id: string;
  tipoDocumento: string;
  descripcion: string;
  archivo?: AttachmentFile;
}

export interface ContractorWorker {
  id: string;
  nombreCompleto: string;
  puesto: string;
  nss: string;
  curp?: string;
  cursos?: ContractorCourse[];
  cursosDc3?: string;
  activo: boolean;
}

export interface ValidationStep {
  decision: ValidationDecision;
  validadorNombre?: string;
  fecha?: string;
  comentario?: string;
}

export interface AuditLogEntry {
  id: string;
  fecha: string;
  usuario: string;
  rol: SystemRole;
  accion: string;
  comentario?: string;
  estadoResultante?: string;
  adjuntos?: AttachmentFile[];
}

export interface ContractorProfile {
  id: string;
  nombreCompleto: string;
  razonSocial: string;
  rfc: string;
  regimenFiscal: string;
  domicilioFiscal: string;
  telefono: string;
  email: string;
  contactoEmergencia: string;
  telefonoEmergencia: string;
  cursos: ContractorCourse[];
  imss: {
    numeroRegistroPatronal: string;
    fechaPago: string;
    fechaVigenciaSua?: string;
    folio: string;
    archivo?: AttachmentFile;
    suaArchivo?: AttachmentFile;
  };
  trabajadores: ContractorWorker[];
  otrosDocumentos?: ContractorOtherDoc[];
  estado: ContractorStatus;
  validacion1: ValidationStep;
  validacion2: ValidationStep;
  bitacora: AuditLogEntry[];
  updatedAt: string;
  contactoEmpresaNombre?: string;
  contactoEmpresaRol?: string;
  inviteToken?: string;
}

export interface PermitWorker {
  id: string;
  nombre: string;
  puesto: string;
  autorizado: boolean;
}

export interface ApprovalStage {
  decision: PermitApprovalDecision;
  aprobadorNombre?: string;
  fecha?: string;
  comentario?: string;
}

export interface WorkerMedicalCheck {
  workerId: string;
  nombre: string;
  presionArterial: string;
  frecuenciaCardiaca?: string;
  apto: boolean;
  observaciones?: string;
}

export interface MedicalValidationData {
  presionArterialResumen?: string;
  evaluacionesTrabajadores: WorkerMedicalCheck[];
  observacionesMedicas?: string;
  fechaValoracion: string;
}

export type SpecialFormKey = 'alturas' | 'confinados' | 'energia_viva' | 'energia_parcial';

export interface AlturasFormData {
  alturaMaximaMetros: string;
  equipoAcceso: string;
  puntoAnclajeVerificado: boolean;
  arnesInspeccionado: boolean;
  delimitacionInferior: boolean;
  planRescateAlturas: string;
}

export interface ConfinadosFormData {
  clasificacionEspacio: string;
  o2Porcentaje: string;
  lelPorcentaje: string;
  h2sPpm: string;
  coPpm: string;
  equipoDetectorGases: string;
  ventilacionForzada: boolean;
  vigiaExteriorNombre: string;
  medioComunicacion: string;
  equipoRescate: string;
}

export interface EnergiaVivaFormData {
  justificacionTrabajoEnergizado: string;
  nivelTension: string;
  fronteraAproximacion: string;
  herramientaAislada1000V: boolean;
  eppArcFlashGuantes: boolean;
  tapeteYAcompanamiento: boolean;
}

export interface EnergiaParcialFormData {
  fuentesEnergiaIdentificadas: string;
  equiposAislados: string;
  equiposPermanecenActivos: string;
  candadosYEtiquetasAplicados: boolean;
  verificacionEnergiaCero: boolean;
  barrerasAislamiento: string;
}

export interface SpecializedPermitForms {
  alturas?: AlturasFormData;
  confinados?: ConfinadosFormData;
  energia_viva?: EnergiaVivaFormData;
  energia_parcial?: EnergiaParcialFormData;
}

export type ClosureStageKey = 'supervisor' | 'ejecutante' | 'vigilancia';

export interface ClosureApprovalStage {
  decision: 'Pendiente' | 'Aprobado';
  aprobadorNombre?: string;
  fecha?: string;
  comentario?: string;
}

export interface ActivityReviewRecord {
  estado: 'solicitada' | 'completada';
  solicitadoPor?: string;
  fechaSolicitud?: string;
  instrucciones?: string;
  foto?: AttachmentFile;
  observaciones?: string;
  enviadoPor?: string;
  fechaEnvio?: string;
}

export interface CleanAreaEvidence {
  foto: AttachmentFile;
  observaciones?: string;
  subidoPor: string;
  fecha: string;
}

export interface WorkPermit {
  id: string;
  folio: string;
  contratistaId: string;
  contratistaNombre: string;
  contratistaRazonSocial: string;
  // Paso 1
  area: string;
  lugarEspecifico: string;
  fechaInicio: string;
  fechaFinEstimada: string;
  duracionTexto: string;
  supervisorNombre: string;
  descripcionGeneral: string;
  // Paso 2
  descripcionDetallada: string;
  procedimientoPasos: string[];
  equiposHerramientas: string;
  riesgosAplican: string[];
  controlesSeguridad: string;
  eppRequerido: string[];
  eppAdicional: string;
  personalParticipante: PermitWorker[];
  documentosAdicionales: string[];
  archivosAdjuntos: AttachmentFile[];
  // Formularios adicionales especializados
  formulariosEspeciales?: SpecializedPermitForms;
  // Aprobaciones de apertura
  estado: PermitStatus;
  aprobaciones: {
    supervisor: ApprovalStage;
    facilities: ApprovalStage;
    seguridad: ApprovalStage;
    servicioMedico?: ApprovalStage;
  };
  validacionMedica?: MedicalValidationData;
  // Revisión de la actividad durante la vigencia (obligatoria con foto antes de cerrar)
  revisionActividad?: ActivityReviewRecord;
  // Evidencia de área limpia cargada por el contratista para cerrar el permiso
  evidenciaAreaLimpia?: CleanAreaEvidence;
  // Aprobaciones de cierre (Supervisor, Quien realiza la actividad, Vigilancia)
  aprobacionesCierre?: {
    supervisor: ClosureApprovalStage;
    ejecutante: ClosureApprovalStage;
    vigilancia: ClosureApprovalStage;
  };
  // Vigilancia
  horaRealInicio?: string;
  vigilanciaInicioPor?: string;
  horaRealCierre?: string;
  vigilanciaCierrePor?: string;
  observacionesCierre?: string;
  evidenciasCierre: AttachmentFile[];
  // Trazabilidad
  bitacora: AuditLogEntry[];
  createdAt: string;
  updatedAt: string;
}

export interface ChemicalRequest {
  id: string;
  folio: string;
  contratistaId?: string;
  solicitanteNombre: string;
  empresaSolicitante: string;
  motivoSolicitud: string;
  tiempoUso: string;
  nombreComercial: string;
  nombreQuimico: string;
  tipoContenedor: string;
  nombreProveedor: string;
  maneraUso: string;
  consumoEstimado: string;
  comentariosGenerales: string;
  hojaSeguridadEspanol: 'Sí' | 'No';
  hojaSeguridadArchivo?: AttachmentFile;
  estadoFisico: string;
  eppRequerido: string[];
  eppAdicional?: string;
  pictogramas: string[];
  descripcionRiesgos: string;
  impactosAmbientales: string;
  residuoGeneradoTipo: string;
  cualResiduoGenerado: string;
  aspectosSaludSeguridad: string;
  accionesMinimizarEhs: string;
  danosSalud: string;
  viasExposicion: string[];
  efectosExposicion: string[];
  implicaDanoSalud: 'Sí' | 'No';
  cualDanoMencionado: string;
  puedeMitigar: 'Sí' | 'No';
  accionesMitigacion: string;
  razonNoMitigable: string;
  comentarioAdicional: string;
  estado: ChemicalStatus;
  aprobaciones: {
    seguridad: ApprovalStage;
    servicioMedico: ApprovalStage;
  };
  bitacora: AuditLogEntry[];
  createdAt: string;
  updatedAt: string;
}

export interface AppNotification {
  id: string;
  fecha: string;
  titulo: string;
  mensaje: string;
  rolesDestino: SystemRole[];
  contratistaIdDestino?: string;
  supervisorNombreDestino?: string;
  referenciaTipo: 'contractor' | 'permit' | 'chemical';
  referenciaId: string;
  leidaPorRoles: SystemRole[];
  severidad: 'info' | 'success' | 'warning' | 'error';
}

export type AlertEventKey =
  | 'contratista_aprobado'
  | 'permiso_requiere_autorizacion'
  | 'vigilancia_cierre_actividad';

export interface AlertRuleConfig {
  activo: boolean;
  correo: boolean;
  mensajeria: boolean;
  inApp: boolean;
}

export interface NotificationAlertsConfig {
  habilitado: boolean;
  webhookCorreoUrl?: string;
  webhookMensajeriaUrl?: string;
  reglas: Record<AlertEventKey, AlertRuleConfig>;
}

export type AlertChannel = 'correo' | 'mensajeria';

export type AlertDispatchStatus =
  | 'en_cola'
  | 'abierto_cliente'
  | 'copiado'
  | 'enviado_webhook'
  | 'error_webhook';

export interface AlertDispatchRecord {
  id: string;
  fecha: string;
  evento: AlertEventKey;
  canal: AlertChannel;
  destinatarioNombre: string;
  destinatarioRol: SystemRole;
  contactoDestino: string;
  asunto: string;
  mensaje: string;
  referenciaTipo: 'contractor' | 'permit' | 'chemical';
  referenciaId: string;
  estado: AlertDispatchStatus;
  detalleError?: string;
}

export interface SystemConfig {
  modoAprobacion: 'paralelo' | 'secuencial';
  areasDisponibles: string[];
  supervisoresRegistrados: string[];
  catalogoRiesgos: string[];
  catalogoEpp: string[];
  alertaVencimientoMinutos: number;
  alertasConfig?: NotificationAlertsConfig;
}

export interface UserPermissions {
  // Accesos a módulos en la navegación
  accesoContratistas: boolean;
  accesoPermisos: boolean;
  accesoQuimicos: boolean;
  accesoVigilancia: boolean;
  accesoConfiguracion: boolean;
  // Privilegios de Contratistas
  invitarContratistas: boolean;
  validarContratista1: boolean;
  validarContratista2: boolean;
  // Privilegios de Permisos de Trabajo
  aprobarPermisoSupervisor: boolean;
  aprobarPermisoFacilities: boolean;
  aprobarPermisoSeguridad: boolean;
  aprobarPermisoServicioMedico: boolean;
  verDc3EnPermiso: boolean;
  revisarActividadEnEjecucion: boolean;
  cerrarPermisoSupervisor: boolean;
  // Privilegios de Químicos
  crearQuimicos: boolean;
  aprobarQuimicoSeguridad: boolean;
  aprobarQuimicoServicioMedico: boolean;
  // Privilegios de Vigilancia (Caseta)
  operarVigilancia: boolean;
}

export interface DemoUserSession {
  userId?: string;
  username?: string;
  rol: SystemRole;
  nombreUsuario: string;
  contratistaId?: string;
  supervisorNombre?: string;
  permisos?: UserPermissions;
}

export interface UserAccount {
  id: string;
  username: string;
  nombreCompleto: string;
  email?: string;
  telefono?: string;
  rol: SystemRole;
  contratistaId?: string;
  supervisorNombre?: string;
  permisos?: UserPermissions;
  passwordSalt: string;
  passwordHash: string;
  passwordUpdatedAt?: string;
  activo: boolean;
  createdAt: string;
}

export interface ContractorInvite {
  id: string;
  token: string;
  creadoPorNombre: string;
  creadoPorRol: SystemRole;
  creadoPorEmail?: string;
  empresaSugerida?: string;
  emailDestino?: string;
  notaContacto?: string;
  fechaCreacion: string;
  fechaExpiracion: string;
  estado: 'Activo' | 'Utilizado' | 'Revocado';
  usadoPorContratistaId?: string;
  usadoFecha?: string;
}
