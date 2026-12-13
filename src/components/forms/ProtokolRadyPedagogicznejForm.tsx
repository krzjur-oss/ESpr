import React from 'react';
import { Plus, Trash2 } from 'lucide-react';
import {
  ProtokolAgendaPoint,
  ProtokolAttachmentRow,
  ProtokolQuorumStatus,
  ProtokolRadyPedagogicznejDoc,
  TeacherProfile,
} from '../../types/reports';
import { buildProtokolTitle, createId } from '../../utils/documentFactory';
import {
  Field,
  FormTopBar,
  SectionHeader,
  TemplateTextareaField,
  inputClass,
} from './FormPrimitives';
import {
  ProfileComboInput,
  ProfileComboOption,
  getProfileDateOptions,
  getProfileSchoolOptions,
  getProfileTeacherOptions,
  getProfileYearOptions,
} from './ProfileComboInput';

interface Props {
  doc: ProtokolRadyPedagogicznejDoc;
  profile: TeacherProfile;
  availableYears?: string[];
  onChange: (updated: ProtokolRadyPedagogicznejDoc) => void;
  onToggleLock?: () => void;
  onRequestReset: () => void;
}

const MEETING_TYPE_OPTIONS: ProfileComboOption[] = [
  { value: 'plenarnego', label: 'plenarnego' },
  { value: 'klasyfikacyjnego', label: 'klasyfikacyjnego' },
  { value: 'szkoleniowego', label: 'szkoleniowego' },
  { value: 'podsumowującego', label: 'podsumowującego' },
  { value: 'nadzwyczajnego', label: 'nadzwyczajnego' },
];

