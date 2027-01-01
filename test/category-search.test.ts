import { describe, expect, it } from 'vitest';

import { filterGroups, hasSearchTerms, matchesSearch } from '../src/web/category-search.js';

const groups = [
  { id: 'food', label: 'Food', options: [{ id: 'groceries', label: 'Groceries' }, { id: 'restaurants', label: 'Restaurants' }] },
  { id: 'casa', label: 'Casa', options: [{ id: 'food-supplies', label: 'Alimentação' }, { id: 'power', label: 'Água/Luz' }] },
];

const search = (query: string) => filterGroups(groups, query).flatMap((group) => group.options.map((option) => option.id));

describe('category search', () => {
  it('keeps every option in order for an empty or separator-only query', () => {
    const everything = ['groceries', 'restaurants', 'food-supplies', 'power'];
    expect(search('')).toEqual(everything);
    expect(search('  / ')).toEqual(everything);
    expect(hasSearchTerms('  / ')).toBe(false);
  });

  it('ignores case and accents in both the query and the names', () => {
    expect(search('ALIMENTACAO')).toEqual(['food-supplies']);
    expect(search('ção')).toEqual(['food-supplies']);
    expect(search('agua')).toEqual(['power']);
  });

  it('shows a whole group when the group name matches', () => {
    expect(search('food')).toEqual(['groceries', 'restaurants']);
  });

  it('matches terms across the group and category names', () => {
    expect(search('food gro')).toEqual(['groceries']);
    expect(search('Food/Groceries')).toEqual(['groceries']);
    expect(search('gro food')).toEqual(['groceries']);
    expect(search('agua/luz')).toEqual(['power']);
  });

  it('drops groups without matches', () => {
    expect(filterGroups(groups, 'gro').map((group) => group.id)).toEqual(['food']);
    expect(filterGroups(groups, 'zzz')).toEqual([]);
  });

  it('matches the empty option label', () => {
    expect(matchesSearch('Uncategorized', 'uncat')).toBe(true);
    expect(matchesSearch('Uncategorized', 'food')).toBe(false);
  });
});
