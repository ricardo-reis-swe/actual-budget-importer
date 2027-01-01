import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { KeyboardEvent, MouseEvent, ReactNode, RefObject } from 'react';

import { useCategoryPickerPanel } from './category-picker-panel.js';
import { messages } from './messages.js';
import { useSearchableOptions } from './searchable-options.js';

const MENU_MAX_HEIGHT = 22 * 16;
const MENU_MIN_HEIGHT = 192;
const MENU_MIN_WIDTH = 240;
const MENU_GAP = 4;
const MENU_VIEWPORT_MARGIN = 8;

export interface GroupedSelectOption {
  ariaLabel?: string;
  id: string;
  label: string;
}

export interface GroupedSelectGroup {
  id: string;
  label: string;
  options: readonly GroupedSelectOption[];
}

export function findGroupedOption(groups: readonly GroupedSelectGroup[], value: string) {
  for (const group of groups) {
    const option = group.options.find((candidate) => candidate.id === value);
    if (option) return { group, option };
  }
  return undefined;
}

interface MenuPosition {
  bottom?: number;
  left: number;
  maxHeight: number;
  top?: number;
  width: number;
}

function positionMenu(bounds: DOMRect, fillRemainingViewport: boolean): MenuPosition {
  const viewportTop = window.visualViewport?.offsetTop ?? 0;
  const viewportHeight = window.visualViewport?.height ?? window.innerHeight;
  const availableHeight = Math.max(0, viewportHeight - (MENU_VIEWPORT_MARGIN * 2));
  const maximumHeight = fillRemainingViewport ? availableHeight : Math.min(MENU_MAX_HEIGHT, availableHeight);
  const minimumHeight = Math.min(MENU_MIN_HEIGHT, maximumHeight);
  const spaceBelow = viewportTop + viewportHeight - bounds.bottom - MENU_GAP - MENU_VIEWPORT_MARGIN;
  const spaceAbove = bounds.top - viewportTop - MENU_GAP - MENU_VIEWPORT_MARGIN;
  const openAbove = spaceBelow < minimumHeight && spaceAbove > spaceBelow;
  const width = Math.max(bounds.width, MENU_MIN_WIDTH);
  return {
    left: Math.max(MENU_VIEWPORT_MARGIN, Math.min(bounds.left, window.innerWidth - width - MENU_VIEWPORT_MARGIN)),
    maxHeight: Math.min(maximumHeight, Math.max(0, openAbove ? spaceAbove : spaceBelow)),
    width,
    ...(openAbove ? { bottom: window.innerHeight - bounds.top + MENU_GAP } : { top: bounds.bottom + MENU_GAP }),
  };
}

export function GroupedSelectOptions({ active, emptyLabel, groups, onChoose, showEmptyOption = true, showGroupLabels, value }: {
  /** Set when a text field keeps the focus and only points at the active option. */
  active?: { optionId(value: string): string; value: string | undefined };
  emptyLabel: string;
  groups: readonly GroupedSelectGroup[];
  onChoose(value: string): void;
  showEmptyOption?: boolean;
  showGroupLabels: boolean;
  value: string;
}) {
  const activeProps = (optionValue: string) => active && {
    'data-active': optionValue === active.value,
    id: active.optionId(optionValue),
    onMouseDown: (event: MouseEvent) => event.preventDefault(),
    tabIndex: -1,
  };
  return <>
    {showEmptyOption && <button type="button" role="option" aria-selected={!value} onClick={() => onChoose('')} {...activeProps('')}>{emptyLabel}</button>}
    {groups.map((group) => <div className="category-picker-group" role="group" aria-label={group.label} key={group.id}>
      {showGroupLabels && <div className="category-picker-group-heading" aria-hidden="true">{group.label}</div>}
      {group.options.map((option) => <button type="button" role="option" aria-label={option.ariaLabel ?? (showGroupLabels ? `${group.label}/${option.label}` : option.label)} aria-selected={option.id === value} key={option.id} onClick={() => onChoose(option.id)} {...activeProps(option.id)}>{option.label}</button>)}
    </div>)}
  </>;
}

