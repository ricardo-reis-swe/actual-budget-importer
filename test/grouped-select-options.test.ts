import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import { GroupedSelectOptions } from '../src/web/grouped-select.js';

describe('grouped select options', () => {
  it('renders the empty option and grouped options with paths', () => {
    const markup = renderToStaticMarkup(createElement(GroupedSelectOptions, {
      emptyLabel: 'Uncategorized',
      groups: [{ id: 'home', label: 'Home', options: [{ id: 'bills', label: 'Bills' }] }],
      onChoose: () => undefined,
      showGroupLabels: true,
      value: '',
    }));

    expect(markup).toContain('Uncategorized');
    expect(markup).toContain('category-picker-group-heading');
    expect(markup).toContain('aria-label="Home/Bills"');
    expect(markup).toContain('aria-selected="true"');
  });

  it('marks the chosen option as selected', () => {
    const markup = renderToStaticMarkup(createElement(GroupedSelectOptions, {
      emptyLabel: 'Uncategorized',
      groups: [{ id: 'home', label: 'Home', options: [{ id: 'bills', label: 'Bills' }] }],
      onChoose: () => undefined,
      showGroupLabels: true,
      value: 'bills',
    }));

    expect(markup).toMatch(/aria-selected="true"[^>]*>Bills</);
  });

  it('marks the active option separately from the chosen one and can omit the empty option', () => {
    const markup = renderToStaticMarkup(createElement(GroupedSelectOptions, {
      active: { optionId: (value: string) => `option-${value}`, value: 'rent' },
      emptyLabel: 'Uncategorized',
      groups: [{ id: 'home', label: 'Home', options: [{ id: 'bills', label: 'Bills' }, { id: 'rent', label: 'Rent' }] }],
      onChoose: () => undefined,
      showEmptyOption: false,
      showGroupLabels: true,
      value: 'bills',
    }));

    expect(markup).not.toContain('Uncategorized');
    expect(markup).toMatch(/aria-selected="true"[^>]*data-active="false"[^>]*id="option-bills"/);
    expect(markup).toMatch(/aria-selected="false"[^>]*data-active="true"[^>]*id="option-rent"/);
  });
});
