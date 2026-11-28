import React from 'react';
import { AlertTriangle, Download, RefreshCw, Trash2 } from 'lucide-react';
import { exportRawIndexedDbBackup, wipeDatabaseForRecovery } from '../utils/storage';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
  confirmReset: boolean;
  isResetting: boolean;
  backupFailedAckRequired: boolean;
  backupFailedAckChecked: boolean;
  recoveryFeedback: { type: 'success' | 'error'; message: string } | null;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = {
      hasError: false,
      errorMessage: '',
      confirmReset: false,
      isResetting: false,
      backupFailedAckRequired: false,
      backupFailedAckChecked: false,
      recoveryFeedback: null,
    };
  }

  static getDerivedStateFromError(error: Error): Partial<ErrorBoundaryState> {
    return {
      hasError: true,
      errorMessage: error?.message || 'Nieznany błąd wykonania aplikacji.',
    };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo): void {
    console.error('E-Sprawozdania ErrorBoundary:', error, errorInfo);
  }

  handleDownloadBackup = async () => {
    try {
      const ok = await exportRawIndexedDbBackup();
      if (ok) {
        this.setState({
          recoveryFeedback: {
            type: 'success',
            message: 'Pobrano awaryjną kopię danych z lokalnej bazy IndexedDB.',
          },
        });
      } else {
        this.setState({
          recoveryFeedback: {
            type: 'error',
            message: 'Nie znaleziono zapisanych danych w IndexedDB lub dostęp do bazy jest zablokowany.',
          },
        });
      }
    } catch {
      this.setState({
        recoveryFeedback: {
          type: 'error',
          message: 'Nie udało się odczytać danych z bazy IndexedDB.',
        },
      });
    }
  };

  handleRefresh = () => {
    window.location.reload();
  };

  handleConfirmReset = async () => {
    if (this.state.isResetting) return;
    this.setState({ isResetting: true, recoveryFeedback: null });

    let backupDownloaded = false;
    if (!(this.state.backupFailedAckRequired && this.state.backupFailedAckChecked)) {
      try {
        backupDownloaded = await exportRawIndexedDbBackup();
      } catch {
        backupDownloaded = false;
      }

      if (!backupDownloaded) {
        this.setState({
          isResetting: false,
          backupFailedAckRequired: true,
          backupFailedAckChecked: false,
          recoveryFeedback: {
            type: 'error',
            message:
              'Nie udało się automatycznie pobrać kopii zapasowej przed resetem (brak możliwych do odczytu danych lub blokada pobierania). Jeśli chcesz mimo to wyczyścić bazę bez kopii, zaznacz potwierdzenie poniżej.',
          },
        });
        return;
      }
    }

    const res = await wipeDatabaseForRecovery();
    if (res.ok) {
      if (backupDownloaded) {
        window.setTimeout(() => {
          window.location.reload();
        }, 250);
      } else {
        window.location.reload();
      }
      return;
    }

    this.setState({
      isResetting: false,
      confirmReset: false,
      backupFailedAckRequired: false,
      backupFailedAckChecked: false,
      recoveryFeedback: {
        type: 'error',
        message: backupDownloaded
          ? `Pobrano kopię zapasową JSON przed resetem. ${res.error}`
          : res.error,
      },
    });
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-6 md:p-8 shadow-lg space-y-5">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-6 h-6 text-red-600 shrink-0 mt-0.5" />
            <div>
              <h1 className="text-lg font-bold text-slate-900">
                Wystąpił nieoczekiwany błąd aplikacji
              </h1>
              <p className="mt-1 text-sm text-slate-600 leading-relaxed">
                Program napotkał błąd podczas wyświetlania danych. Twoje dokumenty w przeglądarce nie zostały usunięte — możesz najpierw pobrać kopię zapasową JSON, a następnie odświeżyć stronę.
              </p>
            </div>
          </div>

          {this.state.errorMessage && (
            <div className="rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-mono-tabular text-slate-700 break-words">
              {this.state.errorMessage}
            </div>
          )}

          {this.state.recoveryFeedback && (
            <div
              role="alert"
              className={`rounded-lg border px-3.5 py-2.5 text-xs font-medium ${
                this.state.recoveryFeedback.type === 'success'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                  : 'border-red-200 bg-red-50 text-red-900'
              }`}
            >
              {this.state.recoveryFeedback.message}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => void this.handleDownloadBackup()}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-900 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 transition-colors cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>Pobierz kopię danych (JSON)</span>
            </button>

            <button
              type="button"
              onClick={this.handleRefresh}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 transition-colors cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              <span>Odśwież</span>
            </button>

            {!this.state.confirmReset && (
              <button
                type="button"
                onClick={() =>
                  this.setState({
                    confirmReset: true,
                    backupFailedAckRequired: false,
                    backupFailedAckChecked: false,
                  })
                }
                className="inline-flex items-center gap-2 rounded-lg border border-red-300 bg-red-50 px-4 py-2 text-xs font-semibold text-red-800 hover:bg-red-100 transition-colors cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
                <span>Zresetuj dane</span>
              </button>
            )}
          </div>

          {this.state.confirmReset && (
            <div className="rounded-lg border border-red-200 bg-red-50/70 p-4 space-y-3">
              <p className="text-xs font-medium text-red-900 leading-relaxed">
                Czy na pewno chcesz trwale usunąć wszystkie lokalnie zapisane dane z IndexedDB i przywrócić czysty stan aplikacji? Przed usunięciem program automatycznie podejmie próbę pobrania kopii JSON.
              </p>

              {this.state.backupFailedAckRequired && (
                <label className="flex items-start gap-2 rounded-md border border-red-300 bg-white p-2.5 text-xs text-red-950 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={this.state.backupFailedAckChecked}
                    onChange={(e) => this.setState({ backupFailedAckChecked: e.target.checked })}
                    className="mt-0.5 h-3.5 w-3.5 rounded border-red-400 text-red-700 focus:ring-red-700"
                  />
                  <span>
                    Rozumiem, że nie udało się pobrać kopii zapasowej i chcę mimo to trwale usunąć dane lokalne.
                  </span>
                </label>
              )}

              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  disabled={
                    this.state.isResetting ||
                    (this.state.backupFailedAckRequired && !this.state.backupFailedAckChecked)
                  }
                  onClick={() => void this.handleConfirmReset()}
                  className="rounded-lg bg-red-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-red-800 disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer"
                >
                  {this.state.isResetting
                    ? 'Pobieranie kopii i resetowanie…'
                    : 'Pobierz kopię i zresetuj dane'}
                </button>
                <button
                  type="button"
                  disabled={this.state.isResetting}
                  onClick={() =>
                    this.setState({
                      confirmReset: false,
                      backupFailedAckRequired: false,
                      backupFailedAckChecked: false,
                    })
                  }
                  className="rounded-lg border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 transition-colors cursor-pointer"
                >
                  Anuluj
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }
}
