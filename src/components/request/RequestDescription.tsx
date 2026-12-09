"use client";

import type { ReactNode } from "react";

// 의뢰서 「상세 내용」. 파트너사 화면, 의뢰사 대시보드, 의뢰사 미리보기,
// 관리자 화면이 모두 이 부품을 쓴다 — 화면마다 따로 그리면 미리보기가
// 실제와 달라지고, 한 곳을 고쳐도 나머지가 그대로 남는다.
//
// 의뢰서 본문은 줄 단위 글이다.
//   「라벨: 값」          일반 항목
//   「  - 라벨: 값」       바로 위 항목에 딸린 세부(위탁업무 세부 등)
//   「[제목]」 + 「  - 라벨: 값」…   마케팅 유형별 묶음
//
// risks가 있으면 그 글자들을 노란색으로 칠한다(의뢰사 미리보기에서만 쓴다).

type Row = { label: string; value: string; subs: { label: string; value: string }[] };
type Block =
  | { kind: "field"; row: Row }
  | { kind: "section"; title: string; rows: { label: string; value: string }[] }
  | { kind: "text"; text: string };

// 값을 쉼표로 나눠 꼬리표로 보여 주는 항목. 고른 것들의 목록이라 한 줄 글보다 읽기 쉽다.
const CHIP_LABELS = new Set(["위탁업무", "마케팅 유형"]);
// 혼자서 한 줄을 다 쓰는 항목
const WIDE_LABELS = new Set(["위탁업무", "추가 요구사항", "임상시험 목적", "의뢰 목적", "제품 정보", "내용", "마케팅 유형"]);

function splitLabel(line: string): { label: string; value: string } | null {
  const i = line.indexOf(": ");
  if (i <= 0) return null;
  return { label: line.slice(0, i), value: line.slice(i + 2) };
}

function parse(description: string): Block[] {
  const blocks: Block[] = [];
  for (const raw of description.split("\n")) {
    if (!raw.trim()) continue;
    const isSub = raw.startsWith("  -");
    const line = isSub ? raw.replace(/^\s+-\s*/, "") : raw.trim();
    const last = blocks[blocks.length - 1];

    const section = /^\[(.+)\]$/.exec(line);
    if (!isSub && section) {
      blocks.push({ kind: "section", title: section[1], rows: [] });
      continue;
    }
    const lv = splitLabel(line);
    if (isSub && last?.kind === "section") {
      last.rows.push(lv ?? { label: "", value: line });
      continue;
    }
    if (isSub && last?.kind === "field") {
      last.row.subs.push(lv ?? { label: "", value: line });
      continue;
    }
    if (lv) blocks.push({ kind: "field", row: { ...lv, subs: [] } });
    else blocks.push({ kind: "text", text: line });
  }
  return blocks;
}

// 2026-12-11 → 2026년 12월 11일(금)
function prettyValue(v: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return v;
  const d = new Date(v + "T00:00:00");
  if (Number.isNaN(d.getTime())) return v;
  return `${d.getFullYear()}년 ${d.getMonth() + 1}월 ${d.getDate()}일(${"일월화수목금토"[d.getDay()]})`;
}

function Chips({ value, risks }: { value: string; risks: string[] }) {
  return (
    <div className="mt-1.5 flex flex-wrap gap-1.5">
      {value.split(", ").filter(Boolean).map((v, i) => (
        <span key={i} className="rounded-md bg-primary/10 px-2 py-1 text-[13px] font-medium text-primary">
          {mark(v, risks)}
        </span>
      ))}
    </div>
  );
}

export default function RequestDescription({
  description,
  risks = [],
  title = "상세 내용",
}: {
  description: string;
  risks?: string[];
  // null이면 제목 없이 내용만 그린다(바깥에 이미 제목이 있는 화면).
  title?: string | null;
}) {
  const blocks = parse(description);

  return (
    <div className="rounded-xl border border-border bg-white p-5">
      {title && <h4 className="mb-4 text-base font-semibold text-foreground">{title}</h4>}
      <div className="grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2">
        {blocks.map((b, i) => {
          if (b.kind === "text") {
            return <p key={i} className="text-sm text-foreground/70 sm:col-span-2">{mark(b.text, risks)}</p>;
          }

          if (b.kind === "section") {
            return (
              <section key={i} className="overflow-hidden rounded-lg border border-primary/15 sm:col-span-2">
                <h5 className="flex items-center gap-2 bg-primary/5 px-4 py-2.5 text-sm font-semibold text-primary">
                  <span className="h-3.5 w-1 rounded-full bg-primary" aria-hidden="true" />
                  {mark(b.title, risks)}
                </h5>
                <dl className="divide-y divide-border/70 px-4">
                  {b.rows.map((r, j) => (
                    <div key={j} className="grid grid-cols-1 gap-0.5 py-2.5 sm:grid-cols-[9rem_1fr] sm:gap-4">
                      <dt className="text-[13px] text-foreground/55">{r.label}</dt>
                      <dd className="break-words text-sm font-medium text-foreground">{mark(prettyValue(r.value), risks)}</dd>
                    </div>
                  ))}
                </dl>
              </section>
            );
          }

          const { label, value, subs } = b.row;
          const chips = CHIP_LABELS.has(label);
          const wide = chips || subs.length > 0 || WIDE_LABELS.has(label) || value.length > 30;
          return (
            <div key={i} className={wide ? "sm:col-span-2" : ""}>
              <p className="text-[13px] text-foreground/55">{label}</p>
              {chips ? (
                <Chips value={value} risks={risks} />
              ) : (
                <p className="mt-0.5 whitespace-pre-line break-words text-[15px] font-medium text-foreground">
                  {mark(prettyValue(value), risks)}
                </p>
              )}
              {subs.length > 0 && (
                <div className="mt-2.5 space-y-2 rounded-lg bg-muted/50 p-3">
                  {subs.map((s, j) => (
                    <div key={j}>
                      {s.label && <p className="text-xs font-medium text-foreground/60">{s.label}</p>}
                      <Chips value={s.value} risks={risks} />
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

// 위험한 글자를 <mark>로 감싼다. 겹치지 않게 긴 것부터 찾는다.
export function mark(text: string, risks: string[]): ReactNode {
  if (risks.length === 0) return text;
  const sorted = [...risks].sort((a, b) => b.length - a.length).map((r) => r.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  const re = new RegExp(`(${sorted.join("|")})`, "gi");
  return text.split(re).map((part, i) =>
    i % 2 === 1 ? <mark key={i} className="rounded bg-amber-200 px-0.5 text-foreground">{part}</mark> : part,
  );
}
