"use client";

import { ChoiceCards, ChoiceChips, MultiBadge } from "@/components/request/Choice";
import {
  EXCLUSIVE_OPTIONS,
  MARKETING_TYPES,
  isFieldVisible,
  isTextVisible,
  formatDate,
  type MarketingAnswer,
  type MarketingAnswers,
  type MarketingField,
} from "@/lib/marketingSpec";

// 마케팅 대행 의뢰서의 유형 선택과 유형별 질문.
//
// 전에는 드롭다운 하나로 유형을 고르고 성분명·행사명 몇 칸을 공통으로 물었다.
// 웨비나와 환자 지원 프로그램은 묻는 것이 전혀 달라서, 파트너사가 견적을
// 쓰려면 결국 전화로 다시 물어야 했다. 이제 고른 유형마다 그 유형의 질문
// 묶음이 나온다. 질문 목록은 lib/marketingSpec.ts에 있다.
//
// 카드와 버튼은 다른 분야와 같은 부품(Choice.tsx)을 쓴다.

type Props = {
  types: string[];
  answers: MarketingAnswers;
  onTypesChange: (types: string[]) => void;
  onAnswersChange: (answers: MarketingAnswers) => void;
};

const inputClass =
  "w-full rounded-lg border border-border px-4 py-2.5 text-sm outline-none focus:border-primary focus:ring-1 focus:ring-primary";

