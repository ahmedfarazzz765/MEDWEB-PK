// Shared normalization + typo-tolerance helpers for the Ambassador Programme
// university picker (docs/ambassador-spec.md: "University picker" section).
// Used to build ambUniMap keys, to search/alias-match the universities list,
// and to drive "Did you mean ...?" suggestions for custom "Other" entries.

const FILLER_RE = /\b(the|university|of|institute|for|and)\b/g;

export function normalizeUniversityKey(raw) {
  return String(raw || '')
    .toLowerCase()
    .replace(/[[(].*?[\])]/g, ' ')
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(FILLER_RE, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

// Classic Levenshtein edit distance, early-exits past `max` for speed.
export function levenshtein(a, b, max = 3) {
  if (a === b) return 0;
  const al = a.length;
  const bl = b.length;
  if (Math.abs(al - bl) > max) return max + 1;
  if (al === 0) return bl;
  if (bl === 0) return al;

  let prev = new Array(bl + 1);
  let curr = new Array(bl + 1);
  for (let j = 0; j <= bl; j++) prev[j] = j;

  for (let i = 1; i <= al; i++) {
    curr[0] = i;
    let rowMin = curr[0];
    for (let j = 1; j <= bl; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
      if (curr[j] < rowMin) rowMin = curr[j];
    }
    if (rowMin > max) return max + 1;
    [prev, curr] = [curr, prev];
  }
  return prev[bl];
}

export function isFuzzyMatch(a, b, maxDistance = 2) {
  const na = normalizeUniversityKey(a);
  const nb = normalizeUniversityKey(b);
  if (!na || !nb) return false;
  if (na === nb) return true;
  return levenshtein(na, nb, maxDistance) <= maxDistance;
}

// Does `query` (free text, possibly with typos) match this university entry's
// name, sortName, province, or any alias? Used by the search box.
export function universityMatchesQuery(uni, query) {
  const q = String(query || '').trim().toLowerCase();
  if (!q) return true;
  const nq = normalizeUniversityKey(q);
  const fields = [uni.name, uni.sortName, uni.province, ...(uni.aliases || [])];
  for (const field of fields) {
    const f = String(field || '').toLowerCase();
    if (f.includes(q)) return true;
    const nf = normalizeUniversityKey(field);
    if (nf.includes(nq)) return true;
    // Typo tolerance: compare short queries against whole fields, and
    // (for longer names) against each individual word too.
    if (nq.length >= 3) {
      if (levenshtein(nq, nf, 2) <= 2) return true;
      for (const word of nf.split(' ')) {
        if (word.length >= 3 && levenshtein(nq, word, 2) <= 2) return true;
      }
    }
  }
  return false;
}

// Best-effort "Did you mean ...?" suggestions for a free-text "Other"
// university name, searched across the canonical list + custom universities.
export function suggestUniversities(query, universities, limit = 5) {
  const nq = normalizeUniversityKey(query);
  if (!nq || nq.length < 3) return [];
  const scored = [];
  for (const uni of universities) {
    const nn = normalizeUniversityKey(uni.name);
    if (!nn) continue;
    let dist = levenshtein(nq, nn, 4);
    for (const alias of uni.aliases || []) {
      const na = normalizeUniversityKey(alias);
      if (na) dist = Math.min(dist, levenshtein(nq, na, 4));
    }
    if (nn.includes(nq) || nq.includes(nn)) dist = Math.min(dist, 1);
    if (dist <= 3) scored.push({ uni, dist });
  }
  scored.sort((a, b) => a.dist - b.dist);
  return scored.slice(0, limit).map((s) => s.uni);
}

// Resolve a free-text "Other" university name to a canonical universityId,
// using the ambUniMap doc (keyed by normalizeUniversityKey) first, then a
// close fuzzy match against the known list. Returns null when no confident
// match exists (admin must map it later).
export function resolveUniversityFromText(text, universities, uniMap) {
  const key = normalizeUniversityKey(text);
  if (!key) return null;
  if (uniMap && uniMap[key]) {
    return { universityId: uniMap[key].universityId, key, exact: true };
  }
  for (const uni of universities) {
    if (normalizeUniversityKey(uni.name) === key) {
      return { universityId: uni.id, key, exact: true };
    }
    if ((uni.aliases || []).some((a) => normalizeUniversityKey(a) === key)) {
      return { universityId: uni.id, key, exact: true };
    }
  }
  const [best] = suggestUniversities(text, universities, 1);
  if (best && levenshtein(key, normalizeUniversityKey(best.name), 2) <= 1) {
    return { universityId: best.id, key, exact: false };
  }
  return null;
}

// The "effective canonical universityId" for an application/vote-like
// record (docs/ambassador-spec.md, "University picker" + Admin panel #3):
// its own `universityId` if set, else `ambUniMap[universityOtherKey]
// .universityId` if that key has been mapped by an admin, else the raw
// normalized key (so still-unmapped "Other" entries group together by
// spelling instead of each counting as its own one-off university).
// `uniMap` is keyed by normalized key -> { universityId, label } — the
// shape `ambUniMapService.getAll()`/`listen()` rows already have (row.id
// is the key).
export function effectiveUniversityId(record, uniMap) {
  if (!record) return '';
  if (record.universityId) return record.universityId;
  const key = record.universityOtherKey || normalizeUniversityKey(record.universityOther || '');
  if (key && uniMap && uniMap[key] && uniMap[key].universityId) return uniMap[key].universityId;
  return key || '';
}

// Human-readable label for the effective id above — looks it up in the
// canonical+custom universities list first, falls back to the record's
// own stored name/other text, then the raw key as a last resort.
export function effectiveUniversityLabel(record, uniMap, universities) {
  const effId = effectiveUniversityId(record, uniMap);
  const uni = (universities || []).find(u => u.id === effId || u.universityId === effId);
  if (uni) return uni.name;
  if (record?.universityName) return record.universityName;
  if (record?.universityOther) return record.universityOther;
  return effId || 'Unknown';
}
