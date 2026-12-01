import type { CompetitiveConfig } from '../../interfaces/competitive-domain.js';
import type { CompetitiveDraft, MatchCompilationDraft, SelectedCompetitor } from '../../interfaces/competitive-engine.js';
import { resolveEffectivePhaseConfig } from '../../validators/competitive-config.validator.js';

const matchFormat = (format: string): 'BO1' | 'BO3' | 'BO5' => format === 'BO3' ? 'BO3' : format === 'BO5' ? 'BO5' : 'BO1';

const displayFor = (key: string | null, selected: Map<string, SelectedCompetitor>) => key ? selected.get(key)?.displayName || null : null;

export function compileDraftToMatches(input: { draft: CompetitiveDraft; config: CompetitiveConfig; selected: SelectedCompetitor[]; gameSlug: string }): MatchCompilationDraft[] {
  const selected = new Map(input.selected.map((item) => [item.competitorKey, item]));
  const matches: MatchCompilationDraft[] = [];
  for (const node of input.draft.nodes) {
    if (node.type !== 'MATCH') continue;
    if (!node.slots.length || node.slots.some((item) => item.source.type === 'EMPTY')) continue;
    const phase = input.config.phases.find((item) => item.id === node.phaseId);
    const round = phase?.rounds?.find((item) => item.order === node.roundIndex + 1);
    const effective = phase ? resolveEffectivePhaseConfig(input.config, phase.id, round?.id) : { match: input.config.defaults.match, scoring: input.config.defaults.scoring, classification: input.config.defaults.classification } as any;
    const dependencies = node.slots.filter((item) => ['MATCH_WINNER', 'MATCH_LOSER', 'GROUP_RANK', 'GROUP_POSITION', 'PHASE_POSITION', 'BEST_GROUP_POSITION'].includes(item.source.type)).map((item) => ({
      type: item.source.type as 'MATCH_WINNER' | 'MATCH_LOSER' | 'GROUP_RANK' | 'GROUP_POSITION' | 'PHASE_POSITION' | 'BEST_GROUP_POSITION',
      fromNodeId: item.source.nodeId || null,
      fromPhaseId: item.source.phaseId || (item.source.groupId ? null : node.phaseId),
      fromGroupId: item.source.groupId || null,
      fromGroupIds: item.source.groupIds || [],
      rank: item.source.rank ?? null,
      targetSlot: item.index,
    }));
    matches.push({
      sourceNodeId: node.id,
      phaseId: node.phaseId,
      groupId: node.groupId || null,
      roundIndex: node.roundIndex,
      number: node.number,
      phase: phase?.kind || node.phaseId,
      round: node.label || `Ronda ${node.roundIndex + 1}`,
      format: matchFormat(effective.match.seriesFormat),
      series: { format: effective.match.seriesFormat, winsRequired: effective.match.winsRequired || 1, scoringUnit: effective.match.scoringUnit, roundsScorable: effective.match.roundsScorable ?? null },
      competitors: node.slots.map((item) => ({
        slot: item.index,
        competitorKey: item.source.competitorKey || null,
        displayName: displayFor(item.source.competitorKey || null, selected),
        participantId: item.source.competitorKey ? selected.get(item.source.competitorKey)?.participantId || null : null,
        teamId: item.source.competitorKey ? selected.get(item.source.competitorKey)?.teamId || null : null,
        memberNames: item.source.competitorKey ? selected.get(item.source.competitorKey)?.external?.memberNames || [] : [],
        source: item.source,
      })),
      dependencies,
      scheduleDraft: node.scheduleDraft || null,
      roundId: node.roundId || null,
      effectiveConfiguration: { phaseId: effective.phaseId, roundId: effective.roundId || null, match: effective.match, scoring: effective.scoring, classification: effective.classification, durationMinutes: effective.durationMinutes ?? null },
      lobbyId: node.lobbyId || null,
      bracket: node.bracket || null,
    });
  }
  return matches;
}
