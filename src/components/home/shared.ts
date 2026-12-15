"use client";

import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";

// 메인 페이지 리뉴얼(2026-12) 공통.
//
// 분야 목록과 「분야를 눌렀을 때 어디로 보내는가」는 예전 히어로와 같다.
// 예전 sections/ 폴더는 되돌릴 때를 위해 남겨 둔다.

export type HomeCategory = { label: string; desc: string };

export const HOME_CATEGORIES: HomeCategory[] = [
  { label: "CRO", desc: "임상시험 수탁기관" },
  { label: "CMO/CDMO", desc: "위탁생산" },
  { label: "SMO", desc: "임상시험 운영서비스" },
  { label: "RA/인허가", desc: "인허가 컨설팅" },
  { label: "기업보험", desc: "책임보험·생산물보험·단체보험 등" },
  { label: "소모품 공급", desc: "임상용 인쇄물·연구용 키트 등" },
  { label: "원료·첨가제 공급", desc: "원료의약품·부형제·식품·화장품 원료 등" },
  { label: "마케팅 대행", desc: "심포지엄·웨비나·학회 부스·인쇄물 등" },
];

export function useCategoryNavigate() {
  const router = useRouter();
  const { user } = useAuth();
  return (label: string) => {
    if (user && !user.roles?.includes("client")) {
      // 파트너사 전용 회원은 의뢰를 올릴 수 없다(운영정책 제3조 ①).
      router.push("/dashboard/partner");
    } else if (user) {
      router.push(`/request/new?category=${encodeURIComponent(label)}`);
    } else {
      router.push(`/signup?category=${encodeURIComponent(label)}`);
    }
  };
}
