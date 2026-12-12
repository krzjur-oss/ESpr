// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AboutView } from '../AboutView';
import { ConfirmModal } from '../ConfirmModal';
import { BackupJsonView } from '../BackupJsonView';
import { ExportSupervisionModal } from '../ExportSupervisionModal';
import { ProfileView } from '../ProfileView';
import { ZbiorczeEfektyForm } from '../forms/ZbiorczeEfektyForm';
import { createDocumentByType, createInitialAppState } from '../../utils/documentFactory';
import { MAX_ZIP_ENTRY_BYTES } from '../../utils/importLimits';
import { buildFullBackupPayload } from '../../utils/storage';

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
});
