// @vitest-environment jsdom
import { useState } from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AboutView } from '../AboutView';
import { ConfirmModal } from '../ConfirmModal';
import { BackupJsonView } from '../BackupJsonView';
import { DirectorSupervisionView } from '../DirectorSupervisionView';
import { ExportCoordinatorModal } from '../ExportCoordinatorModal';
import { ExportSupervisionModal } from '../ExportSupervisionModal';
import { ProfileView } from '../ProfileView';
import { TemplatePickerModal } from '../TemplatePickerModal';
import { WnioskiDatabaseView } from '../WnioskiDatabaseView';
import { EfektyNauczaniaForm } from '../forms/EfektyNauczaniaForm';
import { Field, TemplateTextareaField } from '../forms/FormPrimitives';
import { OpiniaFunkcjonowaniaUczniaForm } from '../forms/OpiniaFunkcjonowaniaUczniaForm';
import { PodsumowanieSpecjalistyForm } from '../forms/PodsumowanieSpecjalistyForm';
import { ProtokolRadyPedagogicznejForm } from '../forms/ProtokolRadyPedagogicznejForm';
import { UzasadnienieNdstForm } from '../forms/UzasadnienieNdstForm';
import { UzasadnienieNieklasyfikowaniaForm } from '../forms/UzasadnienieNieklasyfikowaniaForm';
import { ZbiorczeEfektyForm } from '../forms/ZbiorczeEfektyForm';
import { PrintDocumentRenderer } from '../print/PrintDocumentRenderer';
import {
  createDefaultProfile,
  createDocumentByType,
  createInitialAppState,
} from '../../utils/documentFactory';
import { MAX_ZIP_ENTRY_BYTES } from '../../utils/importLimits';
import { buildFullBackupPayload } from '../../utils/storage';
import { buildCoordinatorPackagePayload } from '../../utils/coordinatorSync';
import {
  aggregateClassCollectiveReports,
  buildSupervisionPackagePayload,
} from '../../utils/supervision';

