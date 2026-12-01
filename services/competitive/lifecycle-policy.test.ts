import { describe, expect, it } from 'vitest';
import { evaluateLifecycleOperation, lifecycleOperationPolicies } from './lifecycle-policy.service.js';

describe('competitive lifecycle policy', () => {
  it('allows preparation in OPEN without allowing results before start', () => {
    const policy = lifecycleOperationPolicies({ tournamentStatus: 'OPEN', publicationState: 'DRAFT' });
    expect(policy.canSelectParticipants.allowed).toBe(true);
    expect(policy.canGenerateStructure.allowed).toBe(true);
    expect(policy.canSaveDraft.allowed).toBe(true);
    expect(policy.canPublishOrganization.allowed).toBe(true);
    expect(policy.canScheduleMatch.allowed).toBe(false);
    expect(policy.canRegisterResult.allowed).toBe(false);
  });

  it('requires publication before starting and separates it from tournament status', () => {
    expect(evaluateLifecycleOperation('canStartCompetition', { tournamentStatus: 'READY', publicationState: 'DRAFT' }).code).toBe('START_REQUIRES_PUBLICATION');
    expect(evaluateLifecycleOperation('canStartCompetition', { tournamentStatus: 'READY', publicationState: 'PUBLISHED' }).allowed).toBe(true);
  });

  it('does not regenerate an existing organization and warns on later participant selection', () => {
    const context = { tournamentStatus: 'CHECK_IN', officialMatches: [{ status: 'SCHEDULED' }], hasOrganization: true };
    expect(evaluateLifecycleOperation('canGenerateStructure', context).code).toBe('ORGANIZATION_ALREADY_GENERATED');
    const selection = evaluateLifecycleOperation('canSelectParticipants', context);
    expect(selection.allowed).toBe(true);
    expect(selection.requiresReview).toBe(true);
  });

  it('protects structural edits after the competition starts', () => {
    const context = { tournamentStatus: 'IN_PROGRESS', publicationState: 'PUBLISHED', match: { status: 'SCHEDULED' } };
    expect(evaluateLifecycleOperation('canEditOrganization', context).allowed).toBe(false);
    expect(evaluateLifecycleOperation('canSaveDraft', context).allowed).toBe(false);
    expect(evaluateLifecycleOperation('canRegisterResult', context).allowed).toBe(true);
  });

  it('makes cancelled competitions explicitly read-only without weakening the backend lock', () => {
    const policy = lifecycleOperationPolicies({ tournamentStatus: 'CANCELLED', publicationState: 'DRAFT' });
    expect(policy.canSelectParticipants).toMatchObject({ allowed: false, code: 'COMPETITION_CANCELLED_READ_ONLY' });
    expect(policy.canGenerateStructure.message).toContain('cancelada');
    expect(policy.canSaveDraft.allowed).toBe(false);
    expect(policy.canPublishOrganization.allowed).toBe(false);
  });

  it('distinguishes finished and started competitions in preparation messages', () => {
    expect(evaluateLifecycleOperation('canSelectParticipants', { tournamentStatus: 'FINISHED' }).code).toBe('COMPETITION_FINISHED_READ_ONLY');
    expect(evaluateLifecycleOperation('canGenerateStructure', { tournamentStatus: 'IN_PROGRESS' }).code).toBe('COMPETITION_STARTED_READ_ONLY');
  });

  it('keeps archive, restore, reopen and draft deletion separate from cancellation', () => {
    expect(evaluateLifecycleOperation('canArchiveCompetition', { tournamentStatus: 'OPEN' }).allowed).toBe(true);
    expect(evaluateLifecycleOperation('canRestoreCompetition', { tournamentStatus: 'FINISHED', archived: true }).allowed).toBe(true);
    expect(evaluateLifecycleOperation('canReopenCompetition', { tournamentStatus: 'CANCELLED' }).code).toBe('REOPEN_ALLOWED');
    expect(evaluateLifecycleOperation('canDeleteDraft', { tournamentStatus: 'DRAFT' }).code).toBe('DRAFT_DELETE_ALLOWED');
    expect(evaluateLifecycleOperation('canDeleteDraft', { tournamentStatus: 'DRAFT', hasReservations: true }).allowed).toBe(false);
  });

  it('exposes cancel and duplicate decisions to the action menu', () => {
    expect(evaluateLifecycleOperation('canCancelCompetition', { tournamentStatus: 'DRAFT' }).allowed).toBe(true);
    expect(evaluateLifecycleOperation('canCancelCompetition', { tournamentStatus: 'IN_PROGRESS' }).allowed).toBe(false);
    expect(evaluateLifecycleOperation('canDuplicateCompetition', { tournamentStatus: 'FINISHED' }).allowed).toBe(true);
    expect(evaluateLifecycleOperation('canDuplicateCompetition', { tournamentStatus: 'IN_PROGRESS' }).allowed).toBe(false);
  });
});