export function GroupedSelect({
  ariaLabel,
  disabled = false,
  emptyLabel,
  fillRemainingViewport = false,
  groups,
  id,
  onChange,
  searchable = false,
  selectedLabel,
  showGroupLabels = true,
  value,
}: {
  ariaLabel?: string;
  disabled?: boolean;
  emptyLabel: string;
  fillRemainingViewport?: boolean;
  groups: readonly GroupedSelectGroup[];
  id?: string;
  onChange(value: string): void;
  searchable?: boolean;
  selectedLabel?: ReactNode;
  showGroupLabels?: boolean;
  value: string;
}) {
  const selected = findGroupedOption(groups, value);
  const [open, setOpen] = useState(false);
  const [initialQuery, setInitialQuery] = useState('');
  const [menuPosition, setMenuPosition] = useState<MenuPosition>();
  const anchor = useRef<HTMLSpanElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const restoreFocus = useRef(false);
  const panel = useCategoryPickerPanel();
  const usePanel = panel.enabled && searchable;
  const panelActive = usePanel && panel.activeSource === trigger;

  const close = () => setOpen(false);
  const closeAndRestoreFocus = () => {
    restoreFocus.current = true;
    close();
  };
  const show = (query = '') => {
    if (usePanel) {
      panel.open({
        emptyLabel,
        groups,
        initialQuery: query,
        onChoose: onChange,
        showGroupLabels,
        source: trigger,
        trigger: trigger.current,
        value,
        ...(ariaLabel === undefined ? {} : { ariaLabel }),
      });
      return;
    }
    setInitialQuery(query);
    if (anchor.current) setMenuPosition(positionMenu(anchor.current.getBoundingClientRect(), fillRemainingViewport));
    setOpen(true);
  };
  const toggle = () => {
    if (panelActive) panel.close();
    else if (open) close();
    else show();
  };

  useLayoutEffect(() => {
    if (open || !restoreFocus.current) return;
    restoreFocus.current = false;
    trigger.current?.focus({ preventScroll: true });
  }, [open]);

  useLayoutEffect(() => {
    if (!open) return;
    const followAnchor = () => {
      const bounds = anchor.current?.getBoundingClientRect();
      if (!bounds || bounds.bottom < 0 || bounds.top > window.innerHeight) close();
      else setMenuPosition(positionMenu(bounds, fillRemainingViewport));
    };
    if (searchable) followAnchor();
    const closeOutside = (event: PointerEvent) => {
      const target = event.target as Node;
      if (!anchor.current?.contains(target) && !menu.current?.contains(target)) close();
    };
    const handleOutsideScroll = (event: Event) => {
      if (event.target instanceof Node && (menu.current?.contains(event.target) || anchor.current?.contains(event.target))) return;
      if (searchable) followAnchor();
      else close();
    };
    const handleResize = searchable ? followAnchor : close;
    document.addEventListener('pointerdown', closeOutside);
    window.addEventListener('resize', handleResize);
    window.visualViewport?.addEventListener('resize', handleResize);
    window.addEventListener('scroll', handleOutsideScroll, true);
    return () => {
      document.removeEventListener('pointerdown', closeOutside);
      window.removeEventListener('resize', handleResize);
      window.visualViewport?.removeEventListener('resize', handleResize);
      window.removeEventListener('scroll', handleOutsideScroll, true);
    };
  }, [fillRemainingViewport, open, searchable]);

  useEffect(() => {
    if (!open || searchable) return;
    const frame = requestAnimationFrame(() => {
      menu.current?.querySelector<HTMLElement>('[role="option"][aria-selected="true"]')?.scrollIntoView({ block: 'center' });
    });
    return () => cancelAnimationFrame(frame);
  }, [open, searchable, value]);

  const choose = (optionId: string) => {
    onChange(optionId);
    closeAndRestoreFocus();
  };

  const navigateMenu = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      closeAndRestoreFocus();
      return;
    }
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    event.preventDefault();
    const options = [...(menu.current?.querySelectorAll<HTMLButtonElement>('[role="option"]') ?? [])];
    const current = options.indexOf(document.activeElement as HTMLButtonElement);
    const next = event.key === 'ArrowDown'
      ? Math.min(current + 1, options.length - 1)
      : Math.max(current - 1, 0);
    options[next]?.focus();
  };

  const defaultSelectedLabel = selected
    ? showGroupLabels
      ? <><strong>{selected.group.label}</strong><span aria-hidden="true">/</span>{selected.option.label}</>
      : selected.option.label
    : emptyLabel;

  if (open && searchable) {
    return <span ref={anchor} className="category-picker">
      <SearchField
        ariaLabel={ariaLabel}
        emptyLabel={emptyLabel}
        groups={groups}
        id={id}
        initialQuery={initialQuery}
        menuPosition={menuPosition}
        menuRef={menu}
        onChoose={choose}
        onDismiss={closeAndRestoreFocus}
        placeholder={selected ? `${selected.group.label}/${selected.option.label}` : messages.categorySearch.label}
        showGroupLabels={showGroupLabels}
        value={value}
      />
    </span>;
  }

  return <span ref={anchor} className="category-picker">
    <button ref={trigger} type="button" className="grouped-category-select" aria-expanded={usePanel ? panelActive : open} aria-haspopup="listbox" aria-label={ariaLabel} disabled={disabled} id={id} onClick={toggle} onKeyDown={(event) => {
      if (searchable && !panelActive && event.key.length === 1 && event.key !== ' ' && !event.ctrlKey && !event.metaKey && !event.altKey) {
        event.preventDefault();
        show(event.key);
        return;
      }
      if (event.key !== 'ArrowDown') return;
      event.preventDefault();
      if (!open && !panelActive) show();
      if (searchable) return;
      requestAnimationFrame(() => {
        const selectedOption = menu.current?.querySelector<HTMLButtonElement>('[role="option"][aria-selected="true"]');
        (selectedOption ?? menu.current?.querySelector<HTMLButtonElement>('[role="option"]'))?.focus();
      });
    }}>
      <span>{selectedLabel ?? defaultSelectedLabel}</span><span className="category-picker-arrow" aria-hidden="true">▾</span>
    </button>
    {open && createPortal(<div ref={menu} className="category-picker-menu" role="listbox" aria-label={ariaLabel ?? 'Options'} style={menuPosition} onKeyDown={navigateMenu}>
      <GroupedSelectOptions emptyLabel={emptyLabel} groups={groups} onChoose={choose} showGroupLabels={showGroupLabels} value={value} />
    </div>, document.body)}
  </span>;
}

