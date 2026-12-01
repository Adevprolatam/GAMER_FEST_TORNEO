export const TOURNAMENT_STATES = ['DRAFT', 'OPEN', 'CHECK_IN', 'READY', 'IN_PROGRESS', 'PAUSED', 'FINISHED', 'CANCELLED'] as const;
export type TournamentLifecycleState = typeof TOURNAMENT_STATES[number];

export const PRE_START_STATES = new Set<TournamentLifecycleState>(['DRAFT', 'OPEN', 'CHECK_IN', 'READY']);
const TERMINAL_STATES = new Set<TournamentLifecycleState>(['FINISHED', 'CANCELLED']);
const RUNNING_STATES = new Set<TournamentLifecycleState>(['IN_PROGRESS', 'PAUSED']);
const PROTECTED_MATCH_STATES = new Set(['IN_PROGRESS', 'FINISHED']);

export type LifecycleOperation = 'canSelectParticipants' | 'canGenerateStructure' | 'canEditOrganization' | 'canSaveDraft' | 'canPublishOrganization' | 'canScheduleMatch' | 'canStartCompetition' | 'canRegisterResult' | 'canCorrectResult' | 'canEditConfiguration' | 'canResetOrganization' | 'canDeleteDraft' | 'canArchiveCompetition' | 'canRestoreCompetition' | 'canReopenCompetition' | 'canCancelCompetition' | 'canDuplicateCompetition';

export interface LifecycleContext {
  tournamentStatus: string;
  publicationState?: string | null;
  hasOfficialOrganization?: boolean;
  hasOrganization?: boolean;
  officialMatches?: Array<{ status?: string; result?: { status?: string } | null; publicationState?: string }>;
  match?: { status?: string; result?: { status?: string } | null };
  correctionReason?: string | null;
  archived?: boolean;
  hasReservations?: boolean;
}

export interface LifecycleDecision {
  allowed: boolean;
  code: string;
  message: string;
  requiresReview?: boolean;
  reviewMessage?: string;
}

