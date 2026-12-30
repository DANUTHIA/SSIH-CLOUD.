export type ExpandedKeyword = {
  terms: string[];
  expandedTerms: string[];
};

const SYNONYM_GROUPS = [
  ["road", "highway"],
  ["parcel", "plot", "lr"],
  ["dem", "elevation"],
  ["deed", "title"],
  ["water", "sewerage", "sewage"],
  ["school", "education"],
  ["hospital", "health"],
] as const;

const synonymIndex: Map<string, number> = new Map();
SYNONYM_GROUPS.forEach((group, idx) => {
  for (const term of group) {
    synonymIndex.set(term.toLowerCase(), idx);
  }
});

export function expandKeyword(keyword: string): ExpandedKeyword {
  const normalized = keyword.trim();
  if (!normalized) {
    return { terms: [], expandedTerms: [] };
  }

  const tokens = normalized
    .toLowerCase()
    .split(/[^a-z0-9]+/i)
    .filter(Boolean);

  const matchedGroupIndices = new Set<number>();
  for (const token of tokens) {
    const idx = synonymIndex.get(token);
    if (idx !== undefined) {
      matchedGroupIndices.add(idx);
    }
  }

  const expanded: string[] = [];
  for (const idx of matchedGroupIndices) {
    for (const term of SYNONYM_GROUPS[idx]) {
      expanded.push(term);
    }
  }

  const tokenSet = new Set(tokens);
  const uniqueExpanded = Array.from(
    new Set(expanded.filter((term) => !tokenSet.has(term)))
  );

  const allTerms: string[] = [normalized, ...uniqueExpanded];
  const seen = new Set<string>();
  const finalTerms: string[] = [];
  for (const term of allTerms) {
    const key = term.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      finalTerms.push(term);
    }
  }

  return { terms: finalTerms, expandedTerms: uniqueExpanded };
}