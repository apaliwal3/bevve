import type { Venue } from '../../types/venue.ts';
import { aggregateCrowdReports, crowdClassificationLabels, type SessionCrowdReport } from '../contributions/contribution-state.ts';

export type EffectiveVenueCrowd = {
  source: 'demo' | 'session';
  score: number | null;
  level: number | null;
  label: string | null;
  isQuiet: boolean;
};

// Filters use any available average; display classifications still need three
// contributors. Expired session reports never revive a fictional snapshot.
export function selectVenueCrowd(venue: Venue, reports: readonly SessionCrowdReport[] = [], now = Date.now()): EffectiveVenueCrowd {
  if (reports.some((report) => report.bar_id === venue.id.toLowerCase())) {
    const summary = aggregateCrowdReports(reports, venue.id, now);
    return {
      source: 'session',
      score: summary.score,
      level: summary.classification === null ? null : summary.score,
      label: summary.classification === null ? null : crowdClassificationLabels[summary.classification],
      isQuiet: summary.score !== null && summary.score < 3,
    };
  }
  return {
    source: 'demo',
    score: venue.crowd?.level ?? null,
    level: venue.crowd?.level ?? null,
    label: venue.crowd?.label ?? null,
    isQuiet: venue.crowd !== null && venue.crowd.level < 3,
  };
}