const decision = (allowed: boolean, code: string, message: string, extra: Partial<LifecycleDecision> = {}): LifecycleDecision => ({ allowed, code, message, ...extra });
const stateOf = (context: LifecycleContext) => String(context.tournamentStatus || '') as TournamentLifecycleState;
const isPreStart = (context: LifecycleContext) => PRE_START_STATES.has(stateOf(context));
const hasProtectedMatches = (context: LifecycleContext) => (context.officialMatches || []).some((match) => PROTECTED_MATCH_STATES.has(String(match.status)) || ['CONFIRMED', 'CORRECTED'].includes(String(match.result?.status)));
const hasOfficialMatches = (context: LifecycleContext) => Boolean(context.officialMatches?.length);
const preparationLock = (operation: LifecycleOperation, state: TournamentLifecycleState): LifecycleDecision => {
  const labels: Record<LifecycleOperation, [string, string]> = {
    canSelectParticipants: ['PARTICIPANT_SELECTION_LOCKED', 'La competición no permite modificar participantes.'],
    canGenerateStructure: ['STRUCTURE_GENERATION_LOCKED', 'La competición no permite generar ni redistribuir la estructura.'],
    canEditOrganization: ['ORGANIZATION_EDIT_LOCKED', 'La organización de la competición es de solo lectura.'],
    canSaveDraft: ['ORGANIZATION_EDIT_LOCKED', 'El borrador de la organización es de solo lectura.'],
    canPublishOrganization: ['PUBLICATION_LOCKED', 'La organización no se puede publicar en este estado.'],
    canScheduleMatch: ['SCHEDULING_LOCKED', 'La agenda no se puede modificar en este estado.'],
    canStartCompetition: ['START_REQUIRES_READY', 'La competición no puede iniciar en este estado.'],
    canRegisterResult: ['RESULT_REQUIRES_STARTED_COMPETITION', 'No se pueden registrar resultados en este estado.'],
    canCorrectResult: ['CORRECTION_LOCKED', 'Los resultados son de solo lectura en este estado.'],
    canEditConfiguration: ['CONFIGURATION_EDIT_LOCKED', 'La configuración no se puede editar en este estado.'],
    canResetOrganization: ['ORGANIZATION_RESET_LOCKED', 'La organización no se puede reiniciar en este estado.'],
    canDeleteDraft: ['DRAFT_DELETE_LOCKED', 'El borrador no se puede eliminar porque tiene dependencias protegidas.'],
    canArchiveCompetition: ['ARCHIVE_LOCKED', 'La competición no se puede archivar en este estado.'],
    canRestoreCompetition: ['RESTORE_LOCKED', 'La competición no se puede restaurar en este estado.'],
    canReopenCompetition: ['REOPEN_LOCKED', 'La competición no se puede reabrir en este estado.'],
    canCancelCompetition: ['CANCEL_LOCKED', 'La competición no se puede cancelar en este estado.'],
    canDuplicateCompetition: ['DUPLICATE_LOCKED', 'La competición no se puede duplicar en este estado.'],
  };
  const [genericCode, genericMessage] = labels[operation];
  const stateMessages: Record<LifecycleOperation, string> = {
    canSelectParticipants: 'no se pueden modificar sus participantes.',
    canGenerateStructure: 'no se puede generar ni redistribuir su estructura.',
    canEditOrganization: 'su organización es de solo lectura.',
    canSaveDraft: 'su borrador es de solo lectura.',
    canPublishOrganization: 'no se puede publicar su organización.',
    canScheduleMatch: 'su agenda es de solo lectura.',
    canStartCompetition: 'no puede iniciar.',
    canRegisterResult: 'no admite nuevos resultados.',
    canCorrectResult: 'sus resultados son de solo lectura.',
    canEditConfiguration: 'su configuración es de solo lectura.',
    canResetOrganization: 'su organización no se puede reiniciar.',
    canDeleteDraft: 'el borrador no se puede eliminar.',
    canArchiveCompetition: 'no se puede archivar.',
    canRestoreCompetition: 'no se puede restaurar.',
    canReopenCompetition: 'no se puede reabrir.',
    canCancelCompetition: 'no se puede cancelar.',
    canDuplicateCompetition: 'no se puede duplicar.',
  };
  if (state === 'CANCELLED') return decision(false, 'COMPETITION_CANCELLED_READ_ONLY', `La competición está cancelada; ${stateMessages[operation]}`);
  if (state === 'FINISHED') return decision(false, 'COMPETITION_FINISHED_READ_ONLY', `La competición está finalizada; ${stateMessages[operation]}`);
  if (state === 'IN_PROGRESS' || state === 'PAUSED') return decision(false, 'COMPETITION_STARTED_READ_ONLY', `La competición ya inició; ${stateMessages[operation]}`);
  return decision(false, genericCode, genericMessage);
};