describe('UI flows: ConfirmModal & BackupJsonView', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('ConfirmModal renderuje treść, wywołuje onConfirm/onCancel i reaguje na Escape', () => {
    const onConfirm = vi.fn();
    const onCancel = vi.fn();

    const { rerender } = render(
      <ConfirmModal
        isOpen={true}
        title="Potwierdź akcję"
        description="Czy na pewno chcesz kontynuować?"
        confirmLabel="Wykonaj"
        cancelLabel="Wróć"
        onConfirm={onConfirm}
        onCancel={onCancel}
      >
        <p>Dodatkowa informacja</p>
      </ConfirmModal>
    );

    expect(screen.getByRole('dialog')).toBeTruthy();
    expect(screen.getByText('Potwierdź akcję')).toBeTruthy();
    expect(screen.getByText('Dodatkowa informacja')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Wykonaj' }));
    expect(onConfirm).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: 'Wróć' }));
    expect(onCancel).toHaveBeenCalledTimes(1);

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onCancel).toHaveBeenCalledTimes(2);

    rerender(
      <ConfirmModal
        isOpen={false}
        title="Potwierdź akcję"
        description="Czy na pewno chcesz kontynuować?"
        confirmLabel="Wykonaj"
        onConfirm={onConfirm}
        onCancel={onCancel}
      />
    );
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('BackupJsonView: przepływ import -> potwierdzenie przekazuje sparsowany stan do onImportState i zgłasza błędny plik', async () => {
    const currentState = createInitialAppState();
    const importedState = createInitialAppState();
    importedState.profile.fullName = 'Karolina Lewandowska';
    const jsonPayload = JSON.stringify(buildFullBackupPayload(importedState));

    const onImportState = vi.fn();
    const { container } = render(
      <BackupJsonView
        state={currentState}
        onImportState={onImportState}
        onRequestFullReset={vi.fn()}
        onOpenShareModal={vi.fn()}
        onOpenSupervisionExport={vi.fn()}
        onGoToSupervision={vi.fn()}
      />
    );

    const fileInput = container.querySelector('input[type="file"]') as HTMLInputElement;
    expect(fileInput).toBeTruthy();

    const validFile = {
      name: 'kopia-testowa.json',
      size: jsonPayload.length,
      text: async () => jsonPayload,
      arrayBuffer: async () => new ArrayBuffer(0),
    } as unknown as File;

    fireEvent.change(fileInput, { target: { files: [validFile] } });

    await waitFor(() => {
      expect(onImportState).toHaveBeenCalledTimes(1);
    });
    const passedState = onImportState.mock.calls[0]?.[0];
    expect(passedState?.profile.fullName).toBe('Karolina Lewandowska');

    const badJson = '{uszkodzony json';
    const badFile = {
      name: 'uszkodzona.json',
      size: badJson.length,
      text: async () => badJson,
      arrayBuffer: async () => new ArrayBuffer(0),
    } as unknown as File;

    fireEvent.change(fileInput, { target: { files: [badFile] } });

    await waitFor(() => {
      expect(screen.getByRole('alert')).toBeTruthy();
    });
    expect(onImportState).toHaveBeenCalledTimes(1);
  });

  it('BackupJsonView: eksport ZIP o rozmiarze rozpakowanym > 25 MiB wyświetla ostrzeżenie po pobraniu', () => {
    const base = createInitialAppState();
    const bigDoc = createDocumentByType('karta_informacyjna', base.profile);
    if (bigDoc.type === 'karta_informacyjna') {
      bigDoc.studentAchievements = 'Powtarzalny wpis do testu A-01. '.repeat(900_000);
    }
    const oversizedState = {
      ...base,
      documents: [bigDoc],
      activeDocumentId: bigDoc.id,
    };

    const origCreateObjectUrl = URL.createObjectURL;
    const origRevokeObjectUrl = URL.revokeObjectURL;
    URL.createObjectURL = vi.fn(() => 'blob:mock-zip');
    URL.revokeObjectURL = vi.fn();
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

    try {
      render(
        <BackupJsonView
          state={oversizedState}
          onImportState={vi.fn()}
          onRequestFullReset={vi.fn()}
          onOpenShareModal={vi.fn()}
          onOpenSupervisionExport={vi.fn()}
          onGoToSupervision={vi.fn()}
        />
      );

      fireEvent.click(screen.getByRole('button', { name: 'Pobierz archiwum .ZIP' }));

      const statusBanner = screen.getByRole('status');
      expect(statusBanner.textContent).toContain('po rozpakowaniu');
      expect(statusBanner.textContent).toContain('25 MiB');
      expect(MAX_ZIP_ENTRY_BYTES).toBe(25 * 1024 * 1024);
    } finally {
      URL.createObjectURL = origCreateObjectUrl;
      URL.revokeObjectURL = origRevokeObjectUrl;
    }
  }, 15000);

  it('ZbiorczeEfektyForm: przycisk "Zaczytaj z kart" automatycznie scala powtarzające się wpisy i pokazuje komunikat', () => {
    const base = createInitialAppState();
    const card1 = createDocumentByType('efekty_nauczania', base.profile);
    const card2 = createDocumentByType('efekty_nauczania', base.profile);
    const coord = createDocumentByType('zbiorcze_efekty', base.profile);

    if (
      card1.type !== 'efekty_nauczania' ||
      card2.type !== 'efekty_nauczania' ||
      coord.type !== 'zbiorcze_efekty'
    ) {
      throw new Error('Nieoczekiwany typ dokumentu');
    }

    card1.className = '2A';
    card1.educationalTrips = '• Wycieczka do ZOO';
    card1.futureConclusions = '• Ćwiczyć czytanie';

    card2.className = '2B';
    card2.educationalTrips = '- wycieczka  do zoo';
    card2.futureConclusions = '• Ćwiczyć czytanie\n• Więcej gier dydaktycznych';

    coord.mode = 'wczesnoszkolna';

    const onChange = vi.fn();
    render(
      <ZbiorczeEfektyForm
        doc={coord}
        allDocuments={[card1, card2, coord]}
        profile={base.profile}
        onChange={onChange}
        onOpenConclusionsPicker={vi.fn()}
        onRequestReset={vi.fn()}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: /Zaczytaj z kart \(2\)/i }));

    expect(onChange).toHaveBeenCalledTimes(1);
    const updated = onChange.mock.calls[0]?.[0];
    expect(updated?.educationalTrips).toBe('Kl. 2A, 2B: Wycieczka do ZOO');
    expect(updated?.futureConclusions).toBe(
      '• Kl. 2A, 2B: Ćwiczyć czytanie\n• Kl. 2B: Więcej gier dydaktycznych'
    );

    const status = screen.getByRole('status');
    expect(status.textContent).toContain('Zaczytano dane z 2 kart');
    expect(status.textContent).toContain('scalono 2 powtarzające się wpisy w pkt 03–04');
  });

  it('AboutView: umożliwia ręczne sprawdzenie aktualizacji oraz instalację po kliknięciu Później', () => {
    const onCheckPwaUpdate = vi.fn();
    const onApplyPwaUpdate = vi.fn();

    const { rerender } = render(
      <AboutView
        activeSection="info"
        onChangeSection={vi.fn()}
        pwaUpdateState={{
          hasPendingUpdate: false,
          promptVisible: false,
          checkStatus: 'up_to_date',
          checkMessage: 'Korzystasz z najnowszej dostępnej wersji programu.',
          lastCheckedAt: '2026-12-12T12:00:00.000Z',
        }}
        onCheckPwaUpdate={onCheckPwaUpdate}
        onApplyPwaUpdate={onApplyPwaUpdate}
      />
    );

    const checkBtn = screen.getByRole('button', { name: 'Sprawdź aktualizacje' });
    fireEvent.click(checkBtn);
    expect(onCheckPwaUpdate).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Korzystasz z najnowszej dostępnej wersji programu.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Zaktualizuj teraz' })).toBeNull();

    rerender(
      <AboutView
        activeSection="info"
        onChangeSection={vi.fn()}
        pwaUpdateState={{
          hasPendingUpdate: true,
          promptVisible: false,
          checkStatus: 'available',
          checkMessage: 'Dostępna jest nowa wersja programu gotowa do instalacji.',
          lastCheckedAt: '2026-12-12T12:01:00.000Z',
        }}
        pwaUpdateBlockReason={null}
        onCheckPwaUpdate={onCheckPwaUpdate}
        onApplyPwaUpdate={onApplyPwaUpdate}
      />
    );

    expect(screen.getByText(/Górny baner został odłożony na później/i)).toBeTruthy();
    const applyBtn = screen.getByRole('button', { name: 'Zaktualizuj teraz' });
    fireEvent.click(applyBtn);
    expect(onApplyPwaUpdate).toHaveBeenCalledTimes(1);

    rerender(
      <AboutView
        activeSection="info"
        onChangeSection={vi.fn()}
        pwaUpdateState={{
          hasPendingUpdate: true,
          promptVisible: false,
          checkStatus: 'available',
          checkMessage: 'Dostępna jest nowa wersja programu gotowa do instalacji.',
          lastCheckedAt: '2026-12-12T12:01:00.000Z',
        }}
        pwaUpdateBlockReason="Trwa generowanie pliku PDF."
        onCheckPwaUpdate={onCheckPwaUpdate}
        onApplyPwaUpdate={onApplyPwaUpdate}
      />
    );

    const disabledApplyBtn = screen.getByRole('button', { name: 'Zaktualizuj teraz' });
    expect((disabledApplyBtn as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByText('Trwa generowanie pliku PDF.')).toBeTruthy();
  });

  it('ExportSupervisionModal i ProfileView układają klasy alfabetycznie (z liczbami arabskimi i rzymskimi)', () => {
    const base = createInitialAppState();
    base.profile.fullName = 'mgr Anna Nowak';
    base.profile.classesList = ['10A', 'IV A', '2B', 'II A'];

    const onProfileChange = vi.fn();
    const { rerender } = render(
      <ProfileView
        profile={base.profile}
        documentsCount={1}
        onChange={onProfileChange}
        onApplyToAllDocuments={vi.fn()}
      />
    );

    const removeButtons = screen.getAllByRole('button', { name: /^Usuń klasę /i });
    expect(removeButtons.map((b) => b.getAttribute('aria-label'))).toEqual([
      'Usuń klasę II A',
      'Usuń klasę 2B',
      'Usuń klasę IV A',
      'Usuń klasę 10A',
    ]);

    const classInput = screen.getByPlaceholderText('np. 6A');
    fireEvent.change(classInput, { target: { value: '1A' } });
    fireEvent.click(screen.getByRole('button', { name: 'Dodaj klasę' }));
    expect(onProfileChange).toHaveBeenCalledTimes(1);
    expect(onProfileChange.mock.calls[0]?.[0].classesList).toEqual([
      '1A',
      'II A',
      '2B',
      'IV A',
      '10A',
    ]);

    const doc10 = createDocumentByType('efekty_nauczania', base.profile);
    const docIv = createDocumentByType('efekty_nauczania', base.profile);
    const doc2 = createDocumentByType('efekty_nauczania', base.profile);
    const docSpec = createDocumentByType('podsumowanie_specjalisty', base.profile);
    if (
      doc10.type !== 'efekty_nauczania' ||
      docIv.type !== 'efekty_nauczania' ||
      doc2.type !== 'efekty_nauczania'
    ) {
      throw new Error('Nieoczekiwany typ dokumentu');
    }
    doc10.className = '10A';
    doc10.title = 'Matematyka · kl. 10A';
    docIv.className = 'IV A';
    docIv.title = 'Matematyka · kl. IV A';
    doc2.className = '2A';
    doc2.title = 'Matematyka · kl. 2A';
    docSpec.title = 'Pedagog szkolny · Semestr II';

    rerender(
      <ExportSupervisionModal
        isOpen={true}
        profile={base.profile}
        documents={[docSpec, doc10, docIv, doc2]}
        availableYears={[base.profile.schoolYear]}
        defaultYearFilter={base.profile.schoolYear}
        onClose={vi.fn()}
      />
    );

    const checkboxLabels = Array.from(document.querySelectorAll('label'))
      .filter((el) => el.querySelector('input[type="checkbox"]'))
      .map((el) => el.textContent ?? '');
    expect(checkboxLabels).toHaveLength(4);
    expect(checkboxLabels[0]).toContain('Matematyka · kl. 2A');
    expect(checkboxLabels[1]).toContain('Matematyka · kl. IV A');
    expect(checkboxLabels[2]).toContain('Matematyka · kl. 10A');
    expect(checkboxLabels[3]).toContain('Pedagog szkolny · Semestr II');
  });

  it('TemplatePickerModal zachowuje frazę szukania po usunięciu szablonu i zamyka się klawiszem Escape', () => {
    const onClose = vi.fn();
    const onDelete = vi.fn();
    const initialTemplates = [
      {
        id: 't1',
        title: 'Wycieczka do muzeum',
        category: 'sciezka_konkursy_wyjazdy' as const,
        content: 'Wyjście do muzeum historii.',
        createdAt: '2026-12-01T10:00:00.000Z',
      },
      {
        id: 't2',
        title: 'Wycieczka do kina',
        category: 'sciezka_konkursy_wyjazdy' as const,
        content: 'Seans filmowy.',
        createdAt: '2026-12-01T11:00:00.000Z',
      },
    ];

    const { rerender } = render(
      <TemplatePickerModal
        isOpen={true}
        fieldLabel="Wyjazdy edukacyjne"
        suggestedCategory="sciezka_konkursy_wyjazdy"
        customTemplates={initialTemplates}
        onClose={onClose}
        onInsert={vi.fn()}
        onAddTemplate={vi.fn()}
        onDeleteTemplate={onDelete}
      />
    );

    const searchInput = screen.getByPlaceholderText(
      /Szukaj po nazwie lub treści szablonu/i
    ) as HTMLInputElement;
    fireEvent.change(searchInput, { target: { value: 'Wycieczka' } });
    expect(searchInput.value).toBe('Wycieczka');

    const deleteButtons = screen.getAllByRole('button', { name: /^Usuń szablon /i });
    fireEvent.click(deleteButtons[0]!);
    expect(onDelete).toHaveBeenCalledWith('t1');

    rerender(
      <TemplatePickerModal
        isOpen={true}
        fieldLabel="Wyjazdy edukacyjne"
        suggestedCategory="sciezka_konkursy_wyjazdy"
        customTemplates={[initialTemplates[1]!]}
        onClose={onClose}
        onInsert={vi.fn()}
        onAddTemplate={vi.fn()}
        onDeleteTemplate={onDelete}
      />
    );

    const updatedSearchInput = screen.getByPlaceholderText(
      /Szukaj po nazwie lub treści szablonu/i
    ) as HTMLInputElement;
    expect(updatedSearchInput.value).toBe('Wycieczka');

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('DirectorSupervisionView prezentuje pełne dane wychowawcy i przedmiotów oraz poprawny format procentu NKL', () => {
    const base = createInitialAppState();
    base.profile.senderId = 'dir-test-1';
    base.profile.fullName = 'mgr Janina Kowalczyk';
    base.profile.schoolYear = '2026/2027';

    const efekty = createDocumentByType('efekty_nauczania', base.profile);
    const karta = createDocumentByType('karta_informacyjna', base.profile);
    const nkl = createDocumentByType('uzasadnienie_nieklasyfikowania', base.profile);
    if (
      efekty.type !== 'efekty_nauczania' ||
      karta.type !== 'karta_informacyjna' ||
      nkl.type !== 'uzasadnienie_nieklasyfikowania'
    ) {
      throw new Error('Nieoczekiwany typ dokumentu');
    }

    efekty.className = '5A';
    efekty.subject = 'Biologia';
    efekty.individualPathNotApplicable = false;
    efekty.individualPathSummary = 'Indywidualne wsparcie z biologii';
    efekty.competitionsNone = false;
    efekty.competitionsDetails = 'Olimpiada przyrodnicza';
    efekty.educationalTrips = 'Wyjazd do ogrodu botanicznego';
    efekty.preventiveProgram = 'Warsztaty ekologiczne';

    karta.homeroomClass = '5A';
    karta.didacticBaseEnrichment = 'Nowe mikroskopy w pracowni';
    karta.directorTasks = [
      { id: 'dt1', taskType: 'Ewaluacja', results: 'Raport złożony', conclusions: '' },
    ];
    karta.teacherInitiativeTasks = [
      { id: 'ti1', taskType: 'Koło naukowe', results: '12 uczniów', conclusions: '' },
    ];

    nkl.className = '5A';
    nkl.studentName = 'Marek N.';
    nkl.absencePercent = '62%';

    const payload = buildSupervisionPackagePayload(base.profile, [efekty, karta, nkl], {
      schoolYearFilter: '2026/2027',
      semesterFilter: 'all',
    });
    const pkg = {
      id: payload.packageId,
      teacherKey: payload.teacherKey,
      teacherName: base.profile.fullName,
      schoolName: base.profile.schoolName,
      homeroomClass: '5A',
      exportedAt: payload.exportedAt,
      importedAt: payload.exportedAt,
      schoolYearFilter: '2026/2027',
      semesterFilter: 'all' as const,
      teacherProfileSnapshot: payload.teacherProfileSnapshot,
      documents: payload.documents,
    };

    const reports = aggregateClassCollectiveReports([pkg], {}, {
      schoolYear: '2026/2027',
      semester: 'all',
    });

    render(
      <DirectorSupervisionView
        packages={[pkg]}
        reports={reports}
        availableYears={['2026/2027']}
        yearFilter="2026/2027"
        semesterFilter="all"
        selectedClassName="5A"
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
      />
    );

    expect(screen.getByText(/Nieobecność:\s*62%/)).toBeTruthy();
    expect(screen.queryByText(/62%%/)).toBeNull();
    expect(screen.getByText(/Nowe mikroskopy w pracowni/)).toBeTruthy();
    expect(screen.getByText(/Ewaluacja — Raport złożony/)).toBeTruthy();
    expect(screen.getByText(/Koło naukowe — 12 uczniów/)).toBeTruthy();
    expect(screen.getByText(/Indywidualne wsparcie z biologii/)).toBeTruthy();
    expect(screen.getByText(/Olimpiada przyrodnicza/)).toBeTruthy();
    expect(screen.getByText(/Wyjazd do ogrodu botanicznego/)).toBeTruthy();
    expect(screen.getByText(/Warsztaty ekologiczne/)).toBeTruthy();
  });

  it('FormPrimitives wiąże etykiety pól tekstowych z elementem textarea przez htmlFor/id', () => {
    render(
      <TemplateTextareaField
        label="Uwagi o realizacji programu"
        value="Przykładowy wpis"
        onChange={vi.fn()}
        category="podstawa_programowa"
      />
    );

    const textarea = screen.getByLabelText('Uwagi o realizacji programu') as HTMLTextAreaElement;
    expect(textarea.tagName).toBe('TEXTAREA');
    expect(textarea.value).toBe('Przykładowy wpis');
  });

  it('ProtokolRadyPedagogicznejForm umożliwia edycję pól, dodawanie punktów obrad i załączników oraz respektuje blokadę', () => {
    const base = createInitialAppState();
    base.profile.fullName = 'Maria Protokolant';
    base.profile.schoolName = 'LO nr 2';
    const doc = createDocumentByType('protokol_rady_pedagogicznej', base.profile);
    if (doc.type !== 'protokol_rady_pedagogicznej') throw new Error('Nieoczekiwany typ');

    const onChange = vi.fn();
    const { rerender } = render(
      <ProtokolRadyPedagogicznejForm
        doc={doc}
        profile={base.profile}
        availableYears={['2025/2026']}
        onChange={onChange}
        onToggleLock={vi.fn()}
        onRequestReset={vi.fn()}
      />
    );

    const nrInput = screen.getByPlaceholderText('np. 1') as HTMLInputElement;
    fireEvent.change(nrInput, { target: { value: '7' } });
    expect(onChange).toHaveBeenCalledTimes(1);
    const afterNr = onChange.mock.calls[0]?.[0];
    expect(afterNr?.protocolNumber).toBe('7');
    expect(afterNr?.title).toContain('Protokół nr 7/');

    fireEvent.click(screen.getByRole('button', { name: 'Dodaj kolejny punkt obrad' }));
    expect(onChange).toHaveBeenCalledTimes(2);
    expect(onChange.mock.calls[1]?.[0]?.agendaPoints).toHaveLength(3);

    fireEvent.click(screen.getByRole('button', { name: 'Dodaj załącznik' }));
    expect(onChange).toHaveBeenCalledTimes(3);
    expect(onChange.mock.calls[2]?.[0]?.attachments).toHaveLength(3);

    rerender(
      <ProtokolRadyPedagogicznejForm
        doc={{ ...doc, isLocked: true }}
        profile={base.profile}
        availableYears={['2025/2026']}
        onChange={onChange}
        onToggleLock={vi.fn()}
        onRequestReset={vi.fn()}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: 'Dodaj kolejny punkt obrad' }));
    expect(onChange).toHaveBeenCalledTimes(3);
  });

  it('OpiniaFunkcjonowaniaUczniaForm aktualizuje dane ucznia, opcję WOPFU, wpis o życiu domowym i respektuje blokadę', () => {
    const base = createInitialAppState();
    base.profile.fullName = 'Anna Wychowawca';
    base.profile.schoolName = 'SP nr 4';
    const doc = createDocumentByType('opinia_funkcjonowania_ucznia', base.profile);
    if (doc.type !== 'opinia_funkcjonowania_ucznia') throw new Error('Nieoczekiwany typ');

    const onChange = vi.fn();
    const onOpenPicker = vi.fn();
    const { rerender } = render(
      <OpiniaFunkcjonowaniaUczniaForm
        doc={{ ...doc, homeLifeNotes: 'Własna notatka z rozmowy.' }}
        profile={base.profile}
        availableYears={['2025/2026']}
        onChange={onChange}
        onOpenConclusionsPicker={onOpenPicker}
        onToggleLock={vi.fn()}
        onRequestReset={vi.fn()}
      />
    );

    const studentInput = screen.getByPlaceholderText('np. Jan Kowalski') as HTMLInputElement;
    fireEvent.change(studentInput, { target: { value: 'Zofia Wiśniewska' } });
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange.mock.calls[0]?.[0]?.studentName).toBe('Zofia Wiśniewska');
    expect(onChange.mock.calls[0]?.[0]?.title).toContain('Zofia Wiśniewska');

    const wopfuCheckbox = screen.getByLabelText(/aktualną WOPFU/i) as HTMLInputElement;
    fireEvent.click(wopfuCheckbox);
    expect(onChange).toHaveBeenCalledTimes(2);
    expect(onChange.mock.calls[1]?.[0]?.attachWopfu).toBe(true);

    fireEvent.click(
      screen.getByRole('button', { name: /Wstaw: „Brak danych potwierdzonych w szkole”/i })
    );
    expect(onChange).toHaveBeenCalledTimes(3);
    expect(onChange.mock.calls[2]?.[0]?.homeLifeNotes).toBe('Brak danych potwierdzonych w szkole');

    rerender(
      <OpiniaFunkcjonowaniaUczniaForm
        doc={{ ...doc, homeLifeNotes: 'Własna notatka z rozmowy.', isLocked: true }}
        profile={base.profile}
        availableYears={['2025/2026']}
        onChange={onChange}
        onOpenConclusionsPicker={onOpenPicker}
        onToggleLock={vi.fn()}
        onRequestReset={vi.fn()}
      />
    );

    fireEvent.click(
      screen.getByRole('button', { name: /Wstaw: „Brak danych potwierdzonych w szkole”/i })
    );
    expect(onChange).toHaveBeenCalledTimes(3);
  });

  it('ExportCoordinatorModal filtruje karty efektów po przedmiocie i semestrze oraz eksportuje paczkę JSON', () => {
    const base = createInitialAppState();
    base.profile.fullName = 'mgr Tomasz Fizyk';
    base.profile.schoolYear = '2026/2027';

    const mat1 = createDocumentByType('efekty_nauczania', base.profile);
    const fiz1 = createDocumentByType('efekty_nauczania', base.profile);
    const fiz2 = createDocumentByType('efekty_nauczania', base.profile);
    const karta = createDocumentByType('karta_informacyjna', base.profile);
    if (
      mat1.type !== 'efekty_nauczania' ||
      fiz1.type !== 'efekty_nauczania' ||
      fiz2.type !== 'efekty_nauczania'
    ) {
      throw new Error('Nieoczekiwany typ dokumentu');
    }
    mat1.subject = 'Matematyka';
    mat1.className = '6A';
    mat1.semester = 'I';
    mat1.title = 'Matematyka · kl. 6A';

    fiz1.subject = 'Fizyka';
    fiz1.className = '7A';
    fiz1.semester = 'I';
    fiz1.title = 'Fizyka · kl. 7A';

    fiz2.subject = 'Fizyka';
    fiz2.className = '8A';
    fiz2.semester = 'II';
    fiz2.title = 'Fizyka · kl. 8A';

    if (!URL.createObjectURL) {
      Object.defineProperty(URL, 'createObjectURL', {
        writable: true,
        value: vi.fn(() => 'blob:mock-coordinator'),
      });
    } else {
      vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:mock-coordinator');
    }
    if (!URL.revokeObjectURL) {
      Object.defineProperty(URL, 'revokeObjectURL', {
        writable: true,
        value: vi.fn(),
      });
    } else {
      vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    }

    render(
      <ExportCoordinatorModal
        isOpen={true}
        profile={base.profile}
        documents={[mat1, fiz1, fiz2, karta]}
        availableYears={['2026/2027']}
        defaultYearFilter="2026/2027"
        onClose={vi.fn()}
      />
    );

    // Karta informacyjna jest pomijana — widoczne są tylko 3 karty efektów nauczania
    expect(screen.getByText('Karty efektów nauczania (3 z 3)')).toBeTruthy();

    fireEvent.change(screen.getByLabelText('Przedmiot'), { target: { value: 'Fizyka' } });
    expect(screen.getByText('Karty efektów nauczania (2 z 2)')).toBeTruthy();

    fireEvent.change(screen.getByLabelText('Semestr'), { target: { value: 'I' } });
    expect(screen.getByText('Karty efektów nauczania (1 z 1)')).toBeTruthy();
    expect(screen.getByText('Fizyka · kl. 7A')).toBeTruthy();

    expect(screen.getByText(/Uwaga RODO/i)).toBeTruthy();
    expect(screen.queryByText(/pocztą e-mail/i)).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: /Pobierz paczkę dla koordynatora \(1\)/i }));
    expect(screen.getByText(/Pobrano paczkę JSON dla koordynatora \(1 karta\)/i)).toBeTruthy();
  });

  it('ZbiorczeEfektyForm wyświetla otrzymane karty, pozwala na podgląd/usuwanie, zaczytuje z kart i respektuje blokadę', () => {
    const base = createInitialAppState();
    base.profile.fullName = 'Koordynator Matematyki';
    base.profile.schoolYear = '2026/2027';
    base.profile.defaultSemester = 'I';

    const ownCard = createDocumentByType('efekty_nauczania', base.profile);
    const receivedCard = createDocumentByType('efekty_nauczania', base.profile);
    const coordDoc = createDocumentByType('zbiorcze_efekty', base.profile);
    if (
      ownCard.type !== 'efekty_nauczania' ||
      receivedCard.type !== 'efekty_nauczania' ||
      coordDoc.type !== 'zbiorcze_efekty'
    ) {
      throw new Error('Nieoczekiwany typ');
    }

    ownCard.className = '4A';
    ownCard.subject = 'Matematyka';
    ownCard.semester = 'I';

    receivedCard.className = '6B';
    receivedCard.subject = 'Matematyka';
    receivedCard.teacherName = 'mgr Adam Nowak';
    receivedCard.semester = 'I';
    receivedCard.failingGradesCount = '2';
    receivedCard.excellentGradesCount = '4';
    receivedCard.futureConclusions = 'Dodatkowe koło zadaniowe.';

    coordDoc.receivedSubjectCards = [
      {
        id: 'rec-ui-1',
        senderKey: 'adam-nowak',
        senderName: 'mgr Adam Nowak',
        exportedAt: '2026-12-12T10:00:00.000Z',
        importedAt: '2026-12-12T11:00:00.000Z',
        card: receivedCard,
      },
    ];

    const onChange = vi.fn();
    const { rerender } = render(
      <ZbiorczeEfektyForm
        doc={coordDoc}
        allDocuments={[ownCard, coordDoc]}
        profile={base.profile}
        availableYears={['2026/2027']}
        onChange={onChange}
        onOpenConclusionsPicker={vi.fn()}
        onRequestReset={vi.fn()}
      />
    );

    expect(screen.getByText('mgr Adam Nowak')).toBeTruthy();
    expect(screen.getByRole('button', { name: /Zaczytaj z kart \(2\)/i })).toBeTruthy();

    // Podgląd szczegółów karty
    fireEvent.click(screen.getByRole('button', { name: /Podgląd/i }));
    expect(screen.getByText(/Dodatkowe koło zadaniowe\./i)).toBeTruthy();

    // Wyłączenie własnych kart sesji zawęża licznik do 1 karty otrzymanej
    const ownCheckbox = screen.getByLabelText(/Uwzględniaj także własne karty efektów z tej sesji/i);
    fireEvent.click(ownCheckbox);
    expect(screen.getByRole('button', { name: /Zaczytaj z kart \(1\)/i })).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Zaczytaj z kart \(1\)/i }));
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange.mock.calls[0]?.[0]?.rows).toHaveLength(1);
    expect(onChange.mock.calls[0]?.[0]?.rows[0]?.className).toBe('6B');

    // Zablokowana karta blokuje usuwanie i import, ale zachowuje dostępny podgląd
    rerender(
      <ZbiorczeEfektyForm
        doc={{ ...coordDoc, isLocked: true }}
        allDocuments={[ownCard, coordDoc]}
        profile={base.profile}
        availableYears={['2026/2027']}
        onChange={onChange}
        onOpenConclusionsPicker={vi.fn()}
        onRequestReset={vi.fn()}
      />
    );

    const removeBtn = screen.getByRole('button', { name: /^Usuń$/i }) as HTMLButtonElement;
    expect(removeBtn.disabled).toBe(true);
    const importBtn = screen.getByRole('button', {
      name: /Wczytaj karty od nauczycieli/i,
    }) as HTMLButtonElement;
    expect(importBtn.disabled).toBe(true);
  });

  it('ZbiorczeEfektyForm wykrywa poprawioną kartę od nauczyciela podczas importu pliku i otwiera CoordinatorDiffModal', async () => {
    const teacherProfile = createDefaultProfile();
    teacherProfile.senderId = 't-sender-99';
    teacherProfile.fullName = 'mgr Beata Polonistka';
    teacherProfile.schoolYear = '2026/2027';

    const existingCard = createDocumentByType('efekty_nauczania', teacherProfile);
    const coordDoc = createDocumentByType('zbiorcze_efekty', teacherProfile);
    if (existingCard.type !== 'efekty_nauczania' || coordDoc.type !== 'zbiorcze_efekty') {
      throw new Error('Nieoczekiwany typ');
    }

    existingCard.subject = 'Język polski';
    existingCard.className = '5C';
    existingCard.semester = 'I';
    existingCard.failingGradesCount = '1';

    coordDoc.subjectOrStage = 'Język polski';
    coordDoc.semester = 'I';
    coordDoc.receivedSubjectCards = [
      {
        id: 'existing-entry-1',
        senderKey: 't-sender-99',
        senderName: 'mgr Beata Polonistka',
        exportedAt: '2026-12-01T09:00:00.000Z',
        importedAt: '2026-12-01T10:00:00.000Z',
        card: existingCard,
      },
    ];

    const updatedCard = {
      ...existingCard,
      failingGradesCount: '4',
      futureConclusions: 'Poprawiony plan powtórek ortograficznych.',
    };
    const payload = buildCoordinatorPackagePayload(teacherProfile, [updatedCard], {
      subjectFilter: 'Język polski',
      schoolYearFilter: '2026/2027',
      semesterFilter: 'I',
    });
    const file = new File([JSON.stringify(payload)], 'koordynator-polski.json', {
      type: 'application/json',
    });

    const onChange = vi.fn();
    render(
      <ZbiorczeEfektyForm
        doc={coordDoc}
        allDocuments={[coordDoc]}
        profile={teacherProfile}
        availableYears={['2026/2027']}
        onChange={onChange}
        onOpenConclusionsPicker={vi.fn()}
        onRequestReset={vi.fn()}
      />
    );

    const fileInput = screen.getByLabelText('Wybierz pliki JSON z kartami od nauczycieli');
    fireEvent.change(fileInput, { target: { files: [file] } });

    await waitFor(() => {
      expect(screen.getByText('Wykryto aktualizację kart przedmiotowych nauczycieli')).toBeTruthy();
    });
    expect(screen.getByText('Poprawiony plan powtórek ortograficznych.')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Zastosuj wybrane decyzje' }));
    expect(onChange).toHaveBeenCalledTimes(1);
    const nextReceived = onChange.mock.calls[0]?.[0]?.receivedSubjectCards;
    expect(nextReceived).toHaveLength(1);
    expect(nextReceived?.[0]?.card.failingGradesCount).toBe('4');
  });

  it('U-01 UI: ZbiorczeEfektyForm i CoordinatorDiffModal informują o pominiętych starszych wersjach kart z partii', async () => {
    const teacherProfile = createDefaultProfile();
    teacherProfile.senderId = 't-u01-ui';
    teacherProfile.fullName = 'mgr Beata Polonistka';
    teacherProfile.schoolYear = '2026/2027';

    const existingCard = createDocumentByType('efekty_nauczania', teacherProfile);
    if (existingCard.type !== 'efekty_nauczania') throw new Error('Nieoczekiwany typ');
    existingCard.subject = 'Język polski';
    existingCard.className = '7A';
    existingCard.semester = 'I';
    existingCard.failingGradesCount = '0';

    const coordDoc = createDocumentByType('zbiorcze_efekty', teacherProfile);
    if (coordDoc.type !== 'zbiorcze_efekty') throw new Error('Nieoczekiwany typ');
    coordDoc.subjectOrStage = 'Język polski';
    coordDoc.semester = 'I';
    coordDoc.receivedSubjectCards = [
      {
        id: 'existing-entry-u01',
        senderKey: 't-u01-ui',
        senderName: 'mgr Beata Polonistka',
        exportedAt: '2026-12-01T09:00:00.000Z',
        importedAt: '2026-12-01T10:00:00.000Z',
        card: existingCard,
      },
    ];

    const newerPayload = buildCoordinatorPackagePayload(
      teacherProfile,
      [{ ...existingCard, failingGradesCount: '3', futureConclusions: 'Najnowsza wersja' }],
      { subjectFilter: 'Język polski', schoolYearFilter: '2026/2027', semesterFilter: 'I' }
    );
    newerPayload.exportedAt = '2026-12-10T12:00:00.000Z';

    const olderPayload = buildCoordinatorPackagePayload(
      teacherProfile,
      [{ ...existingCard, failingGradesCount: '1', futureConclusions: 'Starsza wersja' }],
      { subjectFilter: 'Język polski', schoolYearFilter: '2026/2027', semesterFilter: 'I' }
    );
    olderPayload.exportedAt = '2026-12-05T12:00:00.000Z';

    const newerFile = new File([JSON.stringify(newerPayload)], 'newer.json', {
      type: 'application/json',
    });
    const olderFile = new File([JSON.stringify(olderPayload)], 'older.json', {
      type: 'application/json',
    });

    const onChange = vi.fn();
    render(
      <ZbiorczeEfektyForm
        doc={coordDoc}
        allDocuments={[coordDoc]}
        profile={teacherProfile}
        availableYears={['2026/2027']}
        onChange={onChange}
        onOpenConclusionsPicker={vi.fn()}
        onRequestReset={vi.fn()}
      />
    );

    const fileInput = screen.getByLabelText('Wybierz pliki JSON z kartami od nauczycieli');
    fireEvent.change(fileInput, { target: { files: [newerFile, olderFile] } });

    await waitFor(() => {
      expect(screen.getByText('Wykryto aktualizację kart przedmiotowych nauczycieli')).toBeTruthy();
    });
    expect(screen.getByText(/starszych wersji tych samych kart z wczytanej partii/i)).toBeTruthy();
    expect(screen.getByText('Najnowsza wersja')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Zastosuj wybrane decyzje' }));
    expect(
      screen.getByText(/Pominięto 1 starszych wersji tych samych kart z wczytanej partii/i)
    ).toBeTruthy();
  });

  it('U-02: ConfirmModal zarządza fokusem, zapętla Tab/Shift+Tab, przywraca fokus po zamknięciu i ustawia inert na tle', () => {
    const ConfirmHarness = () => {
      const [open, setOpen] = useState(false);
      return (
        <div>
          <div data-testid="app-background">
            <button type="button" onClick={() => setOpen(true)}>
              Otwórz okno
            </button>
          </div>
          <ConfirmModal
            isOpen={open}
            title="Potwierdź"
            description="Opis"
            confirmLabel="Zatwierdź"
            onConfirm={() => setOpen(false)}
            onCancel={() => setOpen(false)}
          />
        </div>
      );
    };

    render(<ConfirmHarness />);
    const triggerBtn = screen.getByRole('button', { name: 'Otwórz okno' });
    const bg = screen.getByTestId('app-background');
    triggerBtn.focus();
    expect(document.activeElement).toBe(triggerBtn);
    expect(bg.hasAttribute('inert')).toBe(false);

    fireEvent.click(triggerBtn);

    const dialog = screen.getByRole('dialog');
    expect(bg.hasAttribute('inert')).toBe(true);
    expect(dialog.contains(document.activeElement)).toBe(true);

    const closeBtn = screen.getByRole('button', { name: 'Zamknij' });
    const confirmBtn = screen.getByRole('button', { name: 'Zatwierdź' });
    expect(document.activeElement).toBe(closeBtn);

    // Shift+Tab z pierwszego elementu wraca na ostatni
    fireEvent.keyDown(document, { key: 'Tab', shiftKey: true });
    expect(document.activeElement).toBe(confirmBtn);

    // Tab z ostatniego elementu wraca na pierwszy
    fireEvent.keyDown(document, { key: 'Tab' });
    expect(document.activeElement).toBe(closeBtn);

    // Zamknięcie zdejmuje inert i przywraca fokus do przycisku wywołującego
    fireEvent.click(closeBtn);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(bg.hasAttribute('inert')).toBe(false);
    expect(document.activeElement).toBe(triggerBtn);
  });

  it('U-02: ExportCoordinatorModal przenosi fokus do okna, zapętla Tab/Shift+Tab, ustawia inert na tle i przywraca fokus po zamknięciu', () => {
    const profile = createDefaultProfile();
    profile.fullName = 'Anna Nowak';
    const doc = createDocumentByType('efekty_nauczania', profile);

    const ExportHarness = () => {
      const [open, setOpen] = useState(false);
      return (
        <div>
          <div data-testid="workspace-shell">
            <button type="button" onClick={() => setOpen(true)}>
              Wyślij do koordynatora
            </button>
          </div>
          <ExportCoordinatorModal
            isOpen={open}
            profile={profile}
            documents={[doc]}
            availableYears={['2026/2027']}
            defaultYearFilter="2026/2027"
            onClose={() => setOpen(false)}
          />
        </div>
      );
    };

    render(<ExportHarness />);
    const triggerBtn = screen.getByRole('button', { name: 'Wyślij do koordynatora' });
    const bg = screen.getByTestId('workspace-shell');
    triggerBtn.focus();
    fireEvent.click(triggerBtn);

    const dialog = screen.getByRole('dialog');
    expect(bg.hasAttribute('inert')).toBe(true);
    expect(dialog.contains(document.activeElement)).toBe(true);

    const firstBtn = screen.getByRole('button', { name: 'Zamknij okno' });
    const lastBtn = screen.getByRole('button', { name: /Pobierz paczkę dla koordynatora/i });
    expect(document.activeElement).toBe(firstBtn);

    fireEvent.keyDown(document, { key: 'Tab', shiftKey: true });
    expect(document.activeElement).toBe(lastBtn);

    fireEvent.keyDown(document, { key: 'Tab' });
    expect(document.activeElement).toBe(firstBtn);

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(bg.hasAttribute('inert')).toBe(false);
    expect(document.activeElement).toBe(triggerBtn);
  });

  it('U-03: Field wiąże etykiety z polami wejściowymi, zachowuje jawne htmlFor i nie psuje pól bez pojedynczej kontrolki', () => {
    render(
      <div>
        <Field label="Pole automatyczne">
          <input type="text" placeholder="Wpisz wartość" />
        </Field>
        <Field label="Pole z jawnym htmlFor" htmlFor="custom-explicit-id">
          <input id="custom-explicit-id" type="text" />
        </Field>
        <Field label="Pole bez kontrolki">
          <p>Opis sekcji</p>
        </Field>
        <Field label="Grupa przycisków">
          <div>
            <button type="button">Opcja A</button>
            <button type="button">Opcja B</button>
          </div>
        </Field>
      </div>
    );

    const autoInput = screen.getByLabelText('Pole automatyczne') as HTMLInputElement;
    expect(autoInput.tagName).toBe('INPUT');
    expect(autoInput.id).toBeTruthy();

    const explicitInput = screen.getByLabelText('Pole z jawnym htmlFor') as HTMLInputElement;
    expect(explicitInput.id).toBe('custom-explicit-id');

    expect(screen.getByText('Pole bez kontrolki')).toBeTruthy();
    expect(screen.getByRole('group', { name: 'Grupa przycisków' })).toBeTruthy();
  });

  it('U-03: EfektyNauczaniaForm, ProfileView i WnioskiDatabaseView mają powiązane etykiety i nazwy dostępne pól', () => {
    const profile = createDefaultProfile();
    const doc = createDocumentByType('efekty_nauczania', profile);
    if (doc.type !== 'efekty_nauczania') throw new Error('Nieoczekiwany typ');

    const { unmount: unmountEfekty } = render(
      <EfektyNauczaniaForm
        doc={doc}
        profile={profile}
        availableYears={['2025/2026']}
        onChange={vi.fn()}
        onOpenConclusionsPicker={vi.fn()}
        onRequestReset={vi.fn()}
      />
    );
    expect(
      (screen.getByLabelText('Liczba ocen niedostatecznych') as HTMLInputElement).tagName
    ).toBe('INPUT');
    expect(
      (screen.getByLabelText('Liczba ocen celujących') as HTMLInputElement).tagName
    ).toBe('INPUT');
    expect(
      (screen.getByLabelText('Przedmiot / rodzaj zajęć') as HTMLInputElement).tagName
    ).toBe('INPUT');
    unmountEfekty();

    const { unmount: unmountProfile } = render(
      <ProfileView
        profile={profile}
        documentsCount={0}
        onChange={vi.fn()}
        onApplyToAllDocuments={vi.fn()}
      />
    );
    expect(
      (screen.getByLabelText('Imię i nazwisko nauczyciela / specjalisty') as HTMLInputElement)
        .tagName
    ).toBe('INPUT');
    expect(
      (screen.getByLabelText('Nowa klasa lub oddział') as HTMLInputElement).tagName
    ).toBe('INPUT');
    unmountProfile();

    render(
      <WnioskiDatabaseView
        customWnioski={[]}
        customTemplates={[]}
        canInsertIntoActive={false}
        onInsertToActive={vi.fn()}
        onAddCustomWniosek={vi.fn()}
        onDeleteCustomWniosek={vi.fn()}
        onAddCustomTemplate={vi.fn()}
        onUpdateCustomTemplate={vi.fn()}
        onDeleteCustomTemplate={vi.fn()}
        onOpenShareModal={vi.fn()}
      />
    );
    expect(
      (
        screen.getByRole('combobox', {
          name: /Filtruj bazę wniosków według grupy tematycznej/i,
        }) as HTMLSelectElement
      ).tagName
    ).toBe('SELECT');
  });

  it('U-06: BackupJsonView wyświetla niedrukowany status trwałości danych w przeglądarce', async () => {
    const state = createInitialAppState();
    const { container } = render(
      <BackupJsonView
        state={state}
        onImportState={vi.fn()}
        onRequestFullReset={vi.fn()}
        onOpenShareModal={vi.fn()}
        onOpenSupervisionExport={vi.fn()}
        onGoToSupervision={vi.fn()}
      />
    );

    const statusLine = await screen.findByText(/Trwałość danych w przeglądarce:/i);
    expect(statusLine.className).toContain('no-print');
    expect(container.textContent).toContain('regularnie pobieraj kopię (JSON lub ZIP)');
  });

  it('U-11: formularze z danymi uczniów wyświetlają niedrukowaną podpowiedź minimalizacji danych', () => {
    const profile = createDefaultProfile();
    const hintRegex =
      /Wpisuj tylko dane niezbędne do sporządzenia dokumentu\. Unikaj zbędnych danych identyfikujących ucznia oraz danych o[\s\u00A0]+zdrowiu, jeśli nie są konieczne \(zob\. Regulamin § 5\.3\)\./i;

    const opinia = createDocumentByType('opinia_funkcjonowania_ucznia', profile);
    const ndst = createDocumentByType('uzasadnienie_ndst', profile);
    const nkl = createDocumentByType('uzasadnienie_nieklasyfikowania', profile);
    const spec = createDocumentByType('podsumowanie_specjalisty', profile);
    if (
      opinia.type !== 'opinia_funkcjonowania_ucznia' ||
      ndst.type !== 'uzasadnienie_ndst' ||
      nkl.type !== 'uzasadnienie_nieklasyfikowania' ||
      spec.type !== 'podsumowanie_specjalisty'
    ) {
      throw new Error('Nieoczekiwany typ dokumentu');
    }

    const forms = [
      <OpiniaFunkcjonowaniaUczniaForm
        doc={opinia}
        profile={profile}
        onChange={vi.fn()}
        onOpenConclusionsPicker={vi.fn()}
        onRequestReset={vi.fn()}
      />,
      <UzasadnienieNdstForm doc={ndst} profile={profile} onChange={vi.fn()} onRequestReset={vi.fn()} />,
      <UzasadnienieNieklasyfikowaniaForm
        doc={nkl}
        profile={profile}
        onChange={vi.fn()}
        onRequestReset={vi.fn()}
      />,
      <PodsumowanieSpecjalistyForm
        doc={spec}
        profile={profile}
        onChange={vi.fn()}
        onOpenConclusionsPicker={vi.fn()}
        onRequestReset={vi.fn()}
      />,
    ];

    for (const el of forms) {
      const { unmount } = render(el);
      const note = screen.getByRole('note');
      expect(note.className).toContain('no-print');
      expect(note.textContent).toMatch(hintRegex);
      unmount();
    }

    // Wydruk A4 tych dokumentów nie zawiera podpowiedzi formularzowej
    for (const doc of [opinia, ndst, nkl, spec]) {
      const { container, unmount } = render(<PrintDocumentRenderer doc={doc} isLast={true} />);
      expect(container.textContent).not.toMatch(hintRegex);
      unmount();
    }
  });

  it('Podgląd A4 renderuje stopkę „str. 1 z 1” na karcie i nie duplikuje treści w DOM po pomiarze', () => {
    const profile = createDefaultProfile();
    profile.fullName = 'Anna Kowalska';
    const doc = createDocumentByType('efekty_nauczania', profile);
    if (doc.type === 'efekty_nauczania') {
      doc.subject = 'Matematyka';
      doc.className = '5B';
    }

    const onPageCountChange = vi.fn();
    const { container } = render(
      <PrintDocumentRenderer doc={doc} isLast={true} onPageCountChange={onPageCountChange} />
    );

    const pages = container.querySelectorAll('.a4-page');
    expect(pages.length).toBe(1);
    expect(container.querySelector('.a4-page-footer')?.textContent?.trim()).toBe('str. 1 z\u00A01');
    // Po cyklu pomiaru nie pozostają ukryte duplikaty treści
    expect(screen.getAllByText('Karta sprawozdania z efektów nauczania')).toHaveLength(1);
    expect(onPageCountChange).toHaveBeenCalledWith(doc.id, 1);
  });
});

