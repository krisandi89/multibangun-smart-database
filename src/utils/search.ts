import type { ProductItem } from '../types/database';

/**
 * Computes bounded Damerau-Levenshtein edit distance with early exit.
 * Fast enough for realtime search on hundreds of geosynthetic catalog items.
 */
function boundedEditDistance(a: string, b: string, maxDist: number): number {
  const lenA = a.length;
  const lenB = b.length;
  if (Math.abs(lenA - lenB) > maxDist) return maxDist + 1;
  if (a === b) return 0;

  let prev = new Array<number>(lenB + 1);
  let curr = new Array<number>(lenB + 1);
  let prev2 = new Array<number>(lenB + 1);

  for (let j = 0; j <= lenB; j++) prev[j] = j;

  for (let i = 1; i <= lenA; i++) {
    curr[0] = i;
    let rowMin = curr[0];

    for (let j = 1; j <= lenB; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let val = Math.min(
        prev[j] + 1,      // deletion
        curr[j - 1] + 1,  // insertion
        prev[j - 1] + cost // substitution
      );

      // Adjacent transposition (e.g. "geogrid" <-> "geogird")
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        val = Math.min(val, prev2[j - 2] + 1);
      }

      curr[j] = val;
      if (val < rowMin) rowMin = val;
    }

    if (rowMin > maxDist) return maxDist + 1;
    const tmp = prev2;
    prev2 = prev;
    prev = curr;
    curr = tmp;
  }

  return prev[lenB];
}

function normalizeText(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

/**
 * Normalizes common Indonesian <-> English technical phonetic spellings
 * (e.g. "triaks" <-> "triax", "biaksial" <-> "biaxial", "geotekstil" <-> "geotextile").
 */
function phoneticNormalize(text: string): string {
  return text.replace(/ks/g, 'x').replace(/ph/g, 'f');
}

function tokenize(text: string): string[] {
  const norm = normalizeText(text);
  return norm ? norm.split(/\s+/) : [];
}

/**
 * Scores how well a single query token matches a candidate text field.
 * Supports exact phrase/substring match, Indonesian phonetic match, and typo-tolerant fuzzy match.
 */
function scoreTokenAgainstField(token: string, rawField: string, fieldWeight: number): number {
  if (!rawField) return 0;
  const fieldLower = rawField.toLowerCase();

  // Direct substring match gets highest score
  if (fieldLower.includes(token)) {
    const words = tokenize(fieldLower);
    const hasExactWord = words.some((w) => w === token);
    const hasPrefix = words.some((w) => w.startsWith(token));
    if (hasExactWord) return fieldWeight * 1.4;
    if (hasPrefix) return fieldWeight * 1.2;
    return fieldWeight;
  }

  // Phonetic Indonesian-English match (e.g. "triaks" -> "triax", "biaksial" -> "biaxial")
  const pToken = phoneticNormalize(token);
  const pField = phoneticNormalize(fieldLower);
  if (pToken !== token && pField.includes(pToken)) {
    return fieldWeight * 0.95;
  }

  // Fuzzy match for tokens of length >= 4 (handles typos like "geogrit", "geomembran", "geotekstil")
  if (pToken.length < 4) return 0;
  const maxDist = pToken.length >= 6 ? 2 : 1;
  const words = tokenize(pField);

  let bestScore = 0;
  for (const word of words) {
    if (word.length < 3) continue;
    // Compare against full word OR prefix of same length for partial typing with typo
    const distFull = boundedEditDistance(pToken, word, maxDist);
    if (distFull <= maxDist) {
      const ratio = 1 - distFull / Math.max(pToken.length, word.length);
      bestScore = Math.max(bestScore, fieldWeight * 0.72 * ratio);
      continue;
    }

    if (word.length > pToken.length) {
      const prefix = word.slice(0, pToken.length);
      const distPrefix = boundedEditDistance(pToken, prefix, 1);
      if (distPrefix <= 1) {
        bestScore = Math.max(bestScore, fieldWeight * 0.62);
      }
    }
  }

  return bestScore;
}

export interface ScoredProduct {
  item: ProductItem;
  score: number;
  matchedFuzzy: boolean;
}

/**
 * Performs multi-token, typo-tolerant fuzzy search across title, subcategory,
 * tags, description, category, and attached file names.
 */
export function fuzzySearchProducts(items: ProductItem[], rawQuery: string): ScoredProduct[] {
  const trimmed = rawQuery.trim();
  if (!trimmed) {
    return items.map((item) => ({ item, score: 0, matchedFuzzy: false }));
  }

  const lowerQuery = trimmed.toLowerCase();
  const tokens = tokenize(trimmed);
  if (tokens.length === 0) {
    return items.map((item) => ({ item, score: 0, matchedFuzzy: false }));
  }

  const scored: ScoredProduct[] = [];

  for (const item of items) {
    const titleLower = item.title.toLowerCase();
    const descLower = item.description.toLowerCase();
    const subLower = (item.subcategory || '').toLowerCase();
    const tagsJoined = (item.tags || []).join(' ');
    const filesJoined = (item.files || []).map((f) => f.name).join(' ');

    let totalScore = 0;
    let matchedTokens = 0;
    let usedFuzzy = false;

    // Bonus for full phrase match in title or description
    if (titleLower.includes(lowerQuery)) totalScore += 60;
    else if (descLower.includes(lowerQuery) || subLower.includes(lowerQuery)) totalScore += 25;

    for (const token of tokens) {
      const sTitle = scoreTokenAgainstField(token, item.title, 40);
      const sSub = scoreTokenAgainstField(token, item.subcategory || '', 24);
      const sTags = scoreTokenAgainstField(token, tagsJoined, 28);
      const sFiles = scoreTokenAgainstField(token, filesJoined, 22);
      const sDesc = scoreTokenAgainstField(token, item.description, 14);
      const sCat = scoreTokenAgainstField(token, item.category, 16);

      const bestFieldScore = Math.max(sTitle, sSub, sTags, sFiles, sDesc, sCat);
      if (bestFieldScore > 0) {
        matchedTokens++;
        totalScore += sTitle + sSub + sTags + sFiles + sDesc + sCat;

        const exactHit =
          titleLower.includes(token) ||
          descLower.includes(token) ||
          subLower.includes(token) ||
          tagsJoined.toLowerCase().includes(token) ||
          filesJoined.toLowerCase().includes(token) ||
          item.category.toLowerCase().includes(token);
        if (!exactHit) usedFuzzy = true;
      }
    }

    // Require all tokens to match for 1-2 word queries; for 3+ words allow >= 75% match
    const minRequired = tokens.length <= 2 ? tokens.length : Math.ceil(tokens.length * 0.75);
    if (matchedTokens >= minRequired && totalScore > 0) {
      if (item.highlight) totalScore += 5;
      scored.push({ item, score: totalScore, matchedFuzzy: usedFuzzy });
    }
  }

  return scored.sort((a, b) => b.score - a.score);
}

/**
 * Extracts query tokens for visual highlighting in UI text.
 */
export function getHighlightTokens(rawQuery: string): string[] {
  return tokenize(rawQuery).filter((t) => t.length >= 2);
}