export function evaluateLifecycleOperation(operation: LifecycleOperation, context: LifecycleContext): LifecycleDecision {
  const state = stateOf(context);
  if (!TOURNAMENT_STATES.includes(state)) return decision(false, 'UNKNOWN_TOURNAMENT_STATE', 'La competición tiene un estado no reconocido por el ciclo de vida.');

  if (operation === 'canSelectParticipants') {
    if (!isPreStart(context)) return preparationLock(operation, state);
    return decision(true, 'PARTICIPANT_SELECTION_ALLOWED', 'La selección de participantes está disponible.', { requiresReview: hasOfficialMatches(context), reviewMessage: hasOfficialMatches(context) ? 'La selección cambió después de crear una estructura; revisa asignaciones antes de publicar.' : undefined });
  }

  if (operation === 'canGenerateStructure') {
    if (!isPreStart(context)) return preparationLock(operation, state);
    if (hasProtectedMatches(context)) return decision(false, 'PROTECTED_MATCHES_EXIST', 'No se puede regenerar la estructura porque existen partidas oficiales iniciadas o finalizadas.');
    if (context.hasOrganization || hasOfficialMatches(context)) return decision(false, 'ORGANIZATION_ALREADY_GENERATED', 'Ya existe una organización o estructura oficial. Revisa el borrador existente para evitar redistribuir partidas automáticamente.');
    return decision(true, 'STRUCTURE_GENERATION_ALLOWED', 'La estructura se puede generar.');
  }

  if (operation === 'canEditOrganization' || operation === 'canSaveDraft') {
    if (!isPreStart(context)) return preparationLock(operation, state);
    if (hasProtectedMatches(context)) return decision(false, 'PROTECTED_MATCHES_EXIST', 'La organización está protegida porque existen partidas oficiales iniciadas o finalizadas.');
    return decision(true, 'ORGANIZATION_EDIT_ALLOWED', 'El borrador se puede editar.');
  }

  if (operation === 'canPublishOrganization') {
    if (!isPreStart(context)) return preparationLock(operation, state);
    if (hasProtectedMatches(context)) return decision(false, 'PROTECTED_MATCHES_EXIST', 'No se puede publicar una modificación que afecte partidas oficiales iniciadas o finalizadas.');
    return decision(true, 'PUBLICATION_ALLOWED', 'La organización se puede publicar.');
  }

  if (operation === 'canScheduleMatch') {
    if (TERMINAL_STATES.has(state)) return decision(false, 'SCHEDULING_LOCKED', 'No se puede planificar una competición finalizada o cancelada.');
    if (!context.match || ['FINISHED', 'CANCELLED'].includes(String(context.match.status))) return decision(false, 'MATCH_SCHEDULING_LOCKED', 'La partida ya no admite planificación.');
    return decision(true, 'SCHEDULING_ALLOWED', 'La partida se puede planificar.');
  }

  if (operation === 'canStartCompetition') {
    if (state !== 'READY') return decision(false, 'START_REQUIRES_READY', 'La competición debe estar preparada antes de iniciar.');
    if (context.publicationState !== 'PUBLISHED' && !context.hasOfficialOrganization && !hasOfficialMatches(context)) return decision(false, 'START_REQUIRES_PUBLICATION', 'Publica la organización antes de iniciar la competición.');
    return decision(true, 'START_ALLOWED', 'La competición se puede iniciar.');
  }

  if (operation === 'canRegisterResult') {
    if (!RUNNING_STATES.has(state)) return decision(false, 'RESULT_REQUIRES_STARTED_COMPETITION', 'Solo se pueden registrar resultados cuando la competición está en curso.');
    if (!context.match || ['FINISHED', 'CANCELLED'].includes(String(context.match.status))) return decision(false, 'RESULT_LOCKED', 'La partida ya no admite un resultado nuevo.');
    return decision(true, 'RESULT_ALLOWED', 'El resultado se puede registrar.');
  }

  if (operation === 'canCorrectResult') {
    if (TERMINAL_STATES.has(state) && state === 'CANCELLED') return decision(false, 'CORRECTION_LOCKED', 'Una competición cancelada es de solo lectura.');
    if (!context.match || String(context.match.status) !== 'FINISHED') return decision(false, 'CORRECTION_REQUIRES_FINISHED_MATCH', 'La corrección solo aplica a una partida finalizada.');
    if (!context.correctionReason?.trim()) return decision(false, 'CORRECTION_REASON_REQUIRED', 'Una corrección requiere un motivo.');
    return decision(true, 'CORRECTION_ALLOWED', 'La corrección se puede registrar.');
  }

  if (operation === 'canEditConfiguration' || operation === 'canResetOrganization') {
    if (!isPreStart(context)) return preparationLock(operation, state);
    if (operation === 'canResetOrganization' && !context.hasOrganization) return decision(false, 'ORGANIZATION_RESET_NOT_AVAILABLE', 'No existe una organización que se pueda reiniciar.');
    if (hasProtectedMatches(context)) return decision(false, 'PROTECTED_MATCHES_EXIST', 'La configuración está protegida porque existen partidas oficiales iniciadas o finalizadas.');
    return decision(true, operation === 'canEditConfiguration' ? 'CONFIGURATION_EDIT_ALLOWED' : 'ORGANIZATION_RESET_ALLOWED', operation === 'canEditConfiguration' ? 'La configuración se puede editar.' : 'La organización se puede reiniciar.');
  }

  if (operation === 'canDeleteDraft') {
    if (state !== 'DRAFT') return preparationLock(operation, state);
    if (hasOfficialMatches(context) || context.hasReservations) return decision(false, 'DRAFT_DEPENDENCIES_EXIST', 'El borrador tiene partidas, resultados o reservas protegidas y no se puede eliminar.');
    return decision(true, 'DRAFT_DELETE_ALLOWED', 'El borrador se puede eliminar definitivamente.');
  }

  if (operation === 'canArchiveCompetition') {
    if (context.archived) return decision(false, 'ALREADY_ARCHIVED', 'La competición ya está archivada.');
    if (state === 'CANCELLED') return decision(false, 'CANCELLED_USE_REOPEN', 'Una competición cancelada debe reabrirse explícitamente antes de archivarse.');
    return decision(true, 'ARCHIVE_ALLOWED', 'La competición se puede archivar sin alterar su historial.');
  }

  if (operation === 'canRestoreCompetition') {
    if (!context.archived) return decision(false, 'NOT_ARCHIVED', 'La competición no está archivada.');
    return decision(true, 'RESTORE_ALLOWED', 'La competición se puede restaurar conservando su estado competitivo.');
  }

  if (operation === 'canReopenCompetition') {
    if (state !== 'CANCELLED') return decision(false, 'REOPEN_REQUIRES_CANCELLED', 'Solo se puede reabrir una competición cancelada.');
    if (hasOfficialMatches(context) || hasProtectedMatches(context) || context.hasReservations) return decision(false, 'REOPEN_PROTECTED_ACTIVITY', 'No se puede reabrir porque existen partidas, resultados o reservas protegidas.');
    return decision(true, 'REOPEN_ALLOWED', 'La competición puede volver a borrador para una reapertura explícita.');
  }

  if (operation === 'canCancelCompetition') {
    if (!isPreStart(context)) return preparationLock(operation, state);
    return decision(true, 'CANCEL_ALLOWED', 'La competición se puede cancelar con un motivo obligatorio.');
  }

  if (operation === 'canDuplicateCompetition') {
    if (RUNNING_STATES.has(state)) return preparationLock(operation, state);
    return decision(true, 'DUPLICATE_ALLOWED', 'La competición se puede duplicar como borrador.');
  }

  return decision(false, 'OPERATION_NOT_RECOGNIZED', 'La operación no está reconocida por el ciclo de vida competitivo.');
}

