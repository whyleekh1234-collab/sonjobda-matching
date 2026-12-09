"use client";

// 의뢰서의 선택 부품 두 가지. 모든 분야가 같은 모양으로 고르게 하려고 한
// 곳에 둔다.
//
//   ChoiceCards  아이콘·이름·한 줄 설명이 든 큰 카드. 그 의뢰의 성격을 정하는
//                첫 질문(구분, 공급 유형, 보험 종류 등)에 쓴다.
//   ChoiceChips  작은 버튼. 하나만 고르는 짧은 항목은 분할 버튼으로 그린다. 선택지가 짧고 여러 개인 항목(단계, 제형, 등급,
//                위탁업무 등)에 쓴다. 큰 카드에 단어 한두 개만 넣으면 자리만
//                차지한다.
//
// 드롭다운은 쓰지 않는다. 펼쳐야 보이는 목록은 무엇을 고를 수 있는지 미리
// 알 수 없고, 여러 개를 고르기도 불편하다.
//
// 하나만 고르는 항목에서 이미 고른 것을 다시 누르면 아무 일도 하지 않는다.
// 구분을 다시 누를 때 아래 칸이 초기화되는 항목이 있어서(RA 구분을 누르면
// 위탁업무가 비워진다), 같은 것을 다시 눌렀다고 입력이 날아가면 안 된다.

export type CardOption = { value: string; label: string; desc?: string; icon?: string };
export type ChipOption = string | { value: string; label: string };

function CheckIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="m4.5 12.75 6 6 9-13.5" />
    </svg>
  );
}

export function ChoiceCards({
  options,
  isSelected,
  onPick,
  multi = false,
}: {
  options: CardOption[];
  isSelected: (value: string) => boolean;
  onPick: (value: string) => void;
  multi?: boolean;
}) {
  return (
    <div className="mt-2 grid grid-cols-1 gap-3 sm:grid-cols-2">
      {options.map((o) => {
        const on = isSelected(o.value);
        return (
          <button
            key={o.value}
            type="button"
            aria-pressed={on}
            onClick={() => {
              if (on && !multi) return;
              onPick(o.value);
            }}
            className={`group relative flex items-start gap-3 rounded-xl border-2 p-4 text-left transition-all duration-150 ${
              on
                ? "border-primary bg-primary/5 shadow-md"
                : "border-border hover:-translate-y-0.5 hover:border-primary hover:bg-primary/5 hover:shadow-lg"
            }`}
          >
            {o.icon && (
              <div
                className={`mt-0.5 shrink-0 rounded-lg p-2 transition-colors ${
                  on ? "bg-primary/10 text-primary" : "bg-muted text-foreground/60 group-hover:bg-primary/10 group-hover:text-primary"
                }`}
              >
                <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d={o.icon} />
                </svg>
              </div>
            )}
            <div className="min-w-0 pr-6">
              <p className={`text-sm font-semibold ${on ? "text-primary" : "text-foreground group-hover:text-primary"}`}>{o.label}</p>
              {o.desc && <p className="mt-0.5 break-keep text-xs text-foreground/50">{o.desc}</p>}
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
  );
}

// 여러 개 고를 수 있는 항목의 라벨 옆에 붙인다. 버튼만 봐서는 하나만
// 고르는지 여럿 고르는지 알 수 없다.
export function MultiBadge({ text = "복수 선택" }: { text?: string }) {
  return (
    <span className="ml-1.5 inline-block rounded bg-primary/10 px-1.5 py-0.5 align-middle text-[11px] font-medium leading-none text-primary">
      {text}
    </span>
  );
}

const SEGMENT_COLS: Record<number, string> = {
  2: "grid-cols-2",
  3: "grid-cols-3",
  4: "grid-cols-2 sm:grid-cols-4",
};

export function ChoiceChips({
  options,
  isSelected,
  onPick,
  multi = false,
  isDisabled,
}: {
  options: ChipOption[];
  isSelected: (value: string) => boolean;
  onPick: (value: string) => void;
  multi?: boolean;
  // 고를 수 있는 개수에 상한이 있는 항목(선호 보험사 최대 2개)에서 쓴다.
  isDisabled?: (value: string) => boolean;
}) {
  const opts = options.map((raw) => (typeof raw === "string" ? { value: raw, label: raw } : raw));

  // 하나만 고르는 짧은 항목(2~4개)은 칸을 꽉 채운 분할 버튼으로 그린다.
  // 「이 중 하나」라는 것이 모양만으로 읽힌다. 글자가 길면 칸 안에서
  // 줄이 꺾여 오히려 지저분해지므로 일반 버튼으로 둔다.
  const segmented =
    !multi && opts.length >= 2 && opts.length <= 4 && opts.every((o) => o.label.length <= 10);

  if (segmented) {
    return (
      <div role="radiogroup" className={`mt-2 grid gap-1 rounded-lg bg-muted p-1 ${SEGMENT_COLS[opts.length]}`}>
        {opts.map((o) => {
          const on = isSelected(o.value);
          return (
            <button
              key={o.value}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => {
                if (!on) onPick(o.value);
              }}
              className={`rounded-md px-3 py-2 text-sm transition-colors ${
                on
                  ? "bg-primary font-semibold text-white shadow-sm"
                  : "text-foreground/70 hover:bg-white hover:text-foreground"
              }`}
            >
              {o.label}
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <div className="mt-2 flex flex-wrap gap-2">
      {opts.map((o) => {
        const on = isSelected(o.value);
        const disabled = !on && (isDisabled?.(o.value) ?? false);
        return (
          <button
            key={o.value}
            type="button"
            aria-pressed={on}
            disabled={disabled}
            onClick={() => {
              if (on && !multi) return;
              onPick(o.value);
            }}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3.5 py-2 text-sm transition-colors ${
              on
                ? "border-primary bg-primary font-medium text-white shadow-sm"
                : disabled
                  ? "cursor-not-allowed border-transparent bg-muted/60 text-foreground/30"
                  : "border-transparent bg-muted text-foreground/75 hover:border-primary/40 hover:bg-primary/5 hover:text-primary"
            }`}
          >
            {multi && on && <CheckIcon className="h-3.5 w-3.5" />}
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
