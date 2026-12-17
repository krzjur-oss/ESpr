import React, { useId, useRef } from 'react';
import { Bookmark, BookmarkPlus, BookOpen, Clock, Info, Lock, RotateCcw, Unlock } from 'lucide-react';
import { useTemplates } from '../../context/TemplatesContext';
import { TemplateSectionCategory } from '../../types/reports';
import { bindPolishOrphans } from '../../utils/polishTypography';

interface SectionHeaderProps {
  index: string;
  title: string;
  subtitle?: string;
}

export const SectionHeader: React.FC<SectionHeaderProps> = ({ index, title, subtitle }) => (
  <div className="border-b border-slate-200 pb-2 mb-4 min-w-0">
    <h3 className="text-sm font-semibold text-slate-900 [overflow-wrap:anywhere]">
      <span className="font-mono-tabular text-blue-900 mr-2">{index}.</span>
      {bindPolishOrphans(title)}
    </h3>
    {subtitle && (
      <p className="mt-0.5 text-xs text-slate-500 [overflow-wrap:anywhere]">
        {bindPolishOrphans(subtitle)}
      </p>
    )}
  </div>
);

interface FieldProps {
  label: string;
  htmlFor?: string;
  hint?: string;
  children: React.ReactNode;
}

function isFormControlElement(
  node: React.ReactNode
): node is React.ReactElement<{ id?: string }> {
  if (!React.isValidElement(node)) return false;
  if (typeof node.type === 'string') {
    return node.type === 'input' || node.type === 'select' || node.type === 'textarea';
  }
  const componentType = node.type as { displayName?: string };
  return componentType.displayName === 'ProfileComboInput';
}

function isSingleLevelWrapper(
  node: React.ReactNode
): node is React.ReactElement<{ children?: React.ReactNode }> {
  if (!React.isValidElement(node)) return false;
  return node.type === 'div' || node.type === 'span' || node.type === React.Fragment;
}

function inspectFieldChildren(children: React.ReactNode): {
  controlCount: number;
  existingId?: string;
} {
  let controlCount = 0;
  let existingId: string | undefined;

  const inspectList = (nodes: React.ReactNode, depth: number) => {
    React.Children.forEach(nodes, (child) => {
      if (isFormControlElement(child)) {
        controlCount += 1;
        if (controlCount === 1 && typeof child.props.id === 'string' && child.props.id.length > 0) {
          existingId = child.props.id;
        }
      } else if (depth < 1 && isSingleLevelWrapper(child)) {
        inspectList(child.props.children, depth + 1);
      }
    });
  };

  inspectList(children, 0);
  return { controlCount, existingId };
}

function injectControlId(
  children: React.ReactNode,
  targetId: string,
  depth = 0
): React.ReactNode {
  let injected = false;
  return React.Children.map(children, (child) => {
    if (injected) return child;
    if (isFormControlElement(child)) {
      injected = true;
      return React.cloneElement(child, { id: targetId });
    }
    if (depth < 1 && isSingleLevelWrapper(child)) {
      const nextNested = injectControlId(child.props.children, targetId, depth + 1);
      injected = true;
      return React.cloneElement(child, undefined, nextNested);
    }
    return child;
  });
}

