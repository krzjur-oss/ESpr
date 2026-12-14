import React from 'react';
import { RotateCcw } from 'lucide-react';
import {
  OpiniaFunkcjonowaniaUczniaDoc,
  TeacherProfile,
} from '../../types/reports';
import {
  DEFAULT_OPINIA_BASIS,
  DEFAULT_OPINIA_HOME_LIFE,
  buildOpiniaTitle,
} from '../../utils/documentFactory';
import {
  ConclusionsField,
  DataMinimizationHint,
  Field,
  FormTopBar,
  SectionHeader,
  TemplateTextareaField,
  inputClass,
} from './FormPrimitives';
import {
  ProfileComboInput,
  getProfileClassOptions,
  getProfileDateOptions,
  getProfileSchoolOptions,
  getProfileTeacherOptions,
  getProfileYearOptions,
} from './ProfileComboInput';

interface Props {
  doc: OpiniaFunkcjonowaniaUczniaDoc;
  profile: TeacherProfile;
  availableYears?: string[];
  onChange: (updated: OpiniaFunkcjonowaniaUczniaDoc) => void;
  onOpenConclusionsPicker: () => void;
  onToggleLock?: () => void;
  onRequestReset: () => void;
}

const PURPOSE_PRESETS = [
  'Na potrzeby postępowania przed zespołem orzekającym w Poradni Psychologiczno-Pedagogicznej',
  'Na potrzeby diagnozy psychologiczno-pedagogicznej w poradni',
  'Na wniosek rodziców / opiekunów prawnych',
  'Na potrzeby organizacji pomocy psychologiczno-pedagogicznej w szkole',
];

const ACTIVITY_AREAS: Array<{
  code: string;
  title: string;
  subtitle?: string;
  strengthsKey: keyof OpiniaFunkcjonowaniaUczniaDoc;
  difficultiesKey: keyof OpiniaFunkcjonowaniaUczniaDoc;
  strengthsPlaceholder: string;
  difficultiesPlaceholder: string;
}> = [
  {
    code: 'a)',
    title: 'Uczenie się i stosowanie wiedzy',
    strengthsKey: 'learningStrengths',
    difficultiesKey: 'learningDifficulties',
    strengthsPlaceholder: 'Zainteresowania, tempo przyswajania wiedzy, pamięć, logiczne myślenie, konkretne umiejętności...',
    difficultiesPlaceholder: 'Trudności w czytaniu/pisaniu/liczeniu, koncentracji uwagi oraz warunki sprzyjające lepszemu funkcjonowaniu...',
  },
  {
    code: 'b)',
    title: 'Ogólne zadania i obowiązki',
    subtitle: 'podejmowanie i realizacja zadań, samodzielność, organizacja pracy',
    strengthsKey: 'tasksStrengths',
    difficultiesKey: 'tasksDifficulties',
    strengthsPlaceholder: 'Wytrwałość, przygotowanie do lekcji, podejmowanie zadań indywidualnych i zespołowych...',
    difficultiesPlaceholder: 'Rozpraszanie uwagi, potrzeba instrukcji krok po kroku, wydłużony czas pracy, wsparcie w organizacji...',
  },
  {
    code: 'c)',
    title: 'Porozumiewanie się',
    subtitle: 'rozumienie i tworzenie komunikatów werbalnych i niewerbalnych',
    strengthsKey: 'communicationStrengths',
    difficultiesKey: 'communicationDifficulties',
    strengthsPlaceholder: 'Zasób słownictwa, swoboda wypowiedzi, rozumienie poleceń, komunikacja alternatywna/wspomagająca...',
    difficultiesPlaceholder: 'Trudności z formułowaniem wypowiedzi, rozumieniem złożonych komunikatów, potrzeba komunikatów wizualnych...',
  },
  {
    code: 'd)',
    title: 'Motoryka i mobilność',
    subtitle: 'w tym aktywność manualna, sprawność ruchowa',
    strengthsKey: 'motorStrengths',
    difficultiesKey: 'motorDifficulties',
    strengthsPlaceholder: 'Sprawność ruchowa, koordynacja wzrokowo-ruchowa, grafomotoryka, aktywność podczas zajęć ruchowych...',
    difficultiesPlaceholder: 'Obniżona sprawność manualna, męczliwość dłoni, niezborność ruchowa i zalecane ułatwienia...',
  },
  {
    code: 'e)',
    title: 'Dbanie o siebie i samodzielność',
    subtitle: 'utrzymywanie porządku wokół siebie, dbanie o mienie i bezpieczeństwo',
    strengthsKey: 'selfCareStrengths',
    difficultiesKey: 'selfCareDifficulties',
    strengthsPlaceholder: 'Samodzielność w czynnościach samoobsługowych, dbałość o przybory i porządek na stanowisku pracy...',
    difficultiesPlaceholder: 'Potrzeba przypominania o zasadach bezpieczeństwa, organizacji miejsca pracy, wsparcia dorosłego...',
  },
];

