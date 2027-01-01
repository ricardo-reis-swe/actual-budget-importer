export interface SearchableGroup {
  readonly label: string;
  readonly options: readonly { readonly label: string }[];
}

function normalize(text: string): string {
  return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
}

function searchTerms(query: string): string[] {
  return normalize(query).split(/[\s/]+/).filter(Boolean);
}

export function hasSearchTerms(query: string): boolean {
  return searchTerms(query).length > 0;
}

export function matchesSearch(text: string, query: string): boolean {
  const candidate = normalize(text);
  return searchTerms(query).every((term) => candidate.includes(term));
}

/** Keeps the options whose group and option names together contain every search term. */
export function filterGroups<Group extends SearchableGroup>(groups: readonly Group[], query: string): Group[] {
  return groups
    .map((group) => ({ ...group, options: group.options.filter((option) => matchesSearch(`${group.label} ${option.label}`, query)) }))
    .filter((group) => group.options.length > 0);
}
