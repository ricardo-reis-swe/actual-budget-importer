import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';

import { useDisplaySettings } from './display-settings.js';
import type { GroupedSelectGroup } from './grouped-select.js';
import { messages } from './messages.js';
import { useSearchableOptions } from './searchable-options.js';

const HEADER_HEIGHT_FALLBACK = 72;

export interface CategoryPickerPanelRequest {
  ariaLabel?: string;
  emptyLabel: string;
  groups: readonly GroupedSelectGroup[];
  initialQuery: string;
  onChoose(value: string): void;
  showGroupLabels: boolean;
  source: object;
  trigger: HTMLElement | null;
  value: string;
}

interface CategoryPickerPanelContextValue {
  activeSource: object | undefined;
  close(): void;
  enabled: boolean;
  open(request: CategoryPickerPanelRequest): void;
}

const CategoryPickerPanelContext = createContext<CategoryPickerPanelContextValue | undefined>(undefined);

export function useCategoryPickerPanel(): CategoryPickerPanelContextValue {
  return useContext(CategoryPickerPanelContext)
    ?? { activeSource: undefined, close: () => undefined, enabled: false, open: () => undefined };
}

function useAppHeaderHeight(): void {
  useEffect(() => {
    const header = document.querySelector('.app-header');
    const root = document.documentElement;
    const update = () => {
      root.style.setProperty('--app-header-height', `${header instanceof HTMLElement ? header.offsetHeight : HEADER_HEIGHT_FALLBACK}px`);
    };
    update();
    if (!(header instanceof HTMLElement)) return;
    const observer = new ResizeObserver(update);
    observer.observe(header);
    window.addEventListener('resize', update);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', update);
    };
  }, []);
}

export function CategoryPickerPanelProvider({ children }: { children: ReactNode }) {
  const { categoryPanel } = useDisplaySettings();
  const [request, setRequest] = useState<CategoryPickerPanelRequest>();
  const requestRef = useRef<CategoryPickerPanelRequest | undefined>(undefined);
  useAppHeaderHeight();

  useEffect(() => { requestRef.current = request; }, [request]);

  const close = useCallback(() => {
    const active = requestRef.current;
    requestRef.current = undefined;
    setRequest(undefined);
    active?.trigger?.focus();
  }, []);

  const open = useCallback((next: CategoryPickerPanelRequest) => {
    requestRef.current = next;
    setRequest(next);
  }, []);

  const value = useMemo(
    () => ({ activeSource: request?.source, close, enabled: categoryPanel, open }),
    [request, close, categoryPanel, open],
  );

  return <CategoryPickerPanelContext.Provider value={value}>
    {children}
    {request && <CategoryPickerPanel request={request} onClose={close} />}
  </CategoryPickerPanelContext.Provider>;
}

function CategoryPickerPanel({ onClose, request }: { onClose(): void; request: CategoryPickerPanelRequest }) {
  const searchInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        onClose();
      }
    };
    document.addEventListener('keydown', closeOnEscape, true);
    searchInput.current?.focus({ preventScroll: true });
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', closeOnEscape, true);
    };
  }, [onClose]);

  const choose = (optionId: string) => {
    request.onChoose(optionId);
    onClose();
  };

  const label = request.ariaLabel ?? messages.categorySearch.label;
  const { inputProps, listbox } = useSearchableOptions({
    ariaLabel: label,
    emptyLabel: request.emptyLabel,
    groups: request.groups,
    initialQuery: request.initialQuery,
    onChoose: choose,
    showGroupLabels: request.showGroupLabels,
    value: request.value,
  });

  return <>
    <div className="category-picker-panel-backdrop" role="presentation" onPointerDown={(event) => { if (event.target === event.currentTarget) onClose(); }} />
    <aside className="category-picker-panel" role="dialog" aria-modal="true" aria-label={label}>
      <div className="category-picker-panel-header">
        <span>{label}</span>
        <button type="button" className="secondary-button category-picker-panel-close" aria-label="Close" onClick={onClose}>×</button>
      </div>
      <div className="category-picker-panel-search">
        <input {...inputProps} ref={searchInput} className="category-search-field" aria-label={messages.categorySearch.label} placeholder={messages.categorySearch.label} />
      </div>
      <div className="category-picker-panel-options">{listbox}</div>
    </aside>
  </>;
}