export default function MarketingFields({ types, answers, onTypesChange, onAnswersChange }: Props) {
  const toggleType = (key: string) => {
    // 화면 순서를 유형 목록 순서로 고정한다. 누른 순서대로 쌓이면 같은
    // 의뢰를 다시 열 때마다 묶음 순서가 바뀐다.
    const next = types.includes(key) ? types.filter((t) => t !== key) : [...types, key];
    onTypesChange(MARKETING_TYPES.map((t) => t.key).filter((k) => next.includes(k)));
  };

  const setAnswer = (typeKey: string, fieldKey: string, value: MarketingAnswer) => {
    onAnswersChange({ ...answers, [typeKey]: { ...(answers[typeKey] ?? {}), [fieldKey]: value } });
  };

  const pick = (typeKey: string, field: MarketingField, option: string) => {
    const a = answers[typeKey] ?? {};
    if (field.kind === "single") {
      setAnswer(typeKey, field.key, option);
      return;
    }
    const cur = Array.isArray(a[field.key]) ? (a[field.key] as string[]) : [];
    let next: string[];
    if (cur.includes(option)) next = cur.filter((o) => o !== option);
    else if (EXCLUSIVE_OPTIONS.has(option)) next = [option];
    else next = [...cur.filter((o) => !EXCLUSIVE_OPTIONS.has(o)), option];
    // 선택지 순서대로 담는다. 의뢰서에 누른 순서가 아니라 목록 순서로 나가야 읽기 쉽다.
    setAnswer(typeKey, field.key, (field.options ?? []).filter((o) => next.includes(o)));
  };

  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-baseline justify-between gap-3">
          <label className="block text-sm font-medium text-foreground">마케팅 유형 *<MultiBadge /></label>
        </div>
        <ChoiceCards
          multi
          options={MARKETING_TYPES.map((t) => ({ value: t.key, label: t.label, desc: t.desc, icon: t.icon }))}
          isSelected={(k) => types.includes(k)}
          onPick={toggleType}
        />
      </div>

      {MARKETING_TYPES.filter((t) => types.includes(t.key)).map((t) => {
        const a = answers[t.key] ?? {};
        return (
          <section key={t.key} className="rounded-xl border border-border bg-white">
            <header className="flex items-center gap-2.5 border-b border-border px-5 py-3.5">
              <div className="rounded-lg bg-primary/10 p-1.5 text-primary">
                <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d={t.icon} />
                </svg>
              </div>
              <h3 className="text-sm font-bold text-foreground">{t.label}</h3>
            </header>

            <div className="space-y-5 px-5 py-5">
              {t.fields.filter((f) => isFieldVisible(f, a)).map((f) => {
                const sel = Array.isArray(a[f.key]) ? (a[f.key] as string[]) : a[f.key] ? [a[f.key] as string] : [];
                const showExtra = f.extra && sel.some((s) => f.extra!.when.includes(s));
                const showText = isTextVisible(f, a);
                const required = (f.kind !== "text" && f.kind !== "date") || f.required;
                return (
                  <div key={f.key}>
                    <label className="block text-sm font-medium text-foreground">
                      {f.label}{required && " *"}
                      {f.kind === "multi" && <MultiBadge />}
                    </label>

                    {f.kind === "text" && (
                      <input
                        type="text"
                        value={String(a[f.key] ?? "")}
                        onChange={(e) => setAnswer(t.key, f.key, e.target.value)}
                        placeholder={f.placeholder}
                        maxLength={200}
                        className={`mt-1 ${inputClass}`}
                      />
                    )}
                    {f.kind === "date" && (() => {
                      const v = String(a[f.key] ?? "");
                      const isDate = /^\d{4}-\d{2}-\d{2}$/.test(v);
                      return (
                        <>
                          <div className="mt-1 flex items-center gap-2">
                            <input
                              type="date"
                              value={isDate ? v : ""}
                              min={new Date().toISOString().split("T")[0]}
                              onChange={(e) => setAnswer(t.key, f.key, e.target.value)}
                              onClick={(e) => (e.target as HTMLInputElement).showPicker?.()}
                              className={`cursor-pointer sm:max-w-xs ${inputClass}`}
                            />
                            {v && (
                              <button type="button" onClick={() => setAnswer(t.key, f.key, "")}
                                className="shrink-0 text-xs font-medium text-foreground/50 hover:text-primary">
                                지우기
                              </button>
                            )}
                          </div>
                          <p className="mt-1 text-xs text-foreground/50">
                            {isDate ? `선택한 날짜: ${formatDate(v)}` : v ? `이전 입력: ${v} · 달력에서 다시 골라주세요` : "정해지지 않았으면 비워두세요."}
                          </p>
                        </>
                      );
                    })()}
                    {/* 주제 칸은 매칭 전 파트너사에게 그대로 보인다. 프로젝트명 칸과 같은 안내. */}
                    {f.kind === "text" && f.required && (
                      <p className="mt-1 text-xs text-amber-600">매칭 전 파트너사에게 공개됩니다. 회사명·제품 브랜드명은 적지 마세요.</p>
                    )}

                    {f.options && (
                      <ChoiceChips
                        multi={f.kind === "multi"}
                        options={f.options}
                        isSelected={(o) => sel.includes(o)}
                        onPick={(o) => pick(t.key, f, o)}
                      />
                    )}

                    {/* 선택에 딸린 입력칸은 고른 뒤 그 아래에 연다. */}
                    {showText && f.text && (
                      <input
                        type="text"
                        value={String(a[`${f.key}__text`] ?? "")}
                        onChange={(e) => setAnswer(t.key, `${f.key}__text`, e.target.value)}
                        placeholder={f.text.placeholder}
                        maxLength={100}
                        className={`mt-2 ${inputClass}`}
                      />
                    )}

                    {showExtra && f.extra && (
                      <input
                        type="text"
                        inputMode={f.extra.numeric ? "numeric" : undefined}
                        value={String(a[`${f.key}__extra`] ?? "")}
                        onChange={(e) =>
                          setAnswer(t.key, `${f.key}__extra`, f.extra!.numeric ? e.target.value.replace(/\D/g, "") : e.target.value)
                        }
                        placeholder={`${f.extra.placeholder} *`}
                        maxLength={f.extra.numeric ? 4 : 100}
                        className={`mt-2 sm:max-w-xs ${inputClass}`}
                      />
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}