export const OpiniaFunkcjonowaniaUczniaForm: React.FC<Props> = ({
  doc,
  profile,
  availableYears = [],
  onChange,
  onOpenConclusionsPicker,
  onToggleLock,
  onRequestReset,
}) => {
  const update = (patch: Partial<OpiniaFunkcjonowaniaUczniaDoc>) => {
    if (doc.isLocked) return;
    const next: OpiniaFunkcjonowaniaUczniaDoc = {
      ...doc,
      ...patch,
      updatedAt: new Date().toISOString(),
    };
    if ('studentName' in patch || 'className' in patch) {
      next.title = buildOpiniaTitle({
        studentName: next.studentName,
        className: next.className,
      });
    }
    onChange(next);
  };

  return (
    <div className="space-y-8">
      <FormTopBar
        docTitle={doc.title || 'Opinia o funkcjonowaniu ucznia w szkole'}
        metaText={`Opinia o uczniu · Klasa ${doc.className.trim() || '—'} · Rok szkolny ${doc.schoolYear || '—'}`}
        updatedAt={doc.updatedAt}
        isLocked={Boolean(doc.isLocked)}
        onToggleLock={onToggleLock}
        onResetDoc={onRequestReset}
      />

      <DataMinimizationHint />

      <fieldset
        disabled={Boolean(doc.isLocked)}
        className="space-y-8 min-w-0 border-0 p-0 m-0 [&:disabled_button]:cursor-not-allowed [&:disabled_button]:opacity-60 [&:disabled_label]:cursor-not-allowed [&:disabled_select]:cursor-not-allowed [&:disabled_select]:bg-slate-50"
      >
        {/* 01. Nagłówek i dane organizacyjne */}
        <section>
          <SectionHeader
            index="01"
            title="Nagłówek dokumentu i dane podstawowe"
            subtitle="Informacje organizacyjne, miejscowość i data wydania oraz adnotacja o odbiorze kopii"
          />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Field label="Nazwa szkoły / placówki (do archiwum i nadzoru)">
              <ProfileComboInput
                value={doc.schoolName}
                onChange={(val) => update({ schoolName: val })}
                options={getProfileSchoolOptions(profile)}
                placeholder="Nazwa szkoły lub placówki"
                className={inputClass}
                dropdownHeader="Szkoła z Profilu"
              />
            </Field>
            <Field label="Rok szkolny">
              <ProfileComboInput
                value={doc.schoolYear}
                onChange={(val) => update({ schoolYear: val })}
                options={getProfileYearOptions(profile, availableYears)}
                placeholder="2025/2026"
                className={`${inputClass} font-mono-tabular`}
                dropdownHeader="Lata szkolne z Profilu i archiwum"
              />
            </Field>
            <Field label="Miejscowość i data sporządzenia / wydania">
              <ProfileComboInput
                value={doc.issuePlaceAndDate}
                onChange={(val) => update({ issuePlaceAndDate: val })}
                options={getProfileDateOptions(profile)}
                placeholder="np. Warszawa, 12.01.2026 r."
                className={inputClass}
                dropdownHeader="Data z Profilu lub bieżąca"
              />
            </Field>
            <Field label="Osoba sporządzająca (wychowawca / nauczyciel / specjalista)">
              <ProfileComboInput
                value={doc.teacherName}
                onChange={(val) => update({ teacherName: val })}
                options={getProfileTeacherOptions(profile)}
                placeholder="Imię i nazwisko"
                className={inputClass}
                dropdownHeader="Imię i nazwisko z Profilu"
              />
            </Field>
            <div className="md:col-span-2">
              <Field
                label="Potwierdzenie odbioru kopii (opcjonalnie)"
                hint="Pozostaw puste, aby na wydruku A4 pojawiła się wykropkowana linia do podpisu rodzica/opiekuna prawnego lub pełnoletniego ucznia."
              >
                <input
                  type="text"
                  value={doc.recipientAcknowledgement}
                  onChange={(e) => update({ recipientAcknowledgement: e.target.value })}
                  placeholder="Zostaw puste do podpisu odręcznego lub wpisz adnotację (np. wydano 12.01.2026 r.)"
                  className={inputClass}
                />
              </Field>
            </div>
          </div>
        </section>

        {/* 02. Dane ucznia i cel sporządzenia opinii */}
        <section>
          <SectionHeader
            index="02"
            title="1. Dane ucznia i cel sporządzenia opinii"
            subtitle="Dane identyfikacyjne ucznia oraz wskazanie instytucji lub celu wydania dokumentu"
          />
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Field label="Imię i nazwisko ucznia">
                <input
                  type="text"
                  value={doc.studentName}
                  onChange={(e) => update({ studentName: e.target.value })}
                  placeholder="np. Jan Kowalski"
                  className={inputClass}
                />
              </Field>
              <Field label="Klasa / oddział">
                <ProfileComboInput
                  value={doc.className}
                  onChange={(val) => update({ className: val })}
                  options={getProfileClassOptions(profile)}
                  placeholder="np. 5a"
                  className={inputClass}
                  dropdownHeader="Klasy z Profilu"
                />
              </Field>
            </div>

            <div className="space-y-2">
              <TemplateTextareaField
                label="Cel sporządzenia opinii (np. na potrzeby postępowania przed zespołem orzekającym w ...)"
                category="ogolne"
                rows={2}
                value={doc.opinionPurpose}
                onChange={(val) => update({ opinionPurpose: val })}
                placeholder="np. na potrzeby postępowania przed zespołem orzekającym w Poradni Psychologiczno-Pedagogicznej..."
              />
              <div className="flex flex-wrap gap-1.5">
                {PURPOSE_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => update({ opinionPurpose: preset })}
                    className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] text-slate-700 hover:bg-blue-50 hover:border-blue-200 hover:text-blue-900 transition-colors cursor-pointer text-left"
                  >
                    + {preset}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* 03. Podstawa opracowania opinii */}
        <section>
          <SectionHeader
            index="03"
            title="2. Podstawa opracowania opinii"
            subtitle="Źródła informacji o uczniu oraz dołączana dokumentacja przy kształceniu specjalnym lub zajęciach rewalidacyjno-wychowawczych"
          />
          <div className="space-y-4">
            <div className="space-y-1.5">
              <TemplateTextareaField
                label="Podstawa opracowania opinii"
                category="ogolne"
                rows={4}
                value={doc.opinionBasis}
                onChange={(val) => update({ opinionBasis: val })}
                placeholder={DEFAULT_OPINIA_BASIS}
              />
              {doc.opinionBasis.trim() !== DEFAULT_OPINIA_BASIS && (
                <button
                  type="button"
                  onClick={() => update({ opinionBasis: DEFAULT_OPINIA_BASIS })}
                  className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50 hover:text-blue-900 transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Przywróć standardową treść podstawy opracowania</span>
                </button>
              )}
            </div>

            <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3.5 space-y-2.5">
              <p className="text-xs font-semibold text-slate-800">
                Dokumenty dołączane do opinii (zaznacz, jeśli dotyczy ucznia):
              </p>
              <label className="flex items-start gap-2.5 text-xs text-slate-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={doc.attachWopfu}
                  onChange={(e) => update({ attachWopfu: e.target.checked })}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-blue-900 focus:ring-blue-900"
                />
                <span>
                  Uczeń jest objęty kształceniem specjalnym – dołącza się aktualną WOPFU
                  (Wielospecjalistyczną Ocenę Poziomu Funkcjonowania Ucznia).
                </span>
              </label>
              <label className="flex items-start gap-2.5 text-xs text-slate-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={doc.attachRewalidacja}
                  onChange={(e) => update({ attachRewalidacja: e.target.checked })}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-blue-900 focus:ring-blue-900"
                />
                <span>
                  Uczeń jest objęty zajęciami rewalidacyjno-wychowawczymi – dołącza się aktualną
                  okresową ocenę funkcjonowania.
                </span>
              </label>
            </div>
          </div>
        </section>

        {/* 04. Funkcjonowanie ucznia w obszarach aktywności i uczestnictwa */}
        <section>
          <SectionHeader
            index="04"
            title="3. Funkcjonowanie ucznia w obszarach aktywności i uczestnictwa"
            subtitle="Z uwzględnieniem mocnych stron, uzdolnień oraz trudności i warunków sprzyjających lepszemu funkcjonowaniu"
          />

          <div className="space-y-5">
            {ACTIVITY_AREAS.map((area) => (
              <div
                key={area.code}
                className="rounded-lg border border-slate-200 bg-slate-50/40 p-4 space-y-3"
              >
                <div>
                  <h4 className="text-xs font-semibold text-slate-900">
                    {area.code} {area.title}
                  </h4>
                  {area.subtitle && (
                    <p className="text-[11px] text-slate-500">({area.subtitle})</p>
                  )}
                </div>
                <TemplateTextareaField
                  label="Mocne strony / uzdolnienia"
                  category="oceny_wyniki"
                  rows={2}
                  value={String(doc[area.strengthsKey] ?? '')}
                  onChange={(val) =>
                    update({ [area.strengthsKey]: val } as Partial<OpiniaFunkcjonowaniaUczniaDoc>)
                  }
                  placeholder={area.strengthsPlaceholder}
                />
                <TemplateTextareaField
                  label="Trudności i warunki sprzyjające lepszemu funkcjonowaniu"
                  category="oceny_wyniki"
                  rows={2}
                  value={String(doc[area.difficultiesKey] ?? '')}
                  onChange={(val) =>
                    update({
                      [area.difficultiesKey]: val,
                    } as Partial<OpiniaFunkcjonowaniaUczniaDoc>)
                  }
                  placeholder={area.difficultiesPlaceholder}
                />
              </div>
            ))}

            {/* 3f) Życie domowe */}
            <div className="rounded-lg border border-slate-200 bg-slate-50/40 p-4 space-y-3">
              <div>
                <h4 className="text-xs font-semibold text-slate-900">f) Życie domowe</h4>
                <p className="text-[11px] text-slate-500">
                  Wyłącznie fakty potwierdzone w kontakcie z rodzicami/opiekunami ze wskazaniem
                  źródła; w przypadku braku wiarygodnych informacji należy pozostawić wpis:
                  „Brak danych potwierdzonych w szkole”.
                </p>
              </div>
              <TemplateTextareaField
                label="Informacje potwierdzone w kontakcie z rodzicami / opiekunami"
                category="ogolne"
                rows={2}
                value={doc.homeLifeNotes}
                onChange={(val) => update({ homeLifeNotes: val })}
                placeholder={DEFAULT_OPINIA_HOME_LIFE}
              />
              {doc.homeLifeNotes.trim() !== DEFAULT_OPINIA_HOME_LIFE && (
                <button
                  type="button"
                  onClick={() => update({ homeLifeNotes: DEFAULT_OPINIA_HOME_LIFE })}
                  className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50 hover:text-blue-900 transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Wstaw: „{DEFAULT_OPINIA_HOME_LIFE}”</span>
                </button>
              )}
            </div>

            {/* 3g) Relacje i funkcjonowanie w społeczności szkolnej i lokalnej */}
            <div className="rounded-lg border border-slate-200 bg-slate-50/40 p-4 space-y-3">
              <div>
                <h4 className="text-xs font-semibold text-slate-900">
                  g) Relacje i funkcjonowanie w społeczności szkolnej i lokalnej
                </h4>
                <p className="text-[11px] text-slate-500">
                  (współpraca z rówieśnikami i dorosłymi, przestrzeganie norm i zasad)
                </p>
              </div>
              <TemplateTextareaField
                label="Mocne strony / uzdolnienia"
                category="program_profilaktyczny"
                rows={2}
                value={doc.socialStrengths}
                onChange={(val) => update({ socialStrengths: val })}
                placeholder="Relacje z rówieśnikami, empatia, udział w życiu klasy i szkoły, przestrzeganie ustalonych zasad..."
              />
              <TemplateTextareaField
                label="Trudności i warunki sprzyjające lepszemu funkcjonowaniu"
                category="program_profilaktyczny"
                rows={2}
                value={doc.socialDifficulties}
                onChange={(val) => update({ socialDifficulties: val })}
                placeholder="Trudności w sytuacjach konfliktowych, regulacja emocji, integracja z grupą i potrzebne wsparcie..."
              />
            </div>
          </div>
        </section>

        {/* 05. Udzielone wsparcie oraz wnioski do dalszej pracy */}
        <section>
          <SectionHeader
            index="05"
            title="4–5. Działania podjęte w szkole i wnioski do dalszej pracy"
            subtitle="Zrealizowane formy pomocy psychologiczno-pedagogicznej, ich efekty oraz zalecenia na kolejny etap"
          />
          <div className="space-y-4">
            <TemplateTextareaField
              label="4. Formy i zakres pomocy (np. pomoc psychologiczno-pedagogiczna, WWR, dostosowania wymagań)"
              category="realizacja_zadan_efekty"
              rows={3}
              value={doc.supportFormsAndScope}
              onChange={(val) => update({ supportFormsAndScope: val })}
              placeholder="Wymień zajęcia (np. korekcyjno-kompensacyjne, logopedyczne, rewalidacyjne, TUS), dostosowania wymagań i inne formy wsparcia..."
            />

            <Field label="4. Okres udzielania wsparcia">
              <input
                type="text"
                value={doc.supportPeriod}
                onChange={(e) => update({ supportPeriod: e.target.value })}
                placeholder="np. od września 2025 r. do nadal / w roku szkolnym 2025/2026"
                className={inputClass}
              />
            </Field>

            <TemplateTextareaField
              label="4. Efekty podjętych działań (co przyniosło poprawę, a jakie trudności nadal się utrzymują)"
              category="realizacja_zadan_efekty"
              rows={3}
              value={doc.supportEffects}
              onChange={(val) => update({ supportEffects: val })}
              placeholder="Opisz postępy ucznia uzyskane dzięki podjętym działaniom oraz trudności wymagające kontynuacji wsparcia..."
            />

            <ConclusionsField
              label="5. Wnioski dotyczące dalszej pracy z uczniem w szkole"
              value={doc.futureConclusions}
              onChange={(val) => update({ futureConclusions: val })}
              onOpenPicker={onOpenConclusionsPicker}
              placeholder="Wpisz rekomendacje i kierunki dalszej pracy z uczniem lub skorzystaj z przycisku 'Wstaw z bazy wniosków' powyżej..."
              rows={4}
            />
          </div>
        </section>
      </fieldset>
    </div>
  );
};
