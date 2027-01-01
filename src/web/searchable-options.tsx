import { useEffect, useId, useRef, useState } from 'react';
import type { InputHTMLAttributes, KeyboardEvent, ReactNode } from 'react';

import { filterGroups, hasSearchTerms, matchesSearch } from './category-search.js';
import { GroupedSelectOptions, type GroupedSelectGroup } from './grouped-select.js';
import { messages } from './messages.js';

export function useSearchableOptions({ ariaLabel, emptyLabel, groups, initialQuery, onChoose, onTabAway, showGroupLabels, value }: {
  ariaLabel: string;
  emptyLabel: string;
  groups: readonly GroupedSelectGroup[];
  initialQuery: string;
  onChoose(value: string): void;
  onTabAway?(): void;
  showGroupLabels: boolean;
  value: string;
}): { inputProps: InputHTMLAttributes<HTMLInputElement>; listbox: ReactNode } {
  const listboxId = useId();
  const listbox = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState(initialQuery);
  const [highlighted, setHighlighted] = useState<string>();

  const searching = hasSearchTerms(query);
  const results = filterGroups(groups, query);
  const showEmptyOption = matchesSearch(emptyLabel, query);
  const values = [...(showEmptyOption ? [''] : []), ...results.flatMap((group) => group.options.map((option) => option.id))];
  const preferred = highlighted ?? (searching ? results[0]?.options[0]?.id ?? values[0] : value);
  const activeIndex = preferred === undefined ? -1 : values.indexOf(preferred);
  const activeValue = values[activeIndex];
  const optionId = (optionValue: string) => `${listboxId}-${values.indexOf(optionValue)}`;

  useEffect(() => {
    listbox.current?.querySelector('[data-active="true"]')?.scrollIntoView({ block: 'center' });
  }, []);

  useEffect(() => {
    listbox.current?.querySelector('[data-active="true"]')?.scrollIntoView({ block: 'nearest' });
  }, [activeValue, query]);

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.nativeEvent.isComposing) return;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const next = event.key === 'ArrowDown' ? Math.min(activeIndex + 1, values.length - 1) : Math.max(activeIndex - 1, 0);
      setHighlighted(values[next]);
    } else if (event.key === 'Enter') {
      event.preventDefault();
      if (activeValue !== undefined) onChoose(activeValue);
    } else if (event.key === 'Tab') {
      if (searching && activeValue !== undefined) onChoose(activeValue);
      else onTabAway?.();
    }
  };

  return {
    inputProps: {
      'aria-activedescendant': activeValue === undefined ? undefined : optionId(activeValue),
      'aria-autocomplete': 'list',
      'aria-controls': listboxId,
      'aria-expanded': true,
      autoCapitalize: 'none',
      autoComplete: 'off',
      onChange: (event) => { setQuery(event.target.value); setHighlighted(undefined); },
      onKeyDown,
      role: 'combobox',
      spellCheck: false,
      type: 'text',
      value: query,
    },
    listbox: <>
      <div ref={listbox} className="category-picker-listbox" id={listboxId} role="listbox" aria-label={ariaLabel}>
        <GroupedSelectOptions active={{ optionId, value: activeValue }} emptyLabel={emptyLabel} groups={results} onChoose={onChoose} showEmptyOption={showEmptyOption} showGroupLabels={showGroupLabels} value={value} />
      </div>
      {values.length === 0 && <p className="category-picker-no-matches" role="status">{messages.categorySearch.noMatches}</p>}
    </>,
  };
}
