// @vitest-environment jsdom
import { useState } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_INSTRUCTION_PRINT_ROLES, InstructionRole } from '../../data/instructions';
import { createDefaultProfile, createDocumentByType } from '../../utils/documentFactory';
import { AboutView } from '../AboutView';
import { DirectorSupervisionView } from '../DirectorSupervisionView';
import { DocumentSidebar } from '../DocumentSidebar';
import { InstructionGuideView } from '../InstructionGuideView';
import { ZbiorczeEfektyForm } from '../forms/ZbiorczeEfektyForm';
import { InstructionPrintSheet } from '../print/InstructionPrintSheet';

describe('Instruction guide center, contextual shortcuts, and A4 print sheets', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('przełącza role Nauczyciel, Koordynator i Nadzór dyrektora, stosuje twarde spacje i uruchamia PDF/Druk', () => {
    const onDownloadPdf = vi.fn();
    const onPrint = vi.fn();

    const Wrapper = () => {
      const [role, setRole] = useState<InstructionRole>('nauczyciel');
      return (
        <InstructionGuideView
          activeRole={role}
          onChangeRole={setRole}
          onDownloadPdf={onDownloadPdf}
          onPrint={onPrint}
        />
      );
    };

    const { container } = render(<Wrapper />);

    expect(screen.getByText('Instrukcja obsługi — Nauczyciel i specjalista')).toBeTruthy();
    expect(container.textContent).toContain('\u00A0');

    // Przełączenie na Koordynatora
    fireEvent.click(screen.getByRole('tab', { name: 'Koordynator' }));
    expect(
      screen.getByText('Instrukcja obsługi — Koordynator zespołu przedmiotowego')
    ).toBeTruthy();
    expect(screen.getAllByText(/Wczytaj karty od nauczycieli/).length).toBeGreaterThan(0);

    // Eksport PDF i wydruk pojedynczej roli
    fireEvent.click(screen.getByRole('button', { name: 'Pobierz PDF (Koordynator)' }));
    expect(onDownloadPdf).toHaveBeenCalledWith(['koordynator']);

    fireEvent.click(screen.getByRole('button', { name: 'Drukuj (Koordynator)' }));
    expect(onPrint).toHaveBeenCalledWith(['koordynator']);

    // Przełączenie na Nadzór dyrektora i eksport kompletu 3 ról
    fireEvent.click(screen.getByRole('tab', { name: 'Nadzór dyrektora' }));
    expect(screen.getByText('Instrukcja obsługi — Nadzór dyrektora')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'PDF kompletu (3 role)' }));
    expect(onDownloadPdf).toHaveBeenCalledWith(DEFAULT_INSTRUCTION_PRINT_ROLES);

    fireEvent.click(screen.getByRole('button', { name: 'Drukuj komplet (3 role)' }));
    expect(onPrint).toHaveBeenCalledWith(DEFAULT_INSTRUCTION_PRINT_ROLES);
  });

  it('przełącza widok w InstructionGuideView na Podgląd A4 z paginacją i zmianą zakresu 3 ról', () => {
    const { container } = render(
      <InstructionGuideView
        activeRole="nauczyciel"
        onChangeRole={vi.fn()}
        onDownloadPdf={vi.fn()}
        onPrint={vi.fn()}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: 'Podgląd A4' }));
    expect(container.querySelectorAll('.a4-document')).toHaveLength(1);
    expect(container.querySelectorAll('.a4-page-footer')).toHaveLength(1);

    fireEvent.click(screen.getByRole('button', { name: 'Komplet 3 ról' }));
    expect(container.querySelectorAll('.a4-document')).toHaveLength(3);
  });

  it('InstructionPrintSheet renderuje osobny arkusz .a4-document z własną numeracją dla każdej roli', () => {
    const { container } = render(
      <div>
        {DEFAULT_INSTRUCTION_PRINT_ROLES.map((role, index) => (
          <InstructionPrintSheet
            key={role}
            role={role}
            isLast={index === DEFAULT_INSTRUCTION_PRINT_ROLES.length - 1}
          />
        ))}
      </div>
    );

    const docs = container.querySelectorAll('.a4-document');
    expect(docs).toHaveLength(3);
    const footers = Array.from(container.querySelectorAll('.a4-page-footer')).map(
      (el) => el.textContent
    );
    expect(footers).toEqual(['str. 1 z\u00A01', 'str. 1 z\u00A01', 'str. 1 z\u00A01']);
  });

  it('AboutView zawiera zakładkę Instrukcja i przełącza sekcję po kliknięciu', () => {
    const onChangeSection = vi.fn();
    render(<AboutView activeSection="info" onChangeSection={onChangeSection} />);

    const tab = screen.getByRole('tab', { name: 'Instrukcja' });
    fireEvent.click(tab);
    expect(onChangeSection).toHaveBeenCalledWith('instrukcja');
  });

  it('skróty kontekstowe w Kreatorze, Zbiorczym sprawozdaniu koordynatora i Nadzorze dyrektora wywołują onOpenInstructions', () => {
    const onOpenTeacherInstructions = vi.fn();
    const onOpenCoordInstructions = vi.fn();
    const onOpenDirectorInstructions = vi.fn();

    const profile = createDefaultProfile();
    const coordDoc = createDocumentByType('zbiorcze_efekty', profile);
    if (coordDoc.type !== 'zbiorcze_efekty') {
      throw new Error('Oczekiwano dokumentu zbiorcze_efekty');
    }

    render(
      <div>
        <DocumentSidebar
          documents={[]}
          filteredDocuments={[]}
          activeDocumentId={null}
          availableYears={[]}
          yearFilter="all"
          searchQuery=""
          sortBy="newest"
          currentProfileYear={profile.schoolYear}
          printMode="active"
          selectedPrintIds={[]}
          batchDocumentsCount={0}
          selectedBatchCount={0}
          onChangeYearFilter={vi.fn()}
          onChangeSearchQuery={vi.fn()}
          onChangeSortBy={vi.fn()}
          onChangePrintMode={vi.fn()}
          onTogglePrintSelect={vi.fn()}
          onToggleSelectAllFiltered={vi.fn()}
          onClearPrintSelection={vi.fn()}
          onDownloadPdfBatch={vi.fn()}
          onPrintBatch={vi.fn()}
          onSelectDocument={vi.fn()}
          onAddDocument={vi.fn()}
          onDuplicateDocument={vi.fn()}
          onToggleDocumentLock={vi.fn()}
          onRequestDeleteDocument={vi.fn()}
          onOpenNewYearModal={vi.fn()}
          onOpenCoordinatorExport={vi.fn()}
          onOpenSupervisionExport={vi.fn()}
          onOpenInstructions={onOpenTeacherInstructions}
        />

        <ZbiorczeEfektyForm
          doc={coordDoc}
          allDocuments={[coordDoc]}
          profile={profile}
          onChange={vi.fn()}
          onOpenConclusionsPicker={vi.fn()}
          onRequestReset={vi.fn()}
          onOpenInstructions={onOpenCoordInstructions}
        />

        <DirectorSupervisionView
          packages={[]}
          reports={[]}
          availableYears={[]}
          yearFilter="all"
          semesterFilter="all"
          selectedClassName={null}
          selectedPrintClasses={[]}
          importFeedback={null}
          onChangeYearFilter={vi.fn()}
          onChangeSemesterFilter={vi.fn()}
          onSelectClass={vi.fn()}
          onTogglePrintClass={vi.fn()}
          onToggleSelectAllClasses={vi.fn()}
          onClearPrintClasses={vi.fn()}
          onImportFiles={vi.fn()}
          onUpdateClassNotes={vi.fn()}
          onRequestDeletePackage={vi.fn()}
          onDownloadClassPdf={vi.fn()}
          onPrintClass={vi.fn()}
          onGenerateBatchPdf={vi.fn()}
          onOpenInstructions={onOpenDirectorInstructions}
        />
      </div>
    );

    fireEvent.click(screen.getByRole('button', { name: 'Instrukcja obsługi' }));
    expect(onOpenTeacherInstructions).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: 'Instrukcja koordynatora' }));
    expect(onOpenCoordInstructions).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: 'Instrukcja nadzoru' }));
    expect(onOpenDirectorInstructions).toHaveBeenCalledTimes(1);
  });

  it('chroni nagłówki kroków, lokalizacje i tabele w instrukcji przed zgniataniem tekstu (regresja układu Koordynatora)', () => {
    const { container } = render(
      <InstructionGuideView
        activeRole="koordynator"
        onChangeRole={vi.fn()}
        onDownloadPdf={vi.fn()}
        onPrint={vi.fn()}
      />
    );

    const stepHeadings = Array.from(container.querySelectorAll('ol h4'));
    expect(stepHeadings.length).toBeGreaterThan(0);
    for (const h4 of stepHeadings) {
      expect(h4.className).toContain('break-words');
      expect(h4.className).not.toContain('[overflow-wrap:anywhere]');
    }

    const locationLabels = screen.getAllByText(/Gdzie w programie:/);
    expect(locationLabels.length).toBe(stepHeadings.length);
    for (const label of locationLabels) {
      const p = label.closest('p');
      expect(p).toBeTruthy();
      expect(p?.className).toContain('break-words');
      expect(p?.className).not.toContain('shrink-0');
    }

    const tables = Array.from(container.querySelectorAll('table'));
    expect(tables).toHaveLength(2);
    for (const table of tables) {
      expect(table.className).toContain('table-fixed');
    }

    const sheetRender = render(<InstructionPrintSheet role="koordynator" />);
    const sheetTables = Array.from(sheetRender.container.querySelectorAll('table'));
    expect(sheetTables).toHaveLength(2);
    for (const table of sheetTables) {
      expect(table.className).toContain('table-fixed');
    }
  });
});
