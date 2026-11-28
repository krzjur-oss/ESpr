// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ConfirmModal } from '../ConfirmModal';
import { BackupJsonView } from '../BackupJsonView';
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
  });
});
