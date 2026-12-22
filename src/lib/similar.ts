import type { Offer } from './types';

export type MatchKind = 'same' | 'older-model' | 'similar';

export interface MatchResult {
  kind: MatchKind;
  label: string;
  score: number;
}

export interface SimilarOffer {
  offer: Offer;
  match: MatchResult;
}

/** Lowercase, remove punctuation and squash spaces so titles can be compared. */
export function normaliseTitle(title: string): string {
  return title
    .toLowerCase()
    .replace(/\u00a0/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .replace(/\s+/g, ' ');
}

/** Key used to group the same model sold by different retailers. */
export function titleKey(title: string): string {
  return normaliseTitle(title);
}

function tokens(title: string): string[] {
  const normalised = normaliseTitle(title);
  return normalised ? normalised.split(' ') : [];
}

function lastNumber(list: string[]): number | null {
  const numbers = list.flatMap((t) => t.match(/\d+/g) ?? []).map(Number);
  return numbers.length ? numbers[numbers.length - 1] : null;
}

const PREMIUM_WORDS = ['pro', 'max', 'ultra', 'plus'];

/**
 * Decide whether a candidate title looks like the same model, an older or
 * standard model, or a close equivalent. This is a text heuristic, so the app
 * always labels the result "check specs".
 */
export function classifyMatch(targetTitle: string, candidateTitle: string): MatchResult | null {
  const targetKey = normaliseTitle(targetTitle);
  const candidateKey = normaliseTitle(candidateTitle);
  if (!targetKey || !candidateKey) return null;
  if (targetKey === candidateKey) return { kind: 'same', label: 'Same model', score: 1 };

  const tt = tokens(targetTitle);
  const ct = tokens(candidateTitle);
  const tSet = new Set(tt);
  const cSet = new Set(ct);
  const shared = [...tSet].filter((t) => cSet.has(t)).length;
  const overlap = shared / Math.max(tSet.size, cSet.size);
  const sameBrand = tt[0] === ct[0];

  const missingFromCandidate = tt.filter((t) => !cSet.has(t));
  const extraInCandidate = ct.filter((t) => !tSet.has(t));

  if (sameBrand && shared >= 2 && missingFromCandidate.length <= 2 && extraInCandidate.length <= 2) {
    const targetNumber = lastNumber(tt);
    const candidateNumber = lastNumber(ct);
    if (targetNumber !== null && candidateNumber !== null && candidateNumber < targetNumber) {
      return { kind: 'older-model', label: 'Older model — check specs', score: 0.8 };
    }
    if (
      tt.includes('pro') &&
      !ct.includes('pro') &&
      missingFromCandidate.every((t) => PREMIUM_WORDS.includes(t) || /^\d+$/.test(t)) &&
      extraInCandidate.every((t) => /^\d+$/.test(t))
    ) {
      return { kind: 'older-model', label: 'Standard model, not Pro — check specs', score: 0.75 };
    }
  }

  if (sameBrand && overlap >= 0.5) {
    return { kind: 'similar', label: 'Similar item — check specs', score: Math.round(overlap * 100) / 100 };
  }
  if (!sameBrand && overlap >= 0.75) {
    return { kind: 'similar', label: 'Similar item — check specs', score: Math.round(overlap * 80) / 100 };
  }
  return null;
}

/**
 * Find cheaper offers that are the same model, an older model or a close
 * equivalent. Results are sorted by price (lowest first).
 */
export function findCheaperSimilar(target: Pick<Offer, 'retailer' | 'title' | 'price' | 'url'>, all: Offer[], limit = 6): SimilarOffer[] {
  const seen = new Set<string>();
  const found: SimilarOffer[] = [];

  for (const candidate of all) {
    if (candidate.retailer === target.retailer && candidate.url === target.url) continue;
    if (!(candidate.price < target.price - 0.005)) continue;
    const match = classifyMatch(target.title, candidate.title);
    if (!match) continue;
    const dedupeKey = `${normaliseTitle(candidate.title)}|${candidate.condition ?? 'new'}`;
    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);
    found.push({ offer: candidate, match });
  }

  found.sort((a, b) => a.offer.price - b.offer.price || b.match.score - a.match.score);
  return found.slice(0, limit);
}
