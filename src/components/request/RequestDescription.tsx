"use client";

import type { ReactNode } from "react";

// 의뢰서 「상세 내용」. 파트너사가 보는 화면과 의뢰사의 미리보기가 같은 부품을
// 쓴다 — 미리보기가 실제와 달라지면 미리보기를 둔 의미가 없다.
//
// risks가 있으면 그 글자들을 노란색으로 칠한다(의뢰사 미리보기에서만 쓴다).

export default function RequestDescription({ description, risks = [], title = "상세 내용" }: { description: string; risks?: string[]; title?: string }) {
  return (
    <div className="rounded-xl border border-border bg-muted/30 p-5">
      <h4 className="text-base font-semibold text-foreground">{title}</h4>
      <div className="mt-4 grid grid-cols-2 gap-x-6 gap-y-3">
        {description.split("\n").map((line, i) => {
          if (!line.trim()) return null;
          const isSubItem = line.startsWith("  -");
          if (isSubItem) {
            return <p key={i} className="col-span-2 pl-4 text-sm text-foreground/50">{mark(line.trim(), risks)}</p>;
          }
          const parts = line.split(": ");
          if (parts.length >= 2) {
            const label = parts[0];
            const value = parts.slice(1).join(": ");
            const isLong = value.length > 30 || label === "위탁업무" || label === "추가 요구사항";
            return (
              <div key={i} className={isLong ? "col-span-2" : ""}>
                <p className="text-sm text-foreground/60">{label}</p>
                <p className="mt-0.5 whitespace-pre-line break-words text-base font-medium text-foreground">{mark(value, risks)}</p>
              </div>
            );
          }
          return <p key={i} className="col-span-2 text-base text-foreground/70">{mark(line, risks)}</p>;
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