function SearchField({ ariaLabel, emptyLabel, groups, id, initialQuery, menuPosition, menuRef, onChoose, onDismiss, placeholder, showGroupLabels, value }: {
  ariaLabel: string | undefined;
  emptyLabel: string;
  groups: readonly GroupedSelectGroup[];
  id: string | undefined;
  initialQuery: string;
  menuPosition: MenuPosition | undefined;
  menuRef: RefObject<HTMLDivElement | null>;
  onChoose(value: string): void;
  onDismiss(): void;
  placeholder: string;
  showGroupLabels: boolean;
  value: string;
}) {
  const input = useRef<HTMLInputElement>(null);
  const { inputProps, listbox } = useSearchableOptions({
    ariaLabel: ariaLabel ?? messages.categorySearch.label,
    emptyLabel,
    groups,
    initialQuery,
    onChoose,
    onTabAway: onDismiss,
    showGroupLabels,
    value,
  });

  useLayoutEffect(() => { input.current?.focus({ preventScroll: true }); }, []);

  return <>
    <input {...inputProps} ref={input} className="category-search-field" aria-label={ariaLabel} id={id} placeholder={placeholder} onKeyDown={(event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        onDismiss();
        return;
      }
      inputProps.onKeyDown?.(event);
    }} />
    {createPortal(<div ref={menuRef} className="category-picker-menu" style={menuPosition}>{listbox}</div>, document.body)}
  </>;
}
