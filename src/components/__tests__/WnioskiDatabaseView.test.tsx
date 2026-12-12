// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { WnioskiDatabaseView } from '../WnioskiDatabaseView';
import { CustomTemplateEntry, CustomWniosekEntry } from '../../types/reports';

const SAMPLE_WNIOSKI: CustomWniosekEntry[] = [
  {
    id: 'w1',
    categoryId: 'matematyka',
    text: 'Ćwiczyć systematycznie ułamki zwykłe i zadania z proporcji.',
    createdAt: '2026-11-28T10:00:00.000Z',
  },
  {
    id: 'w2',
    categoryId: 'polski_4',
    text: 'Doskonalić czytanie ze zrozumieniem oraz ortografię w wypracowaniach.',
    createdAt: '2026-11-28T10:05:00.000Z',
  },
];

const SAMPLE_TEMPLATES: CustomTemplateEntry[] = [
  {
    id: 't1',
    title: 'Karta matematyczna',
    category: 'oceny_wyniki',
    content: 'Uczniowie utrwalali czytanie poleceń i rozwiązywanie równań.',
    createdAt: '2026-11-28T10:00:00.000Z',
  },
  {
    id: 't2',
    title: 'Profilaktyka czytania',
    category: 'wnioski_ewaluacja',
    content: 'Wskazane są indywidualne konsultacje logopedyczne w przyszłym półroczu.',
    createdAt: '2026-11-28T10:05:00.000Z',
  },
];

function renderDatabaseView() {
  return render(
    <WnioskiDatabaseView
      customWnioski={SAMPLE_WNIOSKI}
      customTemplates={SAMPLE_TEMPLATES}
      canInsertIntoActive={true}
      activeDocumentTitle="Klasa 5A"
      onInsertToActive={vi.fn()}
      onAddCustomWniosek={vi.fn()}
      onDeleteCustomWniosek={vi.fn()}
      onAddCustomTemplate={vi.fn()}
      onUpdateCustomTemplate={vi.fn()}
      onDeleteCustomTemplate={vi.fn()}
      onOpenShareModal={vi.fn()}
    />
  );
}

describe('WnioskiDatabaseView: filtrowanie własnych wniosków i szablonów według treści', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('filtruje zarówno własne wnioski, jak i szablony wyłącznie po ich treści (z pominięciem tytułu szablonu)', () => {
    renderDatabaseView();

    const input = screen.getByRole('textbox', {
      name: 'Wyszukaj własne wnioski i szablony według treści',
    });
    const customSection = input.closest('section') as HTMLElement;
    expect(customSection).toBeTruthy();

    // "czytanie" występuje w treści w2 oraz w treści t1, ale w t2 jest tylko w tytule ("Profilaktyka czytania")
    fireEvent.change(input, { target: { value: 'czytanie' } });

    const scoped = within(customSection);
    expect(scoped.getByText(/Doskonalić/)).toBeTruthy();
    expect(scoped.getByText(/Uczniowie utrwalali/)).toBeTruthy();
    expect(scoped.queryByText(/konsultacje logopedyczne/)).toBeNull();
    expect(scoped.queryByText(/ułamki zwykłe/)).toBeNull();
    expect(scoped.getByText('Własne wnioski (1)')).toBeTruthy();
    expect(scoped.getByText('Szablony własne (1)')).toBeTruthy();
  });

  it('obsługuje wyszukiwanie bez polskich znaków oraz przełącznik typu (Wnioski / Szablony)', () => {
    renderDatabaseView();

    const input = screen.getByRole('textbox', {
      name: 'Wyszukaj własne wnioski i szablony według treści',
    });
    const customSection = input.closest('section') as HTMLElement;
    const scoped = within(customSection);

    // Bez polskich znaków: "ulamki" -> "ułamki"
    fireEvent.change(input, { target: { value: 'ulamki' } });
    expect(scoped.getByText(/zwykłe i zadania z proporcji/)).toBeTruthy();
    expect(scoped.queryByText(/równań/)).toBeNull();

    // Zmiana frazy na "czytanie" i przełączenie na "Szablony"
    fireEvent.change(input, { target: { value: 'czytanie' } });
    fireEvent.click(scoped.getByRole('button', { name: 'Szablony' }));
    expect(scoped.queryByText(/ortografię w wypracowaniach/)).toBeNull();
    expect(scoped.getByText(/rozwiązywanie równań/)).toBeTruthy();

    // Przełączenie na "Wnioski"
    fireEvent.click(scoped.getByRole('button', { name: 'Wnioski' }));
    expect(scoped.getByText(/ortografię w wypracowaniach/)).toBeTruthy();
    expect(scoped.queryByText(/rozwiązywanie równań/)).toBeNull();

    // Wyczyszczenie frazy
    fireEvent.click(scoped.getByRole('button', { name: 'Wyczyść szukanie we własnych wnioskach i szablonach' }));
    expect((input as HTMLInputElement).value).toBe('');
  });

  it('wyświetla komunikat o braku pasujących wpisów oraz obsługuje tryb "Tylko treść" w zakładce Szablony własne', () => {
    renderDatabaseView();

    const input = screen.getByRole('textbox', {
      name: 'Wyszukaj własne wnioski i szablony według treści',
    });
    const customSection = input.closest('section') as HTMLElement;
    const scoped = within(customSection);

    fireEvent.change(input, { target: { value: 'nieistniejacafraza123' } });
    expect(
      scoped.getByText('Brak własnych wniosków i szablonów zawierających wpisaną treść.')
    ).toBeTruthy();

    // Przejście do zakładki "Szablony własne" i włączenie zakresu "Tylko treść"
    fireEvent.click(screen.getByRole('tab', { name: /Szablony własne/i }));
    const tplInput = screen.getByPlaceholderText('Szukaj szablonu po nazwie lub treści...');
    fireEvent.change(tplInput, { target: { value: 'Karta matematyczna' } });
    expect(screen.getByText(/rozwiązywanie równań/)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Tylko treść' }));
    expect(screen.queryByText(/rozwiązywanie równań/)).toBeNull();
    expect(screen.getByText('Brak szablonów spełniających kryteria wyszukiwania.')).toBeTruthy();
  });
});