export const ProtokolRadyPedagogicznejForm: React.FC<Props> = ({
  doc,
  profile,
  availableYears = [],
  onChange,
  onToggleLock,
  onRequestReset,
}) => {
  const update = (patch: Partial<ProtokolRadyPedagogicznejDoc>) => {
    if (doc.isLocked) return;
    const next: ProtokolRadyPedagogicznejDoc = {
      ...doc,
      ...patch,
      updatedAt: new Date().toISOString(),
    };
    if (
      'protocolNumber' in patch ||
      'schoolYear' in patch ||
      'meetingType' in patch
    ) {
      next.title = buildProtokolTitle(next);
    }
    onChange(next);
  };

  const updateAgendaPoint = (index: number, patch: Partial<ProtokolAgendaPoint>) => {
    if (doc.isLocked) return;
    const nextPoints = doc.agendaPoints.map((pt, i) =>
      i === index ? { ...pt, ...patch } : pt
    );
    update({ agendaPoints: nextPoints });
  };

  const addAgendaPoint = () => {
    if (doc.isLocked) return;
    const nextPoint: ProtokolAgendaPoint = {
      id: createId(),
      title: '',
      summary: '',
      hasResolution: false,
      resolutionNumber: '',
      resolutionTopic: '',
      voteFor: '',
      voteAgainst: '',
      voteAbstained: '',
      resolutionAttachmentNo: '',
    };
    update({ agendaPoints: [...doc.agendaPoints, nextPoint] });
  };

  const removeAgendaPoint = (index: number) => {
    if (doc.isLocked) return;
    update({
      agendaPoints: doc.agendaPoints.filter((_, i) => i !== index),
    });
  };

  const updateAttachment = (index: number, description: string) => {
    if (doc.isLocked) return;
    const nextAttachments: ProtokolAttachmentRow[] = doc.attachments.map((att, i) =>
      i === index ? { ...att, description } : att
    );
    update({ attachments: nextAttachments });
  };

  const addAttachment = () => {
    if (doc.isLocked) return;
    update({
      attachments: [...doc.attachments, { id: createId(), description: '' }],
    });
  };

  const removeAttachment = (index: number) => {
    if (doc.isLocked || doc.attachments.length <= 1) return;
    update({
      attachments: doc.attachments.filter((_, i) => i !== index),
    });
  };

  const membersNum = Number.parseInt(doc.membersCount.trim(), 10);
  const presentNum = Number.parseInt(doc.presentCount.trim(), 10);
  const canComputeAbsent =
    Number.isFinite(membersNum) &&
    Number.isFinite(presentNum) &&
    membersNum >= 0 &&
    presentNum >= 0 &&
    membersNum >= presentNum;

  const freeMotionsNumber = doc.agendaPoints.length + 2;
  const closingNumber = doc.agendaPoints.length + 3;

  return (
    <div className="space-y-8">
      <FormTopBar
        docTitle={doc.title || 'Protokół z posiedzenia Rady Pedagogicznej'}
        metaText={`Protokół nr ${doc.protocolNumber.trim() || '—'} / ${doc.schoolYear || '—'}`}
        updatedAt={doc.updatedAt}
        isLocked={Boolean(doc.isLocked)}
        onToggleLock={onToggleLock}
        onResetDoc={onRequestReset}
      />

      <fieldset
        disabled={Boolean(doc.isLocked)}
        className="space-y-8 min-w-0 border-0 p-0 m-0 [&:disabled_button]:cursor-not-allowed [&:disabled_button]:opacity-60 [&:disabled_label]:cursor-not-allowed [&:disabled_select]:cursor-not-allowed [&:disabled_select]:bg-slate-50"
      >
        {/* 01. Nagłówek i dane organizacyjne */}
        <section>
          <SectionHeader
            index="01"
            title="Nagłówek protokołu oraz punkty 1–3"
            subtitle="Numeracja protokołu, placówka, data, miejsce i osoby funkcyjne posiedzenia"
          />

          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <Field label="Nr protokołu">
                <input
                  type="text"
                  value={doc.protocolNumber}
                  onChange={(e) => update({ protocolNumber: e.target.value })}
                  placeholder="np. 1"
                  className={`${inputClass} font-mono-tabular`}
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
              <Field label="Rodzaj posiedzenia (z ... posiedzenia)">
                <ProfileComboInput
                  value={doc.meetingType}
                  onChange={(val) => update({ meetingType: val })}
                  options={MEETING_TYPE_OPTIONS}
                  placeholder="np. plenarnego / klasyfikacyjnego"
                  dropdownHeader="Typowe rodzaje posiedzeń"
                />
              </Field>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Field label="Nazwa szkoły / placówki">
                <ProfileComboInput
                  value={doc.schoolName}
                  onChange={(val) => update({ schoolName: val })}
                  options={getProfileSchoolOptions(profile)}
                  placeholder="np. Szkoła Podstawowa nr 1 im. ..."
                  dropdownHeader="Szkoła zapisana w Profilu"
                />
              </Field>
              <Field label="Adres szkoły / placówki">
                <input
                  type="text"
                  value={doc.schoolAddress}
                  onChange={(e) => update({ schoolAddress: e.target.value })}
                  placeholder="np. ul. Szkolna 10, 00-001 Warszawa"
                  className={inputClass}
                />
              </Field>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <Field label="1. Data zebrania">
                <ProfileComboInput
                  value={doc.meetingDate}
                  onChange={(val) => update({ meetingDate: val })}
                  options={getProfileDateOptions(profile)}
                  placeholder="dd.mm.rrrr"
                  className={`${inputClass} font-mono-tabular`}
                  dropdownHeader="Data z Profilu lub bieżąca"
                />
              </Field>
              <Field label="Godzina rozpoczęcia">
                <input
                  type="text"
                  value={doc.startTime}
                  onChange={(e) => update({ startTime: e.target.value })}
                  placeholder="gg:mm (np. 14:30)"
                  className={`${inputClass} font-mono-tabular`}
                />
              </Field>
              <Field label="Godzina zakończenia">
                <input
                  type="text"
                  value={doc.endTime}
                  onChange={(e) => update({ endTime: e.target.value })}
                  placeholder="gg:mm (np. 16:15)"
                  className={`${inputClass} font-mono-tabular`}
                />
              </Field>
              <Field label="Miejsce / tryb zebrania">
                <input
                  type="text"
                  value={doc.meetingPlace}
                  onChange={(e) => update({ meetingPlace: e.target.value })}
                  placeholder="np. sala nr 12 / zdalnie"
                  className={inputClass}
                />
              </Field>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Field label="2. Przewodniczący zebrania">
                <ProfileComboInput
                  value={doc.chairpersonName}
                  onChange={(val) => update({ chairpersonName: val })}
                  options={getProfileTeacherOptions(profile)}
                  placeholder="Imię i nazwisko – Dyrektor / osoba upoważniona"
                  dropdownHeader="Nauczyciel z Profilu"
                />
              </Field>
              <Field label="3. Protokolant">
                <ProfileComboInput
                  value={doc.recorderName}
                  onChange={(val) => update({ recorderName: val })}
                  options={getProfileTeacherOptions(profile)}
                  placeholder="Imię i nazwisko protokolanta"
                  dropdownHeader="Nauczyciel z Profilu"
                />
              </Field>
            </div>
          </div>
        </section>

        {/* 02. Obecność i kworum */}
        <section>
          <SectionHeader
            index="02"
            title="4. Obecność i kworum"
            subtitle="Liczebność Rady Pedagogicznej i stwierdzenie prawomocności zebrania"
          />

          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <Field label="Liczba członków Rady Pedagogicznej [X]">
                <input
                  type="text"
                  value={doc.membersCount}
                  onChange={(e) => update({ membersCount: e.target.value })}
                  placeholder="np. 42"
                  className={`${inputClass} font-mono-tabular`}
                />
              </Field>
              <Field label="Liczba obecnych [Y] (Załącznik nr 1)">
                <input
                  type="text"
                  value={doc.presentCount}
                  onChange={(e) => update({ presentCount: e.target.value })}
                  placeholder="np. 39"
                  className={`${inputClass} font-mono-tabular`}
                />
              </Field>
              <Field
                label="Liczba nieobecnych [Z]"
                hint={
                  canComputeAbsent
                    ? `Sugerowana różnica (X − Y): ${membersNum - presentNum}`
                    : undefined
                }
              >
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={doc.absentCount}
                    onChange={(e) => update({ absentCount: e.target.value })}
                    placeholder="np. 3"
                    className={`${inputClass} font-mono-tabular`}
                  />
                  {canComputeAbsent && (
                    <button
                      type="button"
                      onClick={() =>
                        update({ absentCount: String(membersNum - presentNum) })
                      }
                      className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
                      title="Wstaw różnicę X minus Y"
                    >
                      Oblicz
                    </button>
                  )}
                </div>
              </Field>
            </div>

            <Field label="Stwierdzenie prawomocności zebrania">
              <div className="grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1 max-w-md">
                {(
                  [
                    { id: 'osiagnieto', label: 'Kworum osiągnięto' },
                    { id: 'nie_osiagnieto', label: 'Kworum nie osiągnięto' },
                  ] as { id: ProtokolQuorumStatus; label: string }[]
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => update({ quorumStatus: item.id })}
                    className={`rounded-md py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                      doc.quorumStatus === item.id
                        ? 'bg-white text-blue-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </Field>
          </div>
        </section>

        {/* 03. Punkt 1: Otwarcie i przyjęcie porządku obrad */}
        <section>
          <SectionHeader
            index="03"
            title="5–6. Punkt 1: Otwarcie i przyjęcie porządku obrad (Ad 1.)"
            subtitle="Treść punktu otwierającego, ewentualne uzupełnienia porządku i wynik głosowania"
          />

          <div className="space-y-4 rounded-xl border border-slate-200 bg-slate-50/50 p-4">
            <Field label="Punkt 1 w porządku obrad">
              <input
                type="text"
                value={doc.openingPointTitle}
                onChange={(e) => update({ openingPointTitle: e.target.value })}
                placeholder="Otwarcie zebrania i przyjęcie porządku obrad."
                className={inputClass}
              />
            </Field>

            <Field label="Ad 1. Ewentualne zmiany / uzupełnienia porządku obrad">
              <textarea
                rows={2}
                value={doc.openingAgendaChanges}
                onChange={(e) => update({ openingAgendaChanges: e.target.value })}
                placeholder="np. Nie zgłoszono uwag ani zmian do porządku obrad."
                className={inputClass}
              />
            </Field>

            <div className="grid grid-cols-3 gap-3 max-w-md">
              <Field label="Głosy „za”">
                <input
                  type="text"
                  value={doc.agendaVoteFor}
                  onChange={(e) => update({ agendaVoteFor: e.target.value })}
                  placeholder="np. 39"
                  className={`${inputClass} font-mono-tabular`}
                />
              </Field>
              <Field label="„przeciw”">
                <input
                  type="text"
                  value={doc.agendaVoteAgainst}
                  onChange={(e) => update({ agendaVoteAgainst: e.target.value })}
                  placeholder="0"
                  className={`${inputClass} font-mono-tabular`}
                />
              </Field>
              <Field label="„wstrzymało się”">
                <input
                  type="text"
                  value={doc.agendaVoteAbstained}
                  onChange={(e) => update({ agendaVoteAbstained: e.target.value })}
                  placeholder="0"
                  className={`${inputClass} font-mono-tabular`}
                />
              </Field>
            </div>
          </div>
        </section>

        {/* 04. Punkty merytoryczne porządku i przebiegu obrad */}
        <section>
          <SectionHeader
            index="04"
            title={`Punkty merytoryczne porządku obrad (Pkt 2–${doc.agendaPoints.length + 1} / Ad 2–${doc.agendaPoints.length + 1})`}
            subtitle="Każdy punkt pojawia się automatycznie w sekcji „Porządek obrad” oraz jako „Ad …” w „Przebiegu obrad”"
          />

          <div className="space-y-4">
            {doc.agendaPoints.map((pt, idx) => {
              const pointNumber = idx + 2;
              return (
                <div
                  key={pt.id}
                  className="rounded-xl border border-slate-200 bg-white p-4 space-y-3.5"
                >
                  <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-2.5">
                    <span className="text-xs font-semibold text-blue-950 font-mono-tabular">
                      Punkt {pointNumber}. / Ad {pointNumber}.
                    </span>
                    <button
                      type="button"
                      onClick={() => removeAgendaPoint(idx)}
                      className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-slate-500 hover:bg-red-50 hover:text-red-700 transition-colors cursor-pointer"
                      title={`Usuń punkt ${pointNumber}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Usuń punkt</span>
                    </button>
                  </div>

                  <Field label={`Tytuł punktu ${pointNumber} w porządku obrad`}>
                    <input
                      type="text"
                      value={pt.title}
                      onChange={(e) =>
                        updateAgendaPoint(idx, { title: e.target.value })
                      }
                      placeholder={`np. Punkt ${pointNumber} — omówienie wyników klasyfikacji / sprawozdania`}
                      className={inputClass}
                    />
                  </Field>

                  <TemplateTextareaField
                    label={`Ad ${pointNumber}. Streszczenie wystąpienia, dyskusja i wnioski`}
                    category="ogolne"
                    rows={4}
                    value={pt.summary}
                    onChange={(val) => updateAgendaPoint(idx, { summary: val })}
                    placeholder="Krótkie streszczenie wystąpienia, kluczowe informacje, przebieg dyskusji i sformułowane wnioski..."
                  />

                  <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 space-y-3">
                    <label className="flex items-center gap-2 text-xs font-semibold text-slate-800 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={pt.hasResolution}
                        onChange={(e) =>
                          updateAgendaPoint(idx, { hasResolution: e.target.checked })
                        }
                        className="h-4 w-4 rounded border-slate-300 text-blue-900 focus:ring-blue-900"
                      />
                      <span>Podjęto uchwałę w ramach tego punktu</span>
                    </label>

                    {pt.hasResolution && (
                      <div className="space-y-3 pt-1 border-t border-slate-200/80">
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                          <Field label="Uchwała nr [nr/rok]">
                            <input
                              type="text"
                              value={pt.resolutionNumber}
                              onChange={(e) =>
                                updateAgendaPoint(idx, {
                                  resolutionNumber: e.target.value,
                                })
                              }
                              placeholder="np. 5/2025/2026"
                              className={`${inputClass} font-mono-tabular`}
                            />
                          </Field>
                          <div className="md:col-span-2">
                            <Field label="W sprawie [temat uchwały]">
                              <input
                                type="text"
                                value={pt.resolutionTopic}
                                onChange={(e) =>
                                  updateAgendaPoint(idx, {
                                    resolutionTopic: e.target.value,
                                  })
                                }
                                placeholder="np. zatwierdzenia wyników klasyfikacji śródrocznej"
                                className={inputClass}
                              />
                            </Field>
                          </div>
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                          <Field label="Głosy „za”">
                            <input
                              type="text"
                              value={pt.voteFor}
                              onChange={(e) =>
                                updateAgendaPoint(idx, { voteFor: e.target.value })
                              }
                              placeholder="np. 39"
                              className={`${inputClass} font-mono-tabular`}
                            />
                          </Field>
                          <Field label="„przeciw”">
                            <input
                              type="text"
                              value={pt.voteAgainst}
                              onChange={(e) =>
                                updateAgendaPoint(idx, {
                                  voteAgainst: e.target.value,
                                })
                              }
                              placeholder="0"
                              className={`${inputClass} font-mono-tabular`}
                            />
                          </Field>
                          <Field label="„wstrzymało się”">
                            <input
                              type="text"
                              value={pt.voteAbstained}
                              onChange={(e) =>
                                updateAgendaPoint(idx, {
                                  voteAbstained: e.target.value,
                                })
                              }
                              placeholder="0"
                              className={`${inputClass} font-mono-tabular`}
                            />
                          </Field>
                          <Field label="Załącznik nr">
                            <input
                              type="text"
                              value={pt.resolutionAttachmentNo}
                              onChange={(e) =>
                                updateAgendaPoint(idx, {
                                  resolutionAttachmentNo: e.target.value,
                                })
                              }
                              placeholder="np. 2"
                              className={`${inputClass} font-mono-tabular`}
                            />
                          </Field>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}

            <button
              type="button"
              onClick={addAgendaPoint}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-blue-900 hover:bg-blue-50 transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Dodaj kolejny punkt obrad</span>
            </button>
          </div>
        </section>

        {/* 05. Wolne wnioski i zakończenie zebrania */}
        <section>
          <SectionHeader
            index="05"
            title={`Punkty końcowe (Pkt ${freeMotionsNumber} i ${closingNumber} / Ad ${freeMotionsNumber} i Ad ${closingNumber})`}
            subtitle="Wolne wnioski, podsumowanie obrad oraz godzina zamknięcia posiedzenia"
          />

          <div className="space-y-4">
            <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-4 space-y-3.5">
              <Field label={`Punkt ${freeMotionsNumber} w porządku obrad`}>
                <input
                  type="text"
                  value={doc.freeMotionsTitle}
                  onChange={(e) => update({ freeMotionsTitle: e.target.value })}
                  placeholder="Wolne wnioski i podsumowanie obrad."
                  className={inputClass}
                />
              </Field>
              <TemplateTextareaField
                label={`Ad ${freeMotionsNumber}. Zgłoszone wnioski, uwagi i odpowiedzi`}
                category="wnioski_ewaluacja"
                rows={4}
                value={doc.freeMotionsNotes}
                onChange={(val) => update({ freeMotionsNotes: val })}
                placeholder="Zgłoszone wnioski, uwagi nauczycieli, odpowiedzi Dyrektora i podsumowanie obrad..."
              />
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-4 grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="md:col-span-2">
                <Field label={`Punkt ${closingNumber} w porządku obrad`}>
                  <input
                    type="text"
                    value={doc.closingTitle}
                    onChange={(e) => update({ closingTitle: e.target.value })}
                    placeholder="Zakończenie zebrania."
                    className={inputClass}
                  />
                </Field>
              </div>
              <Field
                label={`Ad ${closingNumber}. Zamknięcie o godz.`}
                hint={doc.endTime.trim() ? `Domyślnie godz. końca: ${doc.endTime.trim()}` : undefined}
              >
                <input
                  type="text"
                  value={doc.closingTime}
                  onChange={(e) => update({ closingTime: e.target.value })}
                  placeholder={doc.endTime.trim() || 'gg:mm'}
                  className={`${inputClass} font-mono-tabular`}
                />
              </Field>
            </div>
          </div>
        </section>

        {/* 06. Załączniki */}
        <section>
          <SectionHeader
            index="06"
            title="7. Załączniki i podpisy"
            subtitle="Lista załączników dołączonych do protokołu (m.in. lista obecności i podjęte uchwały)"
          />

          <div className="space-y-3">
            {doc.attachments.map((att, idx) => (
              <div key={att.id} className="flex items-center gap-2">
                <span className="w-28 shrink-0 text-xs font-semibold text-slate-700 font-mono-tabular">
                  Załącznik nr {idx + 1} –
                </span>
                <input
                  type="text"
                  value={att.description}
                  onChange={(e) => updateAttachment(idx, e.target.value)}
                  placeholder={
                    idx === 0
                      ? 'Lista obecności członków Rady Pedagogicznej.'
                      : 'np. Uchwała nr … / Sprawozdanie …'
                  }
                  aria-label={`Załącznik nr ${idx + 1}`}
                  className={inputClass}
                />
                {doc.attachments.length > 1 && (
                  <button
                    type="button"
                    onClick={() => removeAttachment(idx)}
                    className="rounded-lg p-2 text-slate-400 hover:bg-red-50 hover:text-red-700 transition-colors cursor-pointer shrink-0"
                    aria-label={`Usuń załącznik nr ${idx + 1}`}
                    title={`Usuń załącznik nr ${idx + 1}`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            ))}

            <button
              type="button"
              onClick={addAttachment}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-blue-900 hover:bg-blue-50 transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Dodaj załącznik</span>
            </button>

            <p className="pt-2 text-xs text-slate-500">
              Na wydruku A4 poniżej listy załączników umieszczone zostaną pola podpisów dla{' '}
              <strong className="text-slate-700">Przewodniczącego Rady Pedagogicznej</strong> oraz{' '}
              <strong className="text-slate-700">Protokolanta</strong>.
            </p>
          </div>
        </section>
      </fieldset>
    </div>
  );
};
