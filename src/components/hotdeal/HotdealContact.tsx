"use client";

import { useEffect, useState } from "react";
import { getHotdealContact, type HotdealContactInfo } from "@/lib/data/hotdeals";
import { userMessage } from "@/lib/errorMessage";

// 매칭된 두 회사에만 서버가 값을 내준다.
export default function HotdealContact({ dealId, label }: { dealId: string; label: string }) {
  const [c, setC] = useState<HotdealContactInfo | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let alive = true;
    getHotdealContact(dealId)
      .then((v) => {
        if (!alive) return;
        if (v) setC(v);
        else setError("연락 가능한 담당자가 없습니다. 문의하기로 알려주세요.");
      })
      .catch((e) => alive && setError(userMessage(e, "연락처를 불러오지 못했습니다.", "핫딜 연락처")));
    return () => { alive = false; };
  }, [dealId]);

  return (
    <div className="mt-4 rounded-lg border border-blue-200 bg-blue-50 p-4 text-sm text-blue-900">
      <p className="font-semibold">매칭되어 {label} 연락처가 공개되었습니다</p>
      {error ? <p className="mt-2">{error}</p> : !c ? <p className="mt-2">불러오는 중...</p> : (
        <ul className="mt-2 space-y-1">
          <li>회사명: <b>{c.company_name}</b></li>
          <li>담당자: <b>{c.contact_name}</b></li>
          <li className="break-all">이메일: <a className="font-semibold underline" href={`mailto:${c.email}`}>{c.email}</a></li>
          <li>연락처: <b>{c.phone || "-"}</b></li>
        </ul>
      )}
    </div>
  );
}
