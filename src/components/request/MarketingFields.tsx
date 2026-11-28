"use client";

import {
  EXCLUSIVE_OPTIONS,
  MARKETING_TYPES,
  isFieldVisible,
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
// 선택지는 드롭다운에 숨기지 않고 버튼으로 늘어놓는다. 펼쳐야 보이는 목록은
// 무엇을 고를 수 있는지 미리 알 수 없고, 여러 개 고르기도 불편하다.

type Props = {
  types: string[];
  answers: MarketingAnswers;
  onTypesChange: (types: string[]) => void;
  onAnswersChange: (answers: MarketingAnswers) => void;
};

const inputClass =
  "w-full rounded-lg border border-border px-4 py-2.5 text-sm outline-none focus:border-primary focus:ring-1 focus:ring-primary";

function CheckIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="m4.5 12.75 6 6 9-13.5" />
    </svg>
  );
}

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
      setAnswer(typeKey, field.key, a[field.key] === option ? "" : option);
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
          <label className="block text-sm font-medium text-foreground">마케팅 유형 *</label>
          <span className="text-xs text-foreground/50">여러 개 선택할 수 있습니다</span>
        </div>
        {/* 1단계 분야 카드와 같은 모양·같은 칸 수. 같은 의뢰서 안에서 고르는
            방식이 바뀌면 사용자는 다른 화면으로 넘어온 줄 안다. */}
        <div className="mt-2 grid grid-cols-1 gap-3 sm:grid-cols-2">
          {MARKETING_TYPES.map((t) => {
            const on = types.includes(t.key);
            return (
              <button
                key={t.key}
                type="button"
                aria-pressed={on}
                onClick={() => toggleType(t.key)}
                className={`group relative flex items-start gap-3 rounded-xl border-2 p-4 text-left transition-all duration-150 ${
                  on
                    ? "border-primary bg-primary/5 shadow-md"
                    : "border-border hover:-translate-y-0.5 hover:border-primary hover:bg-primary/5 hover:shadow-lg"
                }`}
              >
                <div
                  className={`mt-0.5 rounded-lg p-2 transition-colors ${
                    on ? "bg-primary/10 text-primary" : "bg-muted text-foreground/60 group-hover:bg-primary/10 group-hover:text-primary"
                  }`}
                >
                  <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d={t.icon} />
                  </svg>
                </div>
                <div className="min-w-0 pr-6">
                  <p className={`text-sm font-semibold ${on ? "text-primary" : "text-foreground group-hover:text-primary"}`}>{t.label}</p>
                  <p className="mt-0.5 break-keep text-xs text-foreground/50">{t.desc}</p>
                </div>
                <span
                  className={`absolute right-3 top-3 flex h-5 w-5 items-center justify-center rounded-full border transition-colors ${
                    on ? "border-primary bg-primary text-white" : "border-border bg-white text-transparent"
                  }`}
                >
                  <CheckIcon className="h-3 w-3" />
                </span>
              </button>
            );
          })}
        </div>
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
                const required = f.kind !== "text" || f.required;
                return (
                  <div key={f.key}>
                    <div className="flex items-baseline justify-between gap-3">
                      <label className="block text-sm font-medium text-foreground">
                        {f.label}{required && " *"}
                      </label>
                      {f.kind === "multi" && <span className="text-xs text-foreground/40">여러 개 선택</span>}
                    </div>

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

                    {f.text && (
                      <input
                        type="text"
                        value={String(a[`${f.key}__text`] ?? "")}
                        onChange={(e) => setAnswer(t.key, `${f.key}__text`, e.target.value)}
                        placeholder={f.text.placeholder}
                        maxLength={100}
                        className={`mt-1 ${inputClass}`}
                      />
                    )}

                    {f.options && (
                      <div className="mt-2 flex flex-wrap gap-2">
                        {f.options.map((o) => {
                          const on = sel.includes(o);
                          return (
                            <button
                              key={o}
                              type="button"
                              aria-pressed={on}
                              onClick={() => pick(t.key, f, o)}
                              className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-sm transition-colors ${
                                on
                                  ? "border-primary bg-primary/10 font-medium text-primary"
                                  : "border-border text-foreground/70 hover:border-primary/50 hover:text-primary"
                              }`}
                            >
                              {f.kind === "multi" && on && <CheckIcon className="h-3.5 w-3.5" />}
                              {o}
                            </button>
                          );
                        })}
                      </div>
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