export const Field: React.FC<FieldProps> = ({ label, htmlFor, hint, children }) => {
  const generatedId = useId();
  const groupLabelId = `${generatedId}-group-label`;

  if (htmlFor) {
    return (
      <div className="space-y-1.5 min-w-0">
        <label
          htmlFor={htmlFor}
          className="block text-xs font-medium text-slate-700 [overflow-wrap:anywhere]"
        >
          {bindPolishOrphans(label)}
        </label>
        {children}
        {hint && (
          <p className="text-xs text-slate-500 [overflow-wrap:anywhere]">
            {bindPolishOrphans(hint)}
          </p>
        )}
      </div>
    );
  }

  const { controlCount, existingId } = inspectFieldChildren(children);

  if (controlCount === 1) {
    const resolvedId = existingId ?? generatedId;
    const enhancedChildren = existingId ? children : injectControlId(children, resolvedId);
    return (
      <div className="space-y-1.5 min-w-0">
        <label
          htmlFor={resolvedId}
          className="block text-xs font-medium text-slate-700 [overflow-wrap:anywhere]"
        >
          {bindPolishOrphans(label)}
        </label>
        {enhancedChildren}
        {hint && (
          <p className="text-xs text-slate-500 [overflow-wrap:anywhere]">
            {bindPolishOrphans(hint)}
          </p>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-1.5 min-w-0" role="group" aria-labelledby={groupLabelId}>
      <span
        id={groupLabelId}
        className="block text-xs font-medium text-slate-700 [overflow-wrap:anywhere]"
      >
        {bindPolishOrphans(label)}
      </span>
      {children}
      {hint && (
        <p className="text-xs text-slate-500 [overflow-wrap:anywhere]">
          {bindPolishOrphans(hint)}
        </p>
      )}
    </div>
  );
};

export const inputClass =
  'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-900 focus:ring-1 focus:ring-blue-900/20 focus:outline-none disabled:bg-slate-50 disabled:text-slate-600 disabled:cursor-not-allowed transition-colors';

export const textareaClass =
  'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-900 focus:ring-1 focus:ring-blue-900/20 focus:outline-none disabled:bg-slate-50 disabled:text-slate-600 disabled:cursor-not-allowed transition-colors leading-relaxed';

function extractSelectionOrFullText(
  el: HTMLTextAreaElement | null,
  fallbackValue: string
): { text: string; fromSelection: boolean } {
  if (el && typeof el.selectionStart === 'number' && typeof el.selectionEnd === 'number') {
    const start = el.selectionStart;
    const end = el.selectionEnd;
    if (end > start) {
      const selected = el.value.slice(start, end);
      if (selected.trim().length > 0) {
        return { text: selected.trim(), fromSelection: true };
      }
    }
  }
  return { text: fallbackValue.trim(), fromSelection: false };
}

function applyTemplateInsertion(
  currentValue: string,
  insertedText: string,
  mode: 'append' | 'replace'
): string {
  const current = currentValue.trim();
  if (mode === 'replace' || !current) return insertedText;
  return `${current}\n${insertedText}`;
}

interface TemplateTextareaFieldProps {
  label: string;
  value: string;
  onChange: (val: string) => void;
  category: TemplateSectionCategory;
  placeholder?: string;
  rows?: number;
}

export const TemplateTextareaField: React.FC<TemplateTextareaFieldProps> = ({
  label,
  value,
  onChange,
  category,
  placeholder,
  rows = 3,
}) => {
  const textareaId = useId();
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const templates = useTemplates();
  const hasContent = value.trim().length > 0;

  return (
    <div className="space-y-1.5 min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label
          htmlFor={textareaId}
          className="block text-xs font-medium text-slate-700 [overflow-wrap:anywhere]"
        >
          {bindPolishOrphans(label)}
        </label>
        {templates && (
          <div className="flex items-center gap-1.5">
            {hasContent && (
              <button
                type="button"
                onClick={() => {
                  const { text, fromSelection } = extractSelectionOrFullText(
                    textareaRef.current,
                    value
                  );
                  templates.openSaveTemplate({
                    fieldLabel: label,
                    suggestedCategory: category,
                    initialContent: text,
                    fromSelection,
                  });
                }}
                title="Zapisz cały wpis lub zaznaczony fragment jako szablon własny"
                className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50 hover:text-blue-900 disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <BookmarkPlus className="w-3 h-3 text-blue-900" />
                <span>Zapisz jako szablon</span>
              </button>
            )}
            <button
              type="button"
              onClick={() =>
                templates.openTemplatePicker({
                  fieldLabel: label,
                  suggestedCategory: category,
                  onApply: (text, mode) =>
                    onChange(applyTemplateInsertion(value, text, mode)),
                })
              }
              title="Wstaw zapisany wcześniej szablon własny"
              className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-blue-50 hover:border-blue-200 hover:text-blue-900 disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Bookmark className="w-3 h-3 text-blue-900" />
              <span>
                Szablony własne
                {templates.templatesCount > 0 ? ` (${templates.templatesCount})` : ''}
              </span>
            </button>
          </div>
        )}
      </div>
      <textarea
        id={textareaId}
        ref={textareaRef}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        rows={rows}
        placeholder={placeholder}
        className={textareaClass}
      />
    </div>
  );
};

interface ConclusionsFieldProps {
  label: string;
  value: string;
  onChange: (val: string) => void;
  onOpenPicker: () => void;
  placeholder?: string;
  rows?: number;
}

export const ConclusionsField: React.FC<ConclusionsFieldProps> = ({
  label,
  value,
  onChange,
  onOpenPicker,
  placeholder,
  rows = 5,
}) => {
  const textareaId = useId();
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const templates = useTemplates();
  const hasContent = value.trim().length > 0;

  return (
    <div className="space-y-1.5 min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label
          htmlFor={textareaId}
          className="block text-xs font-medium text-slate-700 [overflow-wrap:anywhere]"
        >
          {bindPolishOrphans(label)}
        </label>
        <div className="flex flex-wrap items-center gap-1.5">
          {templates && hasContent && (
            <button
              type="button"
              onClick={() => {
                const { text, fromSelection } = extractSelectionOrFullText(
                  textareaRef.current,
                  value
                );
                templates.openSaveTemplate({
                  fieldLabel: label,
                  suggestedCategory: 'wnioski_ewaluacja',
                  initialContent: text,
                  fromSelection,
                });
              }}
              title="Zapisz treść lub zaznaczony fragment jako szablon własny"
              className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-blue-900 disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <BookmarkPlus className="w-3.5 h-3.5 text-blue-900" />
              <span>Zapisz jako szablon</span>
            </button>
          )}
          {templates && (
            <button
              type="button"
              onClick={() =>
                templates.openTemplatePicker({
                  fieldLabel: label,
                  suggestedCategory: 'wnioski_ewaluacja',
                  onApply: (text, mode) =>
                    onChange(applyTemplateInsertion(value, text, mode)),
                })
              }
              className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-blue-50 hover:border-blue-200 hover:text-blue-900 disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Bookmark className="w-3.5 h-3.5 text-blue-900" />
              <span>
                Szablony własne
                {templates.templatesCount > 0 ? ` (${templates.templatesCount})` : ''}
              </span>
            </button>
          )}
          <button
            type="button"
            onClick={onOpenPicker}
            className="inline-flex items-center gap-1.5 rounded-md border border-blue-200 bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-900 hover:bg-blue-100 disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>Wstaw z bazy wniosków</span>
          </button>
        </div>
      </div>
      <textarea
        id={textareaId}
        ref={textareaRef}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        rows={rows}
        placeholder={placeholder}
        className={textareaClass}
      />
    </div>
  );
};

function formatLastModifiedTimestamp(
  isoDate?: string
): { short: string; full: string; iso: string } | null {
  if (!isoDate) return null;
  const parsedMs = Date.parse(isoDate);
  if (!Number.isFinite(parsedMs)) return null;
  const date = new Date(parsedMs);
  return {
    short: new Intl.DateTimeFormat('pl-PL', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(date),
    full: new Intl.DateTimeFormat('pl-PL', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    }).format(date),
    iso: date.toISOString(),
  };
}

interface FormTopBarProps {
  docTitle: string;
  metaText: string;
  updatedAt?: string;
  isLocked?: boolean;
  onToggleLock?: () => void;
  onResetDoc: () => void;
}

export const FormTopBar: React.FC<FormTopBarProps> = ({
  docTitle,
  metaText,
  updatedAt,
  isLocked = false,
  onToggleLock,
  onResetDoc,
}) => {
  const formattedUpdated = formatLastModifiedTimestamp(updatedAt);

  return (
    <div className="border-b border-slate-200 pb-4 mb-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0 flex-1">
          <p className="text-xs text-slate-500 [overflow-wrap:anywhere]">
            {bindPolishOrphans(metaText)}
          </p>
          <div className="mt-0.5 flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
            <h2 className="text-lg font-semibold text-slate-900 max-w-full [overflow-wrap:anywhere]">
              {bindPolishOrphans(docTitle)}
            </h2>
            {isLocked && (
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-800 whitespace-nowrap shrink-0">
                <Lock className="w-3 h-3 text-amber-700 shrink-0" aria-hidden="true" />
                <span>Zablokowana (archiwum)</span>
              </span>
            )}
            {formattedUpdated && (
              <span
                className="inline-flex items-center gap-1 text-[11px] text-slate-500 whitespace-nowrap shrink-0"
                title={`Ostatnia modyfikacja dokumentu: ${formattedUpdated.full}`}
              >
                <Clock className="w-3 h-3 text-slate-400 shrink-0" aria-hidden="true" />
                <span>Ostatnia modyfikacja:</span>
                <time
                  dateTime={formattedUpdated.iso}
                  className="font-mono-tabular text-slate-600"
                >
                  {formattedUpdated.short}
                </time>
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {onToggleLock && (
            <button
              type="button"
              onClick={onToggleLock}
              aria-pressed={isLocked}
              title={
                isLocked
                  ? 'Odblokuj kartę do dalszej edycji'
                  : 'Zablokuj kartę jako zatwierdzoną lub archiwalną, aby zapobiec przypadkowym zmianom'
              }
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isLocked
                  ? 'border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100'
                  : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50 hover:text-slate-900'
              }`}
            >
              {isLocked ? (
                <>
                  <Unlock className="w-3.5 h-3.5 text-amber-700" />
                  <span>Odblokuj</span>
                </>
              ) : (
                <>
                  <Lock className="w-3.5 h-3.5 text-slate-600" />
                  <span>Zablokuj (archiwum)</span>
                </>
              )}
            </button>
          )}
          <button
            type="button"
            disabled={isLocked}
            onClick={onResetDoc}
            title={
              isLocked
                ? 'Odblokuj kartę, aby wyczyścić jej pola'
                : 'Wyczyść wszystkie pola formularza tej karty'
            }
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-red-50 hover:border-red-200 hover:text-red-700 disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-white disabled:hover:border-slate-300 disabled:hover:text-slate-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Wyczyść kartę</span>
          </button>
        </div>
      </div>

      {isLocked && (
        <div
          role="status"
          className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-200 bg-amber-50/70 px-3.5 py-2.5 text-xs text-amber-950"
        >
          <div className="flex items-start sm:items-center gap-2 min-w-0 flex-1">
            <Lock className="w-3.5 h-3.5 mt-0.5 sm:mt-0 text-amber-700 shrink-0" aria-hidden="true" />
            <p className="leading-relaxed [overflow-wrap:anywhere]">
              <strong>{bindPolishOrphans('Karta zablokowana (archiwum).')}</strong>{' '}
              {bindPolishOrphans(
                'Edycja pól, nadpisywanie danymi z Profilu oraz usuwanie są wyłączone. Możesz drukować dokument, pobierać PDF lub utworzyć jego edytowalną kopię.'
              )}
            </p>
          </div>
          {onToggleLock && (
            <button
              type="button"
              onClick={onToggleLock}
              className="inline-flex items-center gap-1.5 rounded-md border border-amber-300 bg-white px-2.5 py-1 text-xs font-semibold text-amber-900 hover:bg-amber-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Unlock className="w-3.5 h-3.5" />
              <span>Odblokuj do edycji</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
};

export const DataMinimizationHint: React.FC = () => (
  <div
    role="note"
    className="no-print flex items-start gap-2.5 rounded-lg border border-blue-200/80 bg-blue-50/70 px-3.5 py-2.5 text-xs leading-relaxed text-slate-700"
  >
    <Info className="w-4 h-4 mt-0.5 text-blue-900 shrink-0" aria-hidden="true" />
    <p className="min-w-0 [overflow-wrap:anywhere]">
      <strong className="font-semibold text-slate-900">Minimalizacja danych: </strong>
      {bindPolishOrphans(
        'Wpisuj tylko dane niezbędne do sporządzenia dokumentu. Unikaj zbędnych danych identyfikujących ucznia oraz danych o zdrowiu, jeśli nie są konieczne (zob. Regulamin § 5.3).'
      )}
    </p>
  </div>
);

