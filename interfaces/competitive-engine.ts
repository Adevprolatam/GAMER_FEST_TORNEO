import type { CompetitiveConfig, EffectivePhaseConfig, ExternalParticipantIdentity } from './competitive-domain.js';

export type DraftSlotSourceType = 'PARTICIPANT' | 'MATCH_WINNER' | 'MATCH_LOSER' | 'GROUP_RANK' | 'GROUP_POSITION' | 'PHASE_POSITION' | 'BEST_GROUP_POSITION' | 'BYE' | 'EMPTY';

export interface DraftSlotSource {
  type: DraftSlotSourceType;
  competitorKey?: string | null;
  nodeId?: string | null;
  phaseId?: string | null;
  rank?: number | null;
  groupId?: string | null;
  groupIds?: string[];
}

export interface DraftSlot {
  index: number;
  source: DraftSlotSource;
}

export interface DraftSchedule {
  startsAt?: string | Date | null;
  endsAt?: string | Date | null;
  roomId?: string | null;
  judgeId?: string | null;
  location?: string | null;
}

export interface CompetitiveDraftNode {
  id: string;
  type: 'MATCH' | 'BYE' | 'GROUP' | 'PHASE';
  phaseId: string;
  groupId?: string | null;
  roundIndex: number;
  roundId?: string | null;
  number: number;
  label?: string | null;
  x: number;
  y: number;
  slots: DraftSlot[];
  scheduleDraft?: DraftSchedule | null;
  status?: 'PENDING' | 'BYE' | 'READY';
  bracket?: 'UPPER' | 'LOWER' | 'GRAND_FINAL' | 'GRAND_FINAL_RESET' | null;
  lobbyId?: string | null;
  metadata?: Record<string, unknown>;
}

export interface CompetitiveDraftEdge {
  fromNodeId: string;
  fromSlot: 'WINNER' | 'LOSER' | 'RANK' | 'BYE' | 'POSITION';
  toNodeId: string;
  toSlot: number;
}

export interface CompetitiveDraftAssignment {
  nodeId: string;
  slot: number;
  competitorKey: string;
}

export interface CompetitivePhaseInstance {
  id: string;
  phaseConfigId: string;
  order: number;
  kind: string;
  groupIds?: string[];
  source?: Record<string, unknown> | null;
}

export interface CompetitiveDraft {
  schemaVersion: number;
  configurationVersion: number;
  phaseInstances: CompetitivePhaseInstance[];
  nodes: CompetitiveDraftNode[];
  edges: CompetitiveDraftEdge[];
  assignments: CompetitiveDraftAssignment[];
}

export interface SelectedCompetitor {
  competitorKey: string;
  participantType: 'INDIVIDUAL' | 'TEAM';
  participantId: string;
  teamId: string | null;
  displayName: string;
  external: ExternalParticipantIdentity | null;
}

export interface DraftValidationIssue {
  code: string;
  path: string;
  message: string;
  severity: 'ERROR' | 'WARNING';
}

export interface DraftValidationResult {
  valid: boolean;
  publishable: boolean;
  issues: DraftValidationIssue[];
}

export interface GeneratedStructure {
  draft: CompetitiveDraft;
  effectiveConfigurations: Record<string, EffectivePhaseConfig>;
}

export interface MatchCompilationDraft {
  sourceNodeId: string;
  phaseId: string;
  roundId?: string | null;
  groupId: string | null;
  roundIndex: number;
  number: number;
  phase: string;
  round: string;
  format: 'BO1' | 'BO3' | 'BO5' | 'POINTS_WINDOW';
  series: {
    format: string;
    winsRequired: number;
    scoringUnit: string;
    roundsScorable?: number | null;
  };
  competitors: Array<{
    slot: number;
    competitorKey: string | null;
    displayName: string | null;
    participantId: string | null;
    teamId: string | null;
    memberNames?: string[];
    source: DraftSlotSource;
  }>;
  dependencies: Array<{
    type: 'MATCH_WINNER' | 'MATCH_LOSER' | 'GROUP_RANK' | 'GROUP_POSITION' | 'PHASE_POSITION' | 'BEST_GROUP_POSITION';
    fromNodeId?: string | null;
    fromPhaseId?: string | null;
    fromGroupId?: string | null;
    fromGroupIds?: string[];
    rank?: number | null;
    targetSlot: number;
  }>;
  lobbyId?: string | null;
  bracket?: string | null;
  scheduleDraft: DraftSchedule | null;
  effectiveConfiguration?: {
    phaseId: string;
    roundId?: string | null;
    match: Record<string, unknown>;
    scoring: Record<string, unknown>;
    classification: Record<string, unknown>;
    termination: Record<string, unknown>;
    durationMinutes?: number | null;
  };
}