export function lifecycleOperationPolicies(context: LifecycleContext): Record<LifecycleOperation, LifecycleDecision> {
  return {
    canSelectParticipants: evaluateLifecycleOperation('canSelectParticipants', context),
    canGenerateStructure: evaluateLifecycleOperation('canGenerateStructure', context),
    canEditOrganization: evaluateLifecycleOperation('canEditOrganization', context),
    canSaveDraft: evaluateLifecycleOperation('canSaveDraft', context),
    canPublishOrganization: evaluateLifecycleOperation('canPublishOrganization', context),
    canScheduleMatch: evaluateLifecycleOperation('canScheduleMatch', context),
    canStartCompetition: evaluateLifecycleOperation('canStartCompetition', context),
    canRegisterResult: evaluateLifecycleOperation('canRegisterResult', context),
    canCorrectResult: evaluateLifecycleOperation('canCorrectResult', context),
    canEditConfiguration: evaluateLifecycleOperation('canEditConfiguration', context),
    canResetOrganization: evaluateLifecycleOperation('canResetOrganization', context),
    canDeleteDraft: evaluateLifecycleOperation('canDeleteDraft', context),
    canArchiveCompetition: evaluateLifecycleOperation('canArchiveCompetition', context),
    canRestoreCompetition: evaluateLifecycleOperation('canRestoreCompetition', context),
    canReopenCompetition: evaluateLifecycleOperation('canReopenCompetition', context),
    canCancelCompetition: evaluateLifecycleOperation('canCancelCompetition', context),
    canDuplicateCompetition: evaluateLifecycleOperation('canDuplicateCompetition', context),
  };
}
