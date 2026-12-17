"use client";

import { useState, useEffect, useCallback, Suspense } from "react";
import { breakAfterSlash } from "@/lib/text";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { useAuth } from "@/contexts/AuthContext";
import { createRequest, updateRequest, getRequest, getCompanyPartnerCategories, saveRequestPrivate, getRequestPrivate } from "@/lib/data/requests";
import RequestDescription, { mark } from "@/components/request/RequestDescription";
import { findIdentityRisks } from "@/lib/identityCheck";
import {
  uploadRequestAttachment, removeRequestAttachment, validateRequestAttachment, REQUEST_ATTACHMENT_ACCEPT,
} from "@/lib/data/requestAttachment";
import { toast } from "@/components/ui/Toast";
import { userMessage } from "@/lib/errorMessage";
import { confirmDialog } from "@/components/ui/Confirm";
import MarketingFields from "@/components/request/MarketingFields";
import { ChoiceCards, ChoiceChips, MultiBadge } from "@/components/request/Choice";
import {
  MARKETING_TYPES,
  marketingDescriptionLines,
  marketingSummary,
  marketingTasks,
  marketingTypeLabel,
  validateMarketing,
  type MarketingAnswers,
} from "@/lib/marketingSpec";

const serviceTypes = [
  { id: "cro", label: "CRO", desc: "임상시험 수탁기관 매칭", icon: "M19.5 14.25v-2.625a3.375 3.375 0 00-3.375-3.375h-1.5A1.125 1.125 0 0113.5 7.125v-1.5a3.375 3.375 0 00-3.375-3.375H8.25m2.25 0H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 00-9-9z" },
  { id: "cmo-cdmo", label: "CMO/CDMO", desc: "위탁생산/위탁개발생산 매칭", icon: "M2.25 21h19.5m-18-18v18m10.5-18v18m6-13.5V21M6.75 6.75h.75m-.75 3h.75m-.75 3h.75m3-6h.75m-.75 3h.75m-.75 3h.75M6.75 21v-3.375c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125V21M3 3h12m-.75 4.5H21m-3.75 3.75h.008v.008h-.008v-.008zm0 3h.008v.008h-.008v-.008zm0 3h.008v.008h-.008v-.008z" },
  { id: "smo", label: "SMO", desc: "임상시험 실시기관 관리 매칭", icon: "M15 19.128a9.38 9.38 0 002.625.372 9.337 9.337 0 004.121-.952 4.125 4.125 0 00-7.533-2.493M15 19.128v-.003c0-1.113-.285-2.16-.786-3.07M15 19.128v.106A12.318 12.318 0 018.624 21c-2.331 0-4.512-.645-6.374-1.766l-.001-.109a6.375 6.375 0 0111.964-3.07M12 6.375a3.375 3.375 0 11-6.75 0 3.375 3.375 0 016.75 0zm8.25 2.25a2.625 2.625 0 11-5.25 0 2.625 2.625 0 015.25 0z" },
  { id: "ra", label: "RA/인허가", desc: "규제기관 승인 수탁업체 매칭", icon: "M9 12.75L11.25 15 15 9.75m-3-7.036A11.959 11.959 0 013.598 6 11.99 11.99 0 003 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.285z" },
  { id: "insurance", label: "기업보험", desc: "책임보험/생산물보험/단체보험 등", icon: "M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z" },
  { id: "supply", label: "소모품 공급", desc: "인쇄물/연구용 키트 등 소모품 공급업체 매칭", icon: "M20.25 7.5l-.625 10.632a2.25 2.25 0 01-2.247 2.118H6.622a2.25 2.25 0 01-2.247-2.118L3.75 7.5M10 11.25h4M3.375 7.5h17.25c.621 0 1.125-.504 1.125-1.125v-1.5c0-.621-.504-1.125-1.125-1.125H3.375c-.621 0-1.125.504-1.125 1.125v1.5c0 .621.504 1.125 1.125 1.125z" },
  { id: "material", label: "원료·첨가제 공급", desc: "원료의약품/부형제/식품·화장품 원료 등", icon: "M9.75 3.104v5.714a2.25 2.25 0 01-.659 1.591L5 14.5M9.75 3.104c.251.023.501.05.75.082M9.75 3.104a24.301 24.301 0 014.5 0m0 0v5.714c0 .597.237 1.17.659 1.591L19.8 15.3M14.25 3.104c.251.023.501.05.75.082M19.8 15.3l-1.57.393A9.065 9.065 0 0112 15a9.065 9.065 0 00-6.23-.693L5 14.5m14.8.8l1.402 1.402c1.232 1.232.65 3.318-1.067 3.611A48.309 48.309 0 0112 21c-2.773 0-5.491-.235-8.135-.687-1.718-.293-2.3-2.379-1.067-3.61L5 14.5" },
  { id: "marketing", label: "마케팅 대행", desc: "심포지엄/웨비나/학회 부스/환자 지원 프로그램 등", icon: "M10.34 15.84c-.688-.06-1.386-.09-2.09-.09H7.5a4.5 4.5 0 110-9h.75c.704 0 1.402-.03 2.09-.09m0 9.18c.253.962.584 1.892.985 2.783.247.55.06 1.21-.463 1.511l-.657.38c-.551.318-1.26.117-1.527-.461a20.845 20.845 0 01-1.44-4.282m3.102.069a18.03 18.03 0 01-.59-4.59c0-1.586.205-3.124.59-4.59m0 9.18a23.848 23.848 0 018.835 2.535M10.34 6.66a23.847 23.847 0 008.835-2.535m0 0A23.74 23.74 0 0018.795 3m.38 1.125a23.91 23.91 0 011.014 5.395m-1.014 8.855c-.118.38-.245.754-.38 1.125m.38-1.125a23.91 23.91 0 001.014-5.395m0-3.46c.495.413.811 1.035.811 1.73 0 .695-.316 1.317-.811 1.73m0-3.46a24.347 24.347 0 010 3.46" },
];

// 큰 카드(ChoiceCards)에 붙는 아이콘. heroicons outline 경로다.
const ICON = {
  doc: "M19.5 14.25v-2.625a3.375 3.375 0 00-3.375-3.375h-1.5A1.125 1.125 0 0113.5 7.125v-1.5a3.375 3.375 0 00-3.375-3.375H8.25m2.25 0H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 00-9-9z",
  building: "M2.25 21h19.5m-18-18v18m10.5-18v18m6-13.5V21M6.75 6.75h.75m-.75 3h.75m-.75 3h.75m3-6h.75m-.75 3h.75m-.75 3h.75M6.75 21v-3.375c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125V21M3 3h12m-.75 4.5H21m-3.75 3.75h.008v.008h-.008v-.008zm0 3h.008v.008h-.008v-.008zm0 3h.008v.008h-.008v-.008z",
  users: "M15 19.128a9.38 9.38 0 002.625.372 9.337 9.337 0 004.121-.952 4.125 4.125 0 00-7.533-2.493M15 19.128v-.003c0-1.113-.285-2.16-.786-3.07M15 19.128v.106A12.318 12.318 0 018.624 21c-2.331 0-4.512-.645-6.374-1.766l-.001-.109a6.375 6.375 0 0111.964-3.07M12 6.375a3.375 3.375 0 11-6.75 0 3.375 3.375 0 016.75 0zm8.25 2.25a2.625 2.625 0 11-5.25 0 2.625 2.625 0 015.25 0z",
  shield: "M9 12.75L11.25 15 15 9.75m-3-7.036A11.959 11.959 0 013.598 6 11.99 11.99 0 003 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.285z",
  box: "M20.25 7.5l-.625 10.632a2.25 2.25 0 01-2.247 2.118H6.622a2.25 2.25 0 01-2.247-2.118L3.75 7.5M10 11.25h4M3.375 7.5h17.25c.621 0 1.125-.504 1.125-1.125v-1.5c0-.621-.504-1.125-1.125-1.125H3.375c-.621 0-1.125.504-1.125 1.125v1.5c0 .621.504 1.125 1.125 1.125z",
  beaker: "M9.75 3.104v5.714a2.25 2.25 0 01-.659 1.591L5 14.5M9.75 3.104c.251.023.501.05.75.082M9.75 3.104a24.301 24.301 0 014.5 0m0 0v5.714c0 .597.237 1.17.659 1.591L19.8 15.3M14.25 3.104c.251.023.501.05.75.082M19.8 15.3l-1.57.393A9.065 9.065 0 0112 15a9.065 9.065 0 00-6.23-.693L5 14.5m14.8.8l1.402 1.402c1.232 1.232.65 3.318-1.067 3.611A48.309 48.309 0 0112 21c-2.773 0-5.491-.235-8.135-.687-1.718-.293-2.3-2.379-1.067-3.61L5 14.5",
  heart: "M21 8.25c0-2.485-2.099-4.5-4.688-4.5-1.935 0-3.597 1.126-4.312 2.733-.715-1.607-2.377-2.733-4.313-2.733C5.1 3.75 3 5.765 3 8.25c0 7.22 9 12 9 12s9-4.78 9-12Z",
  sparkles: "M9.813 15.904 9 18.75l-.813-2.846a4.5 4.5 0 0 0-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 0 0 3.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 0 0 3.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 0 0-3.09 3.09ZM18.259 8.715 18 9.75l-.259-1.035a3.375 3.375 0 0 0-2.455-2.456L14.25 6l1.036-.259a3.375 3.375 0 0 0 2.455-2.456L18 2.25l.259 1.035a3.375 3.375 0 0 0 2.456 2.456L21.75 6l-1.035.259a3.375 3.375 0 0 0-2.456 2.456Z",
  chip: "M8.25 3v1.5M4.5 8.25H3m18 0h-1.5M4.5 12H3m18 0h-1.5m-15 3.75H3m18 0h-1.5M8.25 19.5V21M12 3v1.5m0 15V21m3.75-18v1.5m0 15V21m-9-1.5h10.5a2.25 2.25 0 0 0 2.25-2.25V6.75a2.25 2.25 0 0 0-2.25-2.25H6.75A2.25 2.25 0 0 0 4.5 6.75v10.5a2.25 2.25 0 0 0 2.25 2.25Zm.75-12h9v9h-9v-9Z",
  search: "m21 21-5.197-5.197m0 0A7.5 7.5 0 1 0 5.196 5.196a7.5 7.5 0 0 0 10.607 10.607Z",
  cube: "m21 7.5-9-5.25L3 7.5m18 0-9 5.25m9-5.25v9l-9 5.25M3 7.5l9 5.25M3 7.5v9l9 5.25m0-9v9",
  home: "m2.25 12 8.954-8.955c.44-.439 1.152-.439 1.591 0L21.75 12M4.5 9.75v10.125c0 .621.504 1.125 1.125 1.125H9.75v-4.875c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125V21h4.125c.621 0 1.125-.504 1.125-1.125V9.75M8.25 21h8.25",
  grid: "M3.75 6A2.25 2.25 0 0 1 6 3.75h2.25A2.25 2.25 0 0 1 10.5 6v2.25a2.25 2.25 0 0 1-2.25 2.25H6a2.25 2.25 0 0 1-2.25-2.25V6ZM3.75 15.75A2.25 2.25 0 0 1 6 13.5h2.25a2.25 2.25 0 0 1 2.25 2.25V18a2.25 2.25 0 0 1-2.25 2.25H6A2.25 2.25 0 0 1 3.75 18v-2.25ZM13.5 6a2.25 2.25 0 0 1 2.25-2.25H18A2.25 2.25 0 0 1 20.25 6v2.25A2.25 2.25 0 0 1 18 10.5h-2.25a2.25 2.25 0 0 1-2.25-2.25V6ZM13.5 15.75a2.25 2.25 0 0 1 2.25-2.25H18a2.25 2.25 0 0 1 2.25 2.25V18A2.25 2.25 0 0 1 18 20.25h-2.25A2.25 2.25 0 0 1 13.5 18v-2.25Z",
};

const categoryOptions = [
  { value: "pharmaceutical", label: "의약품", desc: "합성·바이오·개량신약 등", icon: ICON.beaker },
  { value: "medical-device", label: "의료기기", desc: "1~4등급 의료기기", icon: ICON.chip },
  { value: "cosmetics", label: "화장품", desc: "기능성·일반 화장품", icon: ICON.sparkles },
  { value: "health-food", label: "건강기능식품", desc: "고시형·개별인정형 원료 제품", icon: ICON.heart },
  { value: "ivd", label: "체외진단", desc: "체외진단 의료기기·시약", icon: ICON.search },
  { value: "other", label: "기타", desc: "위에 없는 품목", icon: ICON.grid },
];

// 구분별 임상시험 단계 옵션
const getTrialPhaseOptions = (category: string) => {
  switch (category) {
    case "pharmaceutical":
      return [
        { value: "Phase I", label: "Phase I" },
        { value: "Phase II", label: "Phase II" },
        { value: "Phase III", label: "Phase III" },
        { value: "Phase IV", label: "Phase IV" },
        { value: "IIT", label: "IIT" },
        { value: "PMS", label: "PMS" },
        { value: "BE", label: "BE(생동성)" },
        { value: "RWE", label: "RWE(실사용 근거)" },
      ];
    case "medical-device":
      return [
        { value: "탐색", label: "탐색" },
        { value: "확증", label: "확증" },
        { value: "시판후", label: "시판후" },
        { value: "RWE", label: "RWE(실사용 근거)" },
        { value: "기타", label: "기타" },
      ];
    case "cosmetics":
    case "health-food":
      return [
        { value: "인체적용시험", label: "인체적용시험" },
        { value: "안전성 시험", label: "안전성 시험" },
        { value: "유효성 시험", label: "유효성 시험" },
        { value: "기타", label: "기타" },
      ];
    case "ivd":
      return [
        { value: "성능 시험", label: "성능 시험" },
        { value: "임상적 성능 시험", label: "임상적 성능 시험" },
        { value: "기타", label: "기타" },
      ];
    default:
      return [
        { value: "Phase I", label: "Phase I" },
        { value: "Phase II", label: "Phase II" },
        { value: "Phase III", label: "Phase III" },
        { value: "Phase IV", label: "Phase IV" },
        { value: "RWE", label: "RWE(실사용 근거)" },
        { value: "기타", label: "기타" },
      ];
  }
};

// CRO 서비스 선택 시 위탁업무 체크박스
const croTaskOptions = [
  "Regulatory Affairs",
  "MW",
  "모니터링",
  "IRB",
  "EDC 구축/운영",
  "DM(데이터관리)",
  "STAT(통계분석)",
  "Quality Management",
  "Safety/PV(약물감시)",
];

// CMO/CDMO 구분
const cmoCategoryOptions = [
  { value: "bio", label: "바이오의약품", desc: "단백질·항체·백신 등", icon: ICON.beaker },
  { value: "synthetic", label: "합성의약품", desc: "저분자 합성 의약품", icon: ICON.cube },
  { value: "cgt", label: "세포·유전자치료제", desc: "세포치료제·유전자치료제", icon: ICON.sparkles },
  { value: "api", label: "원료의약품(API)", desc: "완제품이 아닌 원료 생산", icon: ICON.box },
  { value: "other", label: "기타", desc: "위에 없는 품목", icon: ICON.grid },
];

// CMO/CDMO 생산 단계
const cmoPhaseOptions = [
  { value: "process-dev", label: "공정개발" },
  { value: "scaleup", label: "스케일업" },
  { value: "clinical-sample", label: "임상용 시료생산" },
  { value: "commercial", label: "상업생산" },
  { value: "tech-transfer", label: "기술이전" },
];

// CMO/CDMO 제형
const formulationOptions = [
  { value: "injection-liquid", label: "주사제(액상)" },
  { value: "injection-lyo", label: "주사제(동결건조)" },
  { value: "oral-tablet", label: "경구제(정제)" },
  { value: "oral-capsule", label: "경구제(캡슐)" },
  { value: "topical", label: "크림·연고" },
  { value: "other", label: "기타" },
];

// CMO/CDMO GMP 인증
const gmpOptions = ["KGMP", "cGMP(FDA)", "EU GMP", "기타"];

// CMO/CDMO 위탁업무
const cmoTaskOptions = [
  "공정개발",
  "분석법개발",
  "안정성시험",
  "Batch 생산",
  "품질관리(QC)",
  "품질보증(QA)",
  "밸리데이션",
  "허가서류 지원",
  "원자재 조달",
];

// CMO/CDMO 위탁업무 세부항목
const cmoTaskDetailOptions: Record<string, string[]> = {
  "공정개발": ["세포주 개발", "배양공정 개발", "정제공정 개발", "제형 개발", "공정 최적화"],
  "분석법개발": ["역가시험", "순도시험", "불순물 분석", "특성분석", "분석법 밸리데이션"],
  "안정성시험": ["가속시험", "장기보존시험", "가혹시험", "광안정성시험"],
  "Batch 생산": ["Lab scale", "Pilot scale", "Commercial scale"],
  "품질관리(QC)": ["원료시험", "반제품시험", "완제품시험", "환경모니터링"],
  "밸리데이션": ["공정 밸리데이션", "세척 밸리데이션", "무균공정 밸리데이션", "분석법 밸리데이션"],
};

// SMO 기관 유형
const siteTypeOptions = [
  { value: "tertiary", label: "상급종합" },
  { value: "general", label: "종합병원" },
  { value: "hospital", label: "병원" },
  { value: "clinic", label: "의원" },
];

// SMO 위탁업무
const smoTaskOptions = [
  "CRC 배치/관리",
  "피험자 모집·스크리닝",
  "IRB 서류 관리",
  "데이터 입력(EDC)",
  "검체 관리",
  "임상시험용 제품(IP/ID 등) 관리",
  "모니터링 대응",
  "정도관리(QC)",
];

// SMO 위탁업무 세부항목
const smoTaskDetailOptions: Record<string, string[]> = {
  "CRC 배치/관리": ["CRC 채용/교육", "CRC 상주 배치", "CRC 순회 배치", "백업 CRC 운영"],
  "피험자 모집·스크리닝": ["모집 공고", "사전 스크리닝", "동의서 취득 지원", "스크리닝 검사 지원"],
  "IRB 서류 관리": ["초기 심의 준비", "변경 심의", "연차/종료 보고", "SAE 보고"],
  "데이터 입력(EDC)": ["CRF 데이터 입력", "Query 대응", "SDV 준비"],
  "검체 관리": ["검체 채취 지원", "검체 보관/운송", "중앙검사실 연계"],
  "임상시험용 제품(IP/ID 등) 관리": ["IP 수불 관리", "IP 보관/온도 관리", "IP 반납/폐기"],
  "모니터링 대응": ["모니터링 방문 대응", "원시자료 준비", "필수문서 관리"],
  "정도관리(QC)": ["자체 QC", "Audit 대응"],
};

// 기업보험 종류.
//
// 분야를 "임상시험 보험"에서 "기업보험"으로 넓혔다. 임상시험 보험은 그중
// 하나가 되고, 그 경우에만 임상시험 특화 항목(적응증·단계·대상자 수 등)을
// 묻는다. 책임보험을 드는 회사에 피험자 수를 물을 수는 없다.
const insuranceKindOptions = [
  { value: "clinical", label: "임상시험 보험", desc: "피험자 손해 보상", icon: ICON.doc },
  { value: "liability", label: "영업배상책임보험", desc: "영업 중 제3자 손해 배상", icon: ICON.building },
  { value: "product", label: "생산물배상책임보험", desc: "제품 결함으로 인한 배상", icon: ICON.cube },
  { value: "do", label: "임원배상책임보험 (D&O)", desc: "임원의 경영 판단 책임", icon: ICON.users },
  { value: "group", label: "단체상해·단체보험", desc: "임직원 상해·질병 보장", icon: ICON.heart },
  { value: "property", label: "화재·재산종합보험", desc: "사업장·재산 손해 보장", icon: ICON.home },
  { value: "worker", label: "근로자재해보장보험", desc: "업무상 재해 보상", icon: ICON.shield },
  { value: "other", label: "기타", desc: "그 밖의 기업보험", icon: ICON.grid },
];

// 임상시험 보험 대상자 유형
const subjectTypeOptions = [
  { value: "healthy", label: "건강인" },
  { value: "patient", label: "환자" },
];

// 선호 보험사 (최대 2개).
//
// "기타"는 목록에 없는 보험사를 직접 적게 하는 칸이다. 목록만 두면 다른
// 보험사를 원하는 의뢰사가 아무것도 고르지 못하고 넘어간다.
const INSURER_OTHER = "기타";
const insurerOptions = ["KB손해보험", "DB손해보험", "라이나", "메리츠화재", "삼성화재", "현대해상", INSURER_OTHER];

// 원료·첨가제 공급 위탁업무
const materialTaskOptions = [
  "원료 공급",
  "샘플 제공",
  "규격·품질 자료 제공 (COA/MSDS 등)",
  "수입 대행·통관",
  "보관·물류",
  "소분·재포장",
  "대체 원료 제안",
  "기타",
];

// 원료 구분
const materialKindOptions = [
  { value: "api", label: "원료의약품 (API)", desc: "의약품 유효성분", icon: ICON.beaker },
  { value: "excipient", label: "부형제·첨가제", desc: "제형에 쓰는 첨가 원료", icon: ICON.cube },
  { value: "food", label: "식품첨가물·건기식 원료", desc: "식품·건강기능식품용", icon: ICON.heart },
  { value: "cosmetic", label: "화장품 원료", desc: "화장품 배합 원료", icon: ICON.sparkles },
  { value: "reagent", label: "배지·시약", desc: "세포 배양·시험용", icon: ICON.search },
  { value: "other", label: "기타", desc: "위에 없는 원료", icon: ICON.grid },
];

// 원료 등급
const materialGradeOptions = [
  { value: "gmp", label: "GMP" },
  { value: "pharmacopoeia", label: "공정서 (USP/EP/KP 등)" },
  { value: "food", label: "식품등급" },
  { value: "cosmetic", label: "화장품등급" },
  { value: "ruo", label: "연구용 (RUO)" },
];

// 파트너 분야명 → 서비스 유형 id
const CATEGORY_TO_TYPE: Record<string, string> = {
  "CRO": "cro", "CMO/CDMO": "cmo-cdmo", "SMO": "smo", "RA/인허가": "ra",
  "기업보험": "insurance", "소모품 공급": "supply",
  "원료·첨가제 공급": "material", "마케팅 대행": "marketing",
};

// 마케팅 대행의 유형과 유형별 질문은 lib/marketingSpec.ts에 있다. 위탁업무
// 체크박스 대신 유형마다 「의뢰 범위」를 물어 그것을 위탁업무로 쓴다.

// 소모품 공급 유형
const supplyTypeOptions = [
  { value: "print", label: "인쇄물 제작 (ICF/CRF/라벨 등)", desc: "동의서·증례기록서·라벨 인쇄", icon: ICON.doc },
  { value: "kit", label: "연구용 키트 (채혈/검체 등)", desc: "채혈·검체 키트 제작", icon: ICON.beaker },
  { value: "device", label: "의료기기/소모품", desc: "임상·연구용 소모품 공급", icon: ICON.box },
  { value: "other", label: "기타", desc: "위에 없는 공급 품목", icon: ICON.grid },
];

// 소모품 공급 납품 방식
const supplyDeliveryOptions = [
  { value: "direct", label: "실시기관 직접배송" },
  { value: "bulk", label: "의뢰사 일괄납품" },
];

// 인쇄물 제작 품목
const printItemOptions = [
  "ISF 바인더/탭인덱스",
  "증례기록서(CRF)",
  "증례상황표",
  "동의서(ICF)",
  "라벨/스티커",
  "자료집/프로토콜",
  "브로셔",
  "홍보책자",
  "기타",
];

// 공급 유형과 위탁업무가 같은 것을 두 번 묻는 자리가 있다. 유형에서
// "인쇄물 제작"을 고르고 위탁업무에서 또 "인쇄물 제작"을 찾아 눌러야
// 했고, 안 누르면 "위탁업무를 하나 이상 선택해주세요"에서 막혔다.
// 유형을 고르면 그에 맞는 업무를 켜고 나머지는 끈다. 더 필요한 것은
// 그 위에 덧붙이면 된다 — 유형을 다시 고를 때만 초기화된다.
const supplyTypeTask: Record<string, string> = {
  print: "인쇄물 제작 (ICF/CRF/라벨/스티커 등)",
  kit: "연구용 키트 제작·조립",
  other: "기타",
  // device(의료기기/소모품)에 들어맞는 업무 항목이 목록에 없다. 비슷한
  // 것을 아무거나 켜 주면 파트너사가 엉뚱한 견적을 낸다. 비워 두고
  // 고르게 한다.
};

// 소모품 공급 위탁업무
const supplyTaskOptions = [
  "인쇄물 제작 (ICF/CRF/라벨/스티커 등)",
  "연구용 키트 제작·조립",
  "검체 운송 키트",
  "보관·물류 (창고보관/온도관리)",
  "배송 (실시기관 직접배송)",
  "맞춤 제작·시제품",
  "기타",
];

// RA/인허가 - 의약품 위탁업무
const raPharmTaskOptions = [
  "국내 인허가 (MFDS)",
  "해외 인허가 (FDA/EMA/PMDA 등)",
  "품목허가 서류 작성",
  "CTD/eCTD 작성",
  "GMP 실사 대응",
  "변경허가/변경신고",
  "인허가 컨설팅",
  "기타",
];

// RA/인허가 - 의료기기/화장품/건강기능식품/체외진단/기타 위탁업무
const raDeviceTaskOptions = [
  "국내 인허가 (MFDS)",
  "해외 인허가",
  "기술문서 작성",
  "임상시험 지원",
  "GMP 실사 대응",
  "인증 지원",
  "인허가 컨설팅",
  "기타",
];

// RA/인허가 - 의약품 세부 항목
const raPharmTaskDetailOptions: Record<string, string[]> = {
  "국내 인허가 (MFDS)": ["품목허가", "품목신고", "임상시험계획 승인(IND)", "CTD/eCTD", "허가 변경", "허가 갱신", "기타"],
  "해외 인허가 (FDA/EMA/PMDA 등)": ["FDA NDA/ANDA", "EMA MAA/Variation", "PMDA 신청", "기타 국가 허가"],
  "품목허가 서류 작성": ["품질(CMC) 자료", "비임상 자료", "임상 자료", "제조 및 품질관리 자료", "기타"],
  "CTD/eCTD 작성": ["Module 1", "Module 2 (QOS/비임상·임상 요약)", "Module 3 (품질)", "Module 4 (비임상)", "Module 5 (임상)", "기타"],
  "GMP 실사 대응": ["국내 GMP 실사", "해외 GMP 실사 (FDA/EMA)", "GMP 문서 정비", "기타"],
  "변경허가/변경신고": ["제조소 변경", "원료약 변경", "규격 변경", "효능효과 변경", "포장/표시 변경", "기타"],
  "인허가 컨설팅": ["인허가 전략 수립", "규제 동향 분석", "사전상담(Pre-submission)", "대면자문", "기타"],
};

// RA/인허가 - 의료기기 등 세부 항목
const raDeviceTaskDetailOptions: Record<string, string[]> = {
  "국내 인허가 (MFDS)": ["제조허가/인증/신고", "기술문서 심사", "허가 변경", "허가 갱신", "수입품목 허가", "기타"],
  "해외 인허가": ["FDA 510(k)/PMA/De Novo", "PMDA 신청", "기타 국가 허가", "기타"],
  "기술문서 작성": ["안전성·성능 시험자료", "생물학적 안전성 자료", "전기·기계적 안전성 자료", "소프트웨어 검증자료", "기타"],
  "임상시험 지원": ["임상시험계획서 작성", "임상시험 승인(IDE/IND)", "임상시험 결과보고서", "기타"],
  "GMP 실사 대응": ["국내 GMP 실사", "해외 GMP 실사", "KGMP 문서 정비", "기타"],
  "인증 지원": ["ISO 13485", "IEC 62304", "IEC 60601", "ISO 14971", "MDR", "MDSAP", "기타"],
  "인허가 컨설팅": ["등급 분류 자문", "인허가 전략 수립", "규제 동향 분석", "사전상담", "기타"],
};

// 기타 서비스 유형별 업무 체크박스
const generalTaskOptions = [
  "국내인허가", "해외인허가", "ICC", "GMP", "CE", "ISO", "MDSAP", "기타", "개발문서 준비",
];

const phaseOptions = [
  { value: "initial", label: "최초" },
  { value: "change", label: "변경" },
  { value: "extension", label: "연장" },
  { value: "renewal", label: "갱신" },
];

// RA 구분별 단계 옵션
const getRaPhaseOptions = (category: string) => {
  if (category === "pharmaceutical" || category === "cosmetics" || category === "health-food") {
    return [
      { value: "initial", label: "최초" },
      { value: "change", label: "변경" },
      { value: "renewal", label: "갱신" },
    ];
  }
  return phaseOptions; // 의료기기 등 기본: 최초/변경/연장/갱신
};

// RA 의약품 유형
const raDrugTypeOptions = [
  { value: "new-drug", label: "신약" },
  { value: "generic", label: "제네릭" },
  { value: "improved", label: "개량신약" },
];

// 위탁업무별 세부 항목
const taskDetailOptions: Record<string, string[]> = {
  "IRB": ["초기 IRB 제출", "IRB 변경보고", "IRB 연차보고", "IRB 종료보고", "IRB Reporting"],
  "모니터링": ["Site Feasibility", "Pre-study Visit", "SIV(Site Initiation Visit)", "정기 모니터링", "COV(Close-out Visit)", "Remote Monitoring"],
  "DM(데이터관리)": ["DMP", "Data Entry", "Query Management", "DB Lock", "Coding(MedDRA/WHODrug)"],
  "STAT(통계분석)": ["SAP 작성", "중간분석", "최종 통계분석", "DSMB 지원"],
  "MW": ["Protocol 작성", "ICF 작성", "CRF 작성", "CSR 작성", "IB 작성"],
  "EDC 구축/운영": ["EDC 시스템 선정", "EDC 구축", "EDC 운영/유지보수", "IWRS/RTSM"],
  "Regulatory Affairs": ["IND 신청", "IND 변경 신청", "IND 보완 대응", "NDA 신청", "NDA 보완 대응", "FDA 대응"],
  "Safety/PV(약물감시)": ["SAE Reporting", "SUSAR 보고", "DSUR 작성", "Safety DB 관리"],
  "Quality Management": ["Audit 지원(Auditee)", "Audit 수행(Auditor)", "QC", "Inspection 대응"],
};

// 2026-12-09 세분화. 인쇄물 몇백만 원부터 임상 수십억 원까지 한 목록에서
// 고르므로 아래쪽을 촘촘히 둔다. 예전 의뢰의 값(「1억원 ~ 5억원」 등)은
// 글자 그대로 저장돼 있어 그대로 보인다.
const budgetOptions = [
  "500만원 미만", "500만원 ~ 1천만원", "1천만원 ~ 3천만원", "3천만원 ~ 5천만원",
  "5천만원 ~ 1억원", "1억원 ~ 3억원", "3억원 ~ 5억원", "5억원 ~ 10억원",
  "10억원 ~ 30억원", "30억원 이상", "협의 필요",
];

const priorityOptions = [
  { value: "low", label: "낮음" },
  { value: "normal", label: "보통" },
  { value: "high", label: "높음" },
  { value: "urgent", label: "긴급" },
];

export default function NewRequestPage() {
  return (
    <Suspense>
      <NewRequestForm />
    </Suspense>
  );
}

function NewRequestForm() {
  const { user, switchRole } = useAuth();
  const [switching, setSwitching] = useState(false);

  // 이해상충: 우리 회사가 파트너사로 등록한 분야의 의뢰는 못 올린다.
  // 회사 기준(멤버 전체 합집합)이라 서버에 묻는다. 서버 트리거가 최종
  // 문지기고, 여기서는 애초에 못 고르게 해서 헛수고를 막는다.
  const [blockedTypes, setBlockedTypes] = useState<string[]>([]);
  useEffect(() => {
    if (!user?.companyId) return;
    getCompanyPartnerCategories(user.companyId)
      .then((cats) => setBlockedTypes(cats.map((c) => CATEGORY_TO_TYPE[c]).filter(Boolean)))
      .catch(() => setBlockedTypes([]));
  }, [user?.companyId]);
  const router = useRouter();
  const searchParams = useSearchParams();
  const [step, setStep] = useState(1);

  // Step 1
  const [serviceType, setServiceType] = useState("");
  // Step 2
  const [projectName, setProjectName] = useState("");
  const [productCategory, setProductCategory] = useState("");
  const [tasks, setTasks] = useState<string[]>([]);
  const [phase, setPhase] = useState("");
  // CRO 추가 정보
  const [indication, setIndication] = useState("");
  const [trialPhase, setTrialPhase] = useState("");
  const [subjectCount, setSubjectCount] = useState("");
  const [siteCount, setSiteCount] = useState({ capital: "", local: "" });
  const [enrollmentPeriod, setEnrollmentPeriod] = useState("");
  const [treatmentPeriod, setTreatmentPeriod] = useState("");
  const [trialPurpose, setTrialPurpose] = useState("");
  const [crfType, setCrfType] = useState("eCRF");
  const [crfPages, setCrfPages] = useState("");
  // CMO/CDMO 추가 정보
  const [cmoCategory, setCmoCategory] = useState("");
  const [cmoPhase, setCmoPhase] = useState("");
  const [formulation, setFormulation] = useState("");
  const [batchCount, setBatchCount] = useState("");
  const [productionVolume, setProductionVolume] = useState("");
  const [gmpRequirements, setGmpRequirements] = useState<string[]>([]);
  // SMO 추가 정보
  const [smoIndication, setSmoIndication] = useState("");
  const [smoTrialPhase, setSmoTrialPhase] = useState("");
  const [smoSiteCount, setSmoSiteCount] = useState({ capital: "", local: "" });
  const [siteTypes, setSiteTypes] = useState<string[]>([]);
  const [smoSubjectCount, setSmoSubjectCount] = useState("");
  const [smoEnrollmentPeriod, setSmoEnrollmentPeriod] = useState("");
  const [crcCount, setCrcCount] = useState("");
  // 기업보험 추가 정보
  const [insKind, setInsKind] = useState("");
  const [insTargetScale, setInsTargetScale] = useState("");   // 임상시험 보험이 아닐 때의 보험 내용
  const [insIndication, setInsIndication] = useState("");
  const [insTrialPhase, setInsTrialPhase] = useState("");
  const [insSubjectCount, setInsSubjectCount] = useState("");
  const [insSiteNames, setInsSiteNames] = useState("");
  const [insurancePeriod, setInsurancePeriod] = useState("");
  const [subjectType, setSubjectType] = useState("");
  const [compensationPerPerson, setCompensationPerPerson] = useState("");
  const [compensationTotal, setCompensationTotal] = useState("");
  const [preferredInsurers, setPreferredInsurers] = useState<string[]>([]);
  const [insurerOther, setInsurerOther] = useState("");   // "기타"를 고른 경우 직접 적는 보험사

  // 저장·요약에 쓰는 선호 보험사 문구. "기타"는 적어 넣은 이름으로 바꾼다.
  // 그대로 두면 파트너사가 "기타"만 보고 무엇을 원하는지 알 수 없다.
  const insurerLabel = () =>
    preferredInsurers
      .map((i) => (i === INSURER_OTHER ? insurerOther.trim() : i))
      .filter(Boolean)
      .join(", ");
  // 원료·첨가제 공급 추가 정보
  const [matKind, setMatKind] = useState("");
  const [matName, setMatName] = useState("");
  const [matGrade, setMatGrade] = useState("");
  const [matQty, setMatQty] = useState("");
  const [matDeliveryDate, setMatDeliveryDate] = useState("");
  const [matDocs, setMatDocs] = useState<string[]>([]);
  const [insContractorType, setInsContractorType] = useState("");
  const [insContractorId, setInsContractorId] = useState("");
  // RA 추가 정보
  const [raProductInfo, setRaProductInfo] = useState("");
  const [raDeviceGrade, setRaDeviceGrade] = useState("");
  const [raDrugType, setRaDrugType] = useState("");
  // 소모품 공급 추가 정보
  const [supplyType, setSupplyType] = useState("");
  const [supplyQty, setSupplyQty] = useState("");
  const [supplyDeliveryDate, setSupplyDeliveryDate] = useState("");
  const [supplyDeliveryMethod, setSupplyDeliveryMethod] = useState("");
  const [printClinicalCode, setPrintClinicalCode] = useState("");
  const [printSites, setPrintSites] = useState("");
  const [printItems, setPrintItems] = useState<string[]>([]);
  const [printDeliveryAddress, setPrintDeliveryAddress] = useState("");

  // 배송 장소 주소 검색 (카카오/다음 우편번호 서비스)
  const openAddressSearch = () => {
    type DaumPostcode = {
      Postcode: new (opts: {
        oncomplete: (data: { roadAddress: string; jibunAddress: string; address: string }) => void;
      }) => { open: () => void };
    };
    const w = window as unknown as { daum?: DaumPostcode };
    const run = () => {
      if (!w.daum) return;
      new w.daum.Postcode({
        oncomplete: (data) => {
          setPrintDeliveryAddress(data.roadAddress || data.address || data.jibunAddress);
        },
      }).open();
    };
    if (w.daum?.Postcode) { run(); return; }
    const script = document.createElement("script");
    script.src = "https://t1.kakaocdn.net/mapjsapi/bundle/postcode/prod/postcode.v2.js";
    script.onload = run;
    document.body.appendChild(script);
  };

  // 소모품 위탁업무: 인쇄물 제작 유형이 아니면 "인쇄물 제작" 항목 제외
  const supplyTasks =
    supplyType === "print"
      ? supplyTaskOptions
      : supplyTaskOptions.filter((t) => t !== "인쇄물 제작 (ICF/CRF/라벨/스티커 등)");

  // 마케팅 대행: 고른 유형들과 유형별 답
  const [mktTypes, setMktTypes] = useState<string[]>([]);
  const [mktAnswers, setMktAnswers] = useState<MarketingAnswers>({});
  // 마케팅은 위탁업무 체크박스를 따로 두지 않는다. 유형마다 묻는 「의뢰 범위」가
  // 곧 위탁업무다. 견적서 업무범위와 "위탁업무를 하나 이상" 검사가 tasks를
  // 보므로 거기에 그대로 옮겨 둔다.
  useEffect(() => {
    if (serviceType === "marketing") setTasks(marketingTasks(mktTypes, mktAnswers));
  }, [serviceType, mktTypes, mktAnswers]);
  // Step 3
  const [budget, setBudget] = useState("");
  const [priority, setPriority] = useState("normal");
  const [startDate, setStartDate] = useState("");
  // 첨부파일(55단계). 새로 고른 파일이면 file이 있고, 수정 화면에서 불러온
  // 기존 파일이면 이름만 있다. 매칭 확정 전에는 아무도 열 수 없다.
  const [attachment, setAttachment] = useState<{ name: string; file?: File } | null>(null);
  const [hadAttachment, setHadAttachment] = useState(false);
  const pickAttachment = (file: File | undefined) => {
    if (!file) return;
    const err = validateRequestAttachment(file);
    if (err) { toast(err); return; }
    setAttachment({ name: file.name, file });
  };
  // 파트너사 화면 미리보기와 제출 전 확인(비공개 매칭).
  const [showPreview, setShowPreview] = useState(false);
  const [identityChecked, setIdentityChecked] = useState(false);
  const [additionalNotes, setAdditionalNotes] = useState("");
  const [monitoringCount, setMonitoringCount] = useState("");
  const [taskDetails, setTaskDetails] = useState<Record<string, string[]>>({});
  const [editRequestId, setEditRequestId] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showDraftModal, setShowDraftModal] = useState(false);
  const [pendingDraft, setPendingDraft] = useState<string | null>(null);

  const DRAFT_KEY = "sonjobda_request_draft";

  // 임시저장 데이터 구조
  const getDraftData = useCallback(() => ({
    step, serviceType, projectName, productCategory, tasks, phase, trialPurpose,
    indication, trialPhase, subjectCount, siteCount, enrollmentPeriod, treatmentPeriod, crfType, crfPages,
    cmoCategory, cmoPhase, formulation, batchCount, productionVolume, gmpRequirements,
    smoIndication, smoTrialPhase, smoSiteCount, siteTypes, smoSubjectCount, smoEnrollmentPeriod, crcCount,
    insKind, insTargetScale, insurerOther,
    insIndication, insTrialPhase, insSubjectCount, insSiteNames, insurancePeriod, subjectType, compensationPerPerson, compensationTotal, preferredInsurers, insContractorType, insContractorId,
    matKind, matName, matGrade, matQty, matDeliveryDate, matDocs,
    raProductInfo, raDeviceGrade, raDrugType,
    supplyType, supplyQty, supplyDeliveryDate, supplyDeliveryMethod, printClinicalCode, printSites, printItems, printDeliveryAddress,
    mktTypes, mktAnswers,
    monitoringCount, budget, priority, startDate, additionalNotes, taskDetails,
  }), [step, serviceType, projectName, productCategory, tasks, phase, trialPurpose, raProductInfo, raDeviceGrade, monitoringCount,
    indication, trialPhase, subjectCount, siteCount, enrollmentPeriod, treatmentPeriod, crfType, crfPages,
    cmoCategory, cmoPhase, formulation, batchCount, productionVolume, gmpRequirements,
    smoIndication, smoTrialPhase, smoSiteCount, siteTypes, smoSubjectCount, smoEnrollmentPeriod, crcCount,
    insKind, insTargetScale, insurerOther,
    insIndication, insTrialPhase, insSubjectCount, insSiteNames, insurancePeriod, subjectType, compensationPerPerson, compensationTotal, preferredInsurers, insContractorType, insContractorId,
    matKind, matName, matGrade, matQty, matDeliveryDate, matDocs,
    supplyType, supplyQty, supplyDeliveryDate, supplyDeliveryMethod, printClinicalCode, printSites, printItems, printDeliveryAddress,
    mktTypes, mktAnswers,
    budget, priority, startDate, additionalNotes, taskDetails]);

  const saveDraft = () => {
    if (!projectName.trim()) {
      toast("프로젝트명을 입력해야 임시저장할 수 있습니다.");
      return;
    }
    localStorage.setItem(DRAFT_KEY, JSON.stringify(getDraftData()));
    toast("임시저장되었습니다.");
  };

  const clearDraft = () => {
    localStorage.removeItem(DRAFT_KEY);
  };

  // 폼 데이터 일괄 세팅 헬퍼
  const applyFormData = (data: Record<string, unknown>) => {
    if (data.step) setStep(data.step as number);
    setServiceType((data.serviceType as string) || "");
    setProjectName((data.projectName as string) || "");
    setProductCategory((data.productCategory as string) || "");
    setTasks((data.tasks as string[]) || []);
    setPhase((data.phase as string) || "");
    setTrialPurpose((data.trialPurpose as string) || "");
    // CRO
    setIndication((data.indication as string) || "");
    setTrialPhase((data.trialPhase as string) || "");
    setSubjectCount((data.subjectCount as string) || "");
    setSiteCount((data.siteCount as { capital: string; local: string }) || { capital: "", local: "" });
    setEnrollmentPeriod((data.enrollmentPeriod as string) || "");
    setTreatmentPeriod((data.treatmentPeriod as string) || "");
    setCrfType((data.crfType as string) || "eCRF");
    setCrfPages((data.crfPages as string) || "");
    // CMO/CDMO
    setCmoCategory((data.cmoCategory as string) || "");
    setCmoPhase((data.cmoPhase as string) || "");
    setFormulation((data.formulation as string) || "");
    setBatchCount((data.batchCount as string) || "");
    setProductionVolume((data.productionVolume as string) || "");
    setGmpRequirements((data.gmpRequirements as string[]) || []);
    // SMO
    setSmoIndication((data.smoIndication as string) || "");
    setSmoTrialPhase((data.smoTrialPhase as string) || "");
    setSmoSiteCount((data.smoSiteCount as { capital: string; local: string }) || { capital: "", local: "" });
    setSiteTypes((data.siteTypes as string[]) || []);
    setSmoSubjectCount((data.smoSubjectCount as string) || "");
    setSmoEnrollmentPeriod((data.smoEnrollmentPeriod as string) || "");
    setCrcCount((data.crcCount as string) || "");
    // 보험
    setInsIndication((data.insIndication as string) || "");
    setInsTrialPhase((data.insTrialPhase as string) || "");
    setInsSubjectCount((data.insSubjectCount as string) || "");
    setInsSiteNames((data.insSiteNames as string) || "");
    setInsurancePeriod((data.insurancePeriod as string) || "");
    setSubjectType((data.subjectType as string) || "");
    setCompensationPerPerson((data.compensationPerPerson as string) || "");
    setCompensationTotal((data.compensationTotal as string) || "");
    setPreferredInsurers((data.preferredInsurers as string[]) || []);
    setInsurerOther((data.insurerOther as string) || "");
    setInsKind((data.insKind as string) || "");
    setInsTargetScale((data.insTargetScale as string) || "");
    setMatKind((data.matKind as string) || "");
    setMatName((data.matName as string) || "");
    setMatGrade((data.matGrade as string) || "");
    setMatQty((data.matQty as string) || "");
    setMatDeliveryDate((data.matDeliveryDate as string) || "");
    setMatDocs((data.matDocs as string[]) || []);
    setInsContractorType((data.insContractorType as string) || "");
    setInsContractorId((data.insContractorId as string) || "");
    // Step 3
    setBudget((data.budget as string) || "");
    setPriority((data.priority as string) || "normal");
    setStartDate((data.startDate as string) || "");
    setRaProductInfo((data.raProductInfo as string) || "");
    setRaDeviceGrade((data.raDeviceGrade as string) || "");
    setRaDrugType((data.raDrugType as string) || "");
    // 소모품
    setSupplyType((data.supplyType as string) || "");
    setSupplyQty((data.supplyQty as string) || "");
    setSupplyDeliveryDate((data.supplyDeliveryDate as string) || "");
    setSupplyDeliveryMethod((data.supplyDeliveryMethod as string) || "");
    setPrintClinicalCode((data.printClinicalCode as string) || "");
    setPrintSites((data.printSites as string) || "");
    setPrintItems((data.printItems as string[]) || []);
    setPrintDeliveryAddress((data.printDeliveryAddress as string) || "");
    // 마케팅. 2026-11 개편 전 의뢰서는 mktType 하나만 문자열로 들고 있다.
    // 지금도 고를 수 있는 유형이면 그대로 살리고, 없어진 유형(CSO 등)은 비운다 —
    // 고칠 때 새 유형을 다시 고르게 된다.
    const savedTypes = Array.isArray(data.mktTypes)
      ? (data.mktTypes as string[])
      : data.mktType ? [String(data.mktType)] : [];
    setMktTypes(savedTypes.filter((k) => MARKETING_TYPES.some((t) => t.key === k)));
    setMktAnswers((data.mktAnswers as MarketingAnswers) || {});
    setMonitoringCount((data.monitoringCount as string) || "");
    setAdditionalNotes((data.additionalNotes as string) || "");
    setTaskDetails((data.taskDetails as Record<string, string[]>) || {});
  };

  // 페이지 진입 시 수정 모드 또는 임시저장 데이터 불러오기.
  // 수정할 의뢰는 /request/new?edit=<id> 로 넘어온다.
  useEffect(() => {
    const editId = searchParams.get("edit");

    // 홈 카테고리 카드가 ?category=CRO 로 보낸다. 지금까지 아무도 읽지
    // 않아서, 골라서 들어와도 서비스 유형이 비어 있었다.
    const fromHome = searchParams.get("category");
    if (!editId && fromHome) {
      const id = CATEGORY_TO_TYPE[fromHome];
      if (id) setServiceType(id);
    }

    if (!editId) {
      const stored = localStorage.getItem(DRAFT_KEY);
      if (stored) {
        setPendingDraft(stored);
        setShowDraftModal(true);
      }
      return;
    }

    let alive = true;
    getRequest(editId).then((req) => {
      if (!alive || !req) return;
      setEditRequestId(editId);
      if (req.formData) {
        // 저장된 폼 데이터로 모든 필드 복원. 매칭 후 공개 칸은 따로 저장돼
        // 있어 합친다(54단계).
        const formData = req.formData;
        getRequestPrivate(editId).then((p) => {
          if (!alive) return;
          applyFormData({ ...formData, ...(p?.data ?? {}), step: 2 });
          if (p?.attachmentName) { setAttachment({ name: p.attachmentName }); setHadAttachment(true); }
        });
        applyFormData(formData);
      } else {
        // 폼 데이터가 없는 경우 description에서 파싱 (하위 호환)
        const categoryMap: Record<string, string> = {
          "CRO": "cro", "CMO/CDMO": "cmo-cdmo", "SMO": "smo", "RA/인허가": "ra", "기업보험": "insurance", "소모품 공급": "supply", "원료·첨가제 공급": "material", "마케팅 대행": "marketing",
        };
        setServiceType(categoryMap[req.category] || "");
        setProjectName(req.title || "");
        setBudget(req.budget || "");
        setStartDate(req.deadline || "");
      }
      setStep(2); // 2단계부터 수정
    });
    return () => { alive = false; };
  }, [searchParams]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    pickAttachment(file);
    e.target.value = "";
  };

  const toggleTask = (task: string) => {
    setTasks((prev) => prev.includes(task) ? prev.filter((t) => t !== task) : [...prev, task]);
  };

  const toggleDetail = (taskKey: string, detail: string) => {
    setTaskDetails((prev) => {
      const current = prev[taskKey] || [];
      return { ...prev, [taskKey]: current.includes(detail) ? current.filter((d) => d !== detail) : [...current, detail] };
    });
  };

  const toggleAllDetails = (taskKey: string) => {
    const options = ({ ...taskDetailOptions, ...cmoTaskDetailOptions, ...smoTaskDetailOptions, ...(productCategory === "pharmaceutical" ? raPharmTaskDetailOptions : raDeviceTaskDetailOptions) })[taskKey] || [];
    const current = taskDetails[taskKey] || [];
    const allSelected = options.length > 0 && options.every((o) => current.includes(o));
    setTaskDetails((prev) => ({ ...prev, [taskKey]: allSelected ? [] : [...options] }));
  };

  const getValidationError = (): string | null => {
    if (step === 1) {
      if (!serviceType) return "서비스 유형을 선택해주세요.";
    }
    if (step === 2) {
      if (projectName.trim().length < 5) return "프로젝트명을 5자 이상 입력해주세요.";
      if (["cro", "smo"].includes(serviceType) && !trialPurpose.trim()) return "임상시험 목적을 입력해주세요.";
      if (serviceType === "cmo-cdmo" && !trialPurpose.trim()) return "의뢰 목적을 입력해주세요.";
      if (serviceType === "cro") {
        if (!productCategory) return "구분을 선택해주세요.";
        if (!indication.trim()) return "적응증 *을 입력해주세요.";
        if (!trialPhase) return "임상시험 단계를 선택해주세요.";
        if (!subjectCount.trim()) return "시험 대상자 수를 입력해주세요.";
        if (!siteCount.capital.trim() && !siteCount.local.trim()) return "실시기관 수를 입력해주세요. (수도권 또는 지방)";
        if (!enrollmentPeriod.trim()) return "대상자 등록 기간을 입력해주세요.";
        if (!treatmentPeriod.trim()) return "치료 및 추적관찰 기간을 입력해주세요.";
      } else if (serviceType === "cmo-cdmo") {
        if (!cmoCategory) return "구분을 선택해주세요.";
        if (!cmoPhase) return "생산 단계를 선택해주세요.";
        if (!formulation) return "제형을 선택해주세요.";
      } else if (serviceType === "smo") {
        if (!productCategory) return "구분을 선택해주세요.";
        if (!smoIndication.trim()) return "적응증을 입력해주세요.";
        if (!smoTrialPhase) return "임상시험 단계를 선택해주세요.";
        if (!smoSiteCount.capital.trim() && !smoSiteCount.local.trim()) return "실시기관 수를 입력해주세요.";
        if (!smoSubjectCount.trim()) return "목표 대상자 수를 입력해주세요.";
        if (!smoEnrollmentPeriod.trim()) return "예상 등록 기간을 입력해주세요.";
      } else if (serviceType === "insurance") {
        if (!insKind) return "보험 종류를 선택해주세요.";
        // 임상시험 보험만의 항목은 그 종류를 골랐을 때만 묻는다.
        // 책임보험을 드는 회사에 피험자 수를 물을 수는 없다.
        if (insKind === "clinical") {
          if (!productCategory) return "구분을 선택해주세요.";
          if (!insTrialPhase) return "임상시험 단계를 선택해주세요.";
          if (!insIndication.trim()) return "적응증을 입력해주세요.";
          if (!insSubjectCount.trim()) return "시험 대상자 수를 입력해주세요.";
          if (!insSiteNames.trim()) return "실시기관명을 입력해주세요.";
          if (!subjectType) return "대상자 유형을 선택해주세요.";
        } else {
          if (!insTargetScale.trim()) return "보험 내용을 입력해주세요.";
        }
        if (!insurancePeriod.trim()) return "예상 보험 기간을 입력해주세요.";
        if (!insContractorType) return "계약자 유형을 선택해주세요.";
        if (insContractorType === "corporation" && !insContractorId.trim()) return "사업자등록번호를 입력해주세요.";
      } else if (serviceType === "material") {
        if (!matKind) return "원료 구분을 선택해주세요.";
        if (!matName.trim()) return "원료명(성분명)을 입력해주세요.";
        if (!matQty.trim()) return "필요 수량을 입력해주세요.";
      } else if (serviceType === "ra") {
        if (!productCategory) return "구분을 선택해주세요.";
        if (productCategory === "medical-device" && !raDeviceGrade) return "등급을 선택해주세요.";
        if (productCategory === "pharmaceutical" && !raDrugType) return "의약품 유형을 선택해주세요.";
        if (!phase) return "단계를 선택해주세요.";
        if (!raProductInfo.trim()) return "제품 정보를 입력해주세요.";
      } else if (serviceType === "supply") {
        if (!supplyType) return "공급 유형을 선택해주세요.";
        if (!supplyQty.trim()) return "납품 수량을 입력해주세요.";
      } else if (serviceType === "marketing") {
        const err = validateMarketing(mktTypes, mktAnswers);
        if (err) return err;
      } else {
        if (!productCategory) return "구분을 선택해주세요.";
        if (!phase) return "단계를 선택해주세요.";
      }
      if (serviceType !== "insurance" && tasks.length === 0) return "위탁업무를 하나 이상 선택해주세요.";
    }
    if (step === 3) {
      if (serviceType !== "insurance" && !budget) return "예산 범위를 선택해주세요.";
      if (!priority) return "우선순위를 선택해주세요.";
      if (!startDate) return "희망 업무 시작일을 선택해주세요.";
      if (serviceType === "insurance" && insKind === "clinical" && !attachment) return "임상시험 보험은 임상시험계획서 및 동의서 첨부가 필수입니다.";
    }
    return null;
  };

  const handleNext = () => {
    const error = getValidationError();
    if (error) {
      toast(error);
      return;
    }
    setStep(step + 1);
  };

  // 의뢰서 본문 줄. 제출과 미리보기가 같은 것을 쓴다 — 미리보기가 실제와
  // 달라지면 미리보기를 둔 의미가 없다.
  const buildLines = (): string[] => [
        serviceType === "cmo-cdmo"
          ? `구분: ${cmoCategoryOptions.find((c) => c.value === cmoCategory)?.label || "-"}`
          : serviceType === "marketing"
          ? `마케팅 유형: ${mktTypes.map(marketingTypeLabel).join(", ") || "-"}`
          : serviceType === "supply"
          ? `공급 유형: ${supplyTypeOptions.find((o) => o.value === supplyType)?.label || "-"}`
          : `구분: ${categoryOptions.find((c) => c.value === productCategory)?.label || "-"}`,
        trialPurpose ? `${serviceType === "cmo-cdmo" ? "의뢰 목적" : "임상시험 목적"}: ${trialPurpose}` : "",
        tasks.length > 0 ? `위탁업무: ${tasks.join(", ")}` : "",
        ...tasks.filter((t) => (taskDetails[t] || []).length > 0).map((t) => `  - ${t} 세부: ${taskDetails[t].join(", ")}`),
        ...(serviceType === "cro" ? [
          phase ? `단계: ${phaseOptions.find((p) => p.value === phase)?.label}` : "",
          indication ? `적응증: ${indication}` : "",
          trialPhase ? `임상단계: ${trialPhase}` : "",
          subjectCount ? `대상자 수: ${subjectCount}명` : "",
          (siteCount.capital || siteCount.local) ? `실시기관: 수도권 ${siteCount.capital || 0} / 지방 ${siteCount.local || 0}` : "",
          enrollmentPeriod ? `등록기간: ${enrollmentPeriod}개월` : "",
          treatmentPeriod ? `치료/추적관찰: ${treatmentPeriod}개월` : "",
          `CRF: ${crfType} / ${crfPages || "-"}페이지`,
        ] : serviceType === "cmo-cdmo" ? [
          cmoPhase ? `생산단계: ${cmoPhaseOptions.find((p) => p.value === cmoPhase)?.label}` : "",
          formulation ? `제형: ${formulationOptions.find((f) => f.value === formulation)?.label}` : "",
          batchCount ? `Batch 수: ${batchCount}회` : "",
          productionVolume ? `생산 규모: ${productionVolume}` : "",
          gmpRequirements.length > 0 ? `GMP: ${gmpRequirements.join(", ")}` : "",
        ] : serviceType === "insurance" ? [
          insKind ? `보험 종류: ${insuranceKindOptions.find((o) => o.value === insKind)?.label}` : "",
          insTargetScale ? `내용: ${insTargetScale}` : "",
          insTrialPhase ? `임상단계: ${insTrialPhase}` : "",
          insIndication ? `적응증: ${insIndication}` : "",
          insSubjectCount ? `대상자 수: ${insSubjectCount}명` : "",
          subjectType ? `대상자 유형: ${subjectTypeOptions.find((o) => o.value === subjectType)?.label}` : "",
          insSiteNames ? `실시기관명: ${insSiteNames}` : "",
          insurancePeriod ? `예상 보험 기간: ${insurancePeriod}개월` : "",
          compensationPerPerson ? `보상한도(1인당): ${compensationPerPerson}` : "",
          compensationTotal ? `보상한도(총): ${compensationTotal}` : "",
          insContractorType ? `계약자: ${insContractorType === "individual" ? "개인" : "법인"}` : "",
          insContractorId ? `${insContractorType === "individual" ? "주민등록번호" : "사업자등록번호"}: ${insContractorId}` : "",
          preferredInsurers.length > 0 ? `선호 보험사: ${insurerLabel()}` : "",
        ] : serviceType === "material" ? [
          matKind ? `원료 구분: ${materialKindOptions.find((o) => o.value === matKind)?.label}` : "",
          matName ? `원료명: ${matName}` : "",
          matGrade ? `등급: ${materialGradeOptions.find((o) => o.value === matGrade)?.label}` : "",
          matQty ? `필요 수량: ${matQty}` : "",
          matDeliveryDate ? `납품 희망일: ${matDeliveryDate}` : "",
          matDocs.length > 0 ? `필요 서류: ${matDocs.join(", ")}` : "",
        ] : serviceType === "smo" ? [
          smoIndication ? `적응증: ${smoIndication}` : "",
          smoTrialPhase ? `임상단계: ${smoTrialPhase}` : "",
          (smoSiteCount.capital || smoSiteCount.local) ? `실시기관: 수도권 ${smoSiteCount.capital || 0} / 지방 ${smoSiteCount.local || 0}` : "",
          siteTypes.length > 0 ? `기관유형: ${siteTypes.map((v) => siteTypeOptions.find((o) => o.value === v)?.label).join(", ")}` : "",
          smoSubjectCount ? `목표 대상자: ${smoSubjectCount}명` : "",
          smoEnrollmentPeriod ? `등록기간: ${smoEnrollmentPeriod}개월` : "",
          crcCount ? `CRC 인원: ${crcCount}명` : "",
        ] : serviceType === "ra" ? [
          raDeviceGrade ? `의료기기 등급: ${raDeviceGrade}` : "",
          raDrugType ? `의약품 유형: ${raDrugTypeOptions.find((o) => o.value === raDrugType)?.label}` : "",
          phase ? `단계: ${phaseOptions.find((p) => p.value === phase)?.label}` : "",
          raProductInfo ? `제품 정보: ${raProductInfo}` : "",
        ] : serviceType === "supply" ? [
          supplyType ? `공급 유형: ${supplyTypeOptions.find((o) => o.value === supplyType)?.label}` : "",
          supplyQty ? `납품 수량: ${supplyQty}` : "",
          supplyDeliveryDate ? `납품 희망일: ${supplyDeliveryDate}` : "",
          supplyDeliveryMethod ? `납품 방식: ${supplyDeliveryOptions.find((o) => o.value === supplyDeliveryMethod)?.label}` : "",
          printClinicalCode ? `임상코드번호: ${printClinicalCode}` : "",
          printSites ? `해당 기관: ${printSites}` : "",
          printItems.length > 0 ? `인쇄 품목: ${printItems.join(", ")}` : "",
          printDeliveryAddress ? `배송 장소: ${printDeliveryAddress}` : "",
        ] : serviceType === "marketing" ? [
          // 유형 이름은 첫 줄에 이미 나갔다. 여기서는 유형별 답만 묶어 적는다.
          ...marketingDescriptionLines(mktTypes, mktAnswers),
        ] : [
          phase ? `단계: ${phaseOptions.find((p) => p.value === phase)?.label}` : "",
        ]),
        `예산: ${budget}`,
        `우선순위: ${priorityOptions.find((p) => p.value === priority)?.label}`,
        `희망 업무 시작일: ${startDate}`,
        monitoringCount ? `기관당 예측 모니터링 횟수: ${monitoringCount}회` : "",
        additionalNotes ? `추가 요구사항: ${additionalNotes}` : "",
  ].filter(Boolean) as string[];

  // 제목과 공개되는 본문에서 회사가 드러날 수 있는 부분. 기업보험의
  // 사업자등록번호는 일부러 공개하는 칸이라 빼고 본다.
  const identityRisks = () => {
    const { publicLines } = splitPrivateLines(buildLines());
    const text = [projectName, ...publicLines.filter((l) => !l.startsWith("사업자등록번호:"))].join("\n");
    return findIdentityRisks(text, user?.company);
  };

  const handleSubmit = async () => {
    if (!user || isSubmitting) return;
    if (!identityChecked) {
      toast("회사를 알 수 있는 정보가 없는지 확인하고 체크해주세요.");
      return;
    }
    const categoryMap: Record<string, string> = {
      cro: "CRO", "cmo-cdmo": "CMO/CDMO", smo: "SMO", ra: "RA/인허가", insurance: "기업보험", supply: "소모품 공급", material: "원료·첨가제 공급", marketing: "마케팅 대행",
    };
    // 의뢰 고유번호(RQ-)는 DB 시퀀스가 붙인다. 예전처럼 기존 최대값+1로
    // 만들면 두 회사가 동시에 제출할 때 같은 번호가 나온다.
    const { publicLines, privateLines } = splitPrivateLines(buildLines());
    const { publicData, privateData } = splitPrivateData(getDraftData());
    const payload = {
      title: projectName,
      category: categoryMap[serviceType] || serviceType,
      description: publicLines.join("\n"),
      budget,
      deadline: startDate,
      formData: publicData,
    };

    const confirmMessage = editRequestId
      ? "수정된 견적 요청을 제출하시겠습니까?"
      : "최종 견적을 제출하시겠습니까?\n파트너사가 견적을 확인한 이후에는 회수 및 수정이 불가능합니다.";
    if (!await confirmDialog(confirmMessage)) return;

    setIsSubmitting(true);
    try {
      let savedId = editRequestId;
      if (editRequestId) {
        await updateRequest(editRequestId, payload);
      } else {
        savedId = (await createRequest(payload, user.companyId, user.id)).id;
      }
      // 매칭 확정 후 공개 칸(54단계). requests와 따로 저장한다. 실패해도 의뢰는
      // 이미 올라갔고 그 칸이 파트너사에게 새지는 않는다 — 다시 적게 알린다.
      if (savedId) {
        try { await saveRequestPrivate(savedId, privateData, privateLines); }
        catch { toast("일부 정보(매칭 후 공개 항목)를 저장하지 못했습니다. 의뢰 수정에서 다시 입력해주세요."); }
        // 첨부: 새 파일이면 올리고, 수정 중에 지웠으면 뗀다.
        try {
          if (attachment?.file) await uploadRequestAttachment(user.companyId, savedId, attachment.file);
          else if (!attachment && hadAttachment) await removeRequestAttachment(user.companyId, savedId);
        } catch (e) {
          toast(e instanceof Error ? `${e.message} 의뢰 수정에서 다시 첨부해주세요.` : "첨부파일을 저장하지 못했습니다. 의뢰 수정에서 다시 첨부해주세요.");
        }
      }
      clearDraft();
      toast(editRequestId ? "견적 요청이 수정되었습니다." : "견적요청이 제출되었습니다.");
      router.push("/dashboard/client");
    } catch (err) {
      toast(userMessage(err, "제출하지 못했습니다.", "견적 요청 제출"));
    } finally {
      setIsSubmitting(false);
    }
  };

  const stepLabels = [
    { num: 1, title: "서비스 유형", sub: "서비스 종류 선택" },
    { num: 2, title: "프로젝트 정보", sub: "프로젝트 상세 정보" },
    { num: 3, title: "요구사항", sub: "세부 요구사항" },
    { num: 4, title: "검토", sub: "최종 확인" },
  ];

  // 승인되지 않은 회원은 의뢰를 등록할 수 없다. 데이터베이스가 막고 있지만
  // 화면은 열려 있어서, 제한된 회원이 네 단계를 다 채우고 제출을 누른 뒤에야
  // 막혔다 — 그것도 "new row violates row-level security policy"라는 말로.
  // 시작하기 전에 알려 준다.
  // 파트너사로만 가입한 회원은 의뢰를 올릴 수 없다(운영정책 제3조 ①).
  // 전에는 메인 화면 분야 카드를 누르면 여기로 들어와 등록까지 됐는데, 올린
  // 뒤에는 볼 곳이 없었다 — 의뢰를 관리하는 화면은 의뢰사 모드에서만 열리고,
  // 파트너사 전용 회원은 의뢰사 모드로 바꿀 수 없다. 견적이 와도 몰랐다.
  // 데이터베이스도 같은 조건으로 막는다(49단계). 여기는 시작 전에 알려 주는 자리다.
  if (user && !user.roles?.includes("client")) {
    return (
      <div className="min-h-screen bg-muted py-20">
        <div className="mx-auto max-w-md px-4 text-center sm:px-6">
          <h1 className="text-2xl font-bold tracking-tight text-foreground">파트너사 회원은 의뢰를 등록할 수 없습니다</h1>
          <p className="mt-4 break-keep text-sm leading-relaxed text-foreground/70">
            의뢰 등록은 의뢰사 회원만 할 수 있습니다. 다른 회사에 일을 맡기시려면 문의하기로
            의뢰사 추가를 요청해 주세요. 운영자가 확인한 뒤 추가해 드립니다. 다만 파트너사로 등록하신
            분야의 의뢰는 이해상충 방지를 위해 추가 후에도 등록할 수 없습니다.
          </p>
          <div className="mt-7 flex flex-wrap items-center justify-center gap-2">
            <Link href="/dashboard/partner"
              className="rounded-lg bg-primary px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-primary-dark">
              받은의뢰관리로
            </Link>
            <Link href="/inquiry"
              className="rounded-lg border border-border bg-background px-5 py-2.5 text-sm font-medium text-foreground/70 transition-colors hover:bg-surface-subtle">
              문의하기
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // 의뢰사와 파트너사를 겸하는 회원이 파트너사 모드로 들어오면, 의뢰사 모드로
  // 바꿀지 먼저 묻는다. 그대로 두면 등록을 마치고 「견적요청관리」로 가는 순간
  // 파트너사 대시보드로 튕겨서 방금 올린 의뢰를 볼 수 없다.
  //
  // 말없이 바꾸지 않는다. 파트너사 일을 보던 사람이 모드가 바뀐 줄 모르고
  // 다니게 된다. 숨고도 「고객으로 전환하시겠습니까?」를 먼저 묻는다.
  if (user && user.roles?.includes("client") && user.activeRole === "partner") {
    return (
      <div className="min-h-screen bg-muted py-20">
        <div className="mx-auto max-w-md px-4 sm:px-6">
          <div className="rounded-2xl border border-border bg-white px-6 py-8 text-center shadow-sm">
            <h1 className="text-xl font-bold tracking-tight text-foreground">의뢰 등록하기</h1>
            <p className="mt-4 break-keep text-sm leading-relaxed text-foreground/70">
              의뢰 등록은 의뢰사 모드에서 이용할 수 있는 기능입니다.
              <br />
              의뢰사 모드로 전환하시겠습니까?
            </p>
            <button
              type="button"
              disabled={switching}
              onClick={async () => {
                setSwitching(true);
                await switchRole();
                setSwitching(false);
              }}
              className="mt-7 w-full rounded-lg bg-primary px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-primary-dark disabled:opacity-60"
            >
              {switching ? "전환하는 중…" : "의뢰사로 전환하기"}
            </button>
            <button
              type="button"
              onClick={() => router.push("/dashboard/partner")}
              className="mt-3 text-sm text-foreground/50 hover:text-foreground/70"
            >
              취소
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (user && user.status !== "approved") {
    const restricted = user.status === "restricted";
    return (
      <div className="min-h-screen bg-muted py-20">
        <div className="mx-auto max-w-md px-4 text-center sm:px-6">
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            {restricted ? "이용이 제한된 계정입니다" : user.status === "suspended" ? "이용이 정지된 계정입니다" : "승인 대기 중입니다"}
          </h1>
          <p className="mt-4 break-keep text-sm leading-relaxed text-foreground/70">
            {restricted || user.status === "suspended"
              ? "제한이 해제되기 전에는 의뢰를 등록할 수 없습니다. 알림에서 사유를 확인하시고, 조치를 마치신 뒤 그 알림에 답변을 남겨주세요."
              : "운영자 승인이 끝나면 의뢰를 등록하실 수 있습니다. 영업일 기준 1~2일이 걸립니다."}
          </p>
          <div className="mt-7 flex flex-wrap items-center justify-center gap-2">
            <Link href="/notifications"
              className="rounded-lg bg-primary px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-primary-dark">
              알림 확인하기
            </Link>
            <Link href="/dashboard"
              className="rounded-lg border border-border bg-background px-5 py-2.5 text-sm font-medium text-foreground/70 transition-colors hover:bg-surface-subtle">
              대시보드로
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-muted py-8">
      <div className="mx-auto max-w-3xl px-4 sm:px-6">
        {/* 헤더 */}
        <div className="flex items-center justify-between">
          <button onClick={() => { if (editRequestId && step <= 2) { router.push("/dashboard/client"); } else if (step > 1) { setStep(step - 1); } else { router.push("/dashboard/client"); } }}
            className="inline-flex h-11 min-w-[128px] items-center justify-center gap-2 rounded-lg bg-slate-700 px-5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-slate-900">
            <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" /></svg>
            {step === 1 || (editRequestId && step <= 2) ? "대시보드로" : "이전 단계"}
          </button>
          <div />
        </div>

        {/* 스텝 인디케이터 */}
        <div className="mt-8 flex justify-between">
          {stepLabels.map((s, i) => (
            <div key={s.num} className="relative flex flex-1 flex-col items-center px-1">
              {/* 연결선: 원의 세로 중심(top-5)에 맞춰 다음 스텝 중심까지. absolute라 원/라벨 정렬에 영향 없음 */}
              {i < stepLabels.length - 1 && (
                <div className={`absolute left-1/2 top-5 h-0.5 w-full ${step > s.num ? "bg-primary" : "bg-border"}`} />
              )}
              {/* 원 (연결선 위에 표시) */}
              <div className={`relative z-10 flex h-10 w-10 items-center justify-center rounded-full text-sm font-bold ${
                step >= s.num ? "bg-primary text-white" : "bg-muted text-foreground/50 border border-border"
              }`}>
                {step > s.num ? (
                  <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                ) : s.num}
              </div>
              {/* 라벨: 원과 같은 컨테이너(items-center)라 원 정중앙 아래에 중앙 정렬 */}
              <p className={`mt-2 text-center text-xs font-medium ${step >= s.num ? "text-primary" : "text-foreground/50"}`}>{s.title}</p>
              <p className="text-center text-[10px] text-foreground/50">{s.sub}</p>
            </div>
          ))}
        </div>

        {/* 폼 영역 */}
        <div className="mt-8 rounded-2xl border border-border bg-white p-6 sm:p-8">

          {/* Step 1: 서비스 유형 */}
          {step === 1 && (
            <div>
              <h2 className="text-lg font-bold text-foreground">서비스 유형 선택</h2>
              <p className="mt-1 text-sm text-foreground/50">필요한 서비스 유형을 선택해주세요</p>
              {blockedTypes.length >= serviceTypes.length ? (
                <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4">
                  <p className="text-sm font-semibold text-amber-800">등록할 수 있는 분야가 없습니다</p>
                  <p className="mt-1 text-xs leading-relaxed text-amber-700">
                    귀사가 모든 분야의 파트너사로 등록되어 있어, 이해상충 방지 규칙(서비스운영정책 제3조)에 따라
                    등록 가능한 의뢰 분야가 없습니다. 마이페이지에서 실제로 수행하지 않는 파트너사 유형을 해제하거나,
                    고객센터로 문의해 주세요.
                  </p>
                </div>
              ) : blockedTypes.length > 0 && (
                <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2.5 text-xs leading-relaxed text-amber-700">
                  귀사가 파트너사로 등록한 분야({blockedTypes.map((t) => serviceTypes.find((s) => s.id === t)?.label).join(", ")})의
                  의뢰는 이해상충 방지를 위해 등록할 수 없습니다. (서비스운영정책 제3조)
                </p>
              )}
              <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2">
                {serviceTypes.map((type) => {
                  const blocked = blockedTypes.includes(type.id);
                  return (
                  <button key={type.id} aria-disabled={blocked}
                    onClick={() => {
                      if (blocked) {
                        toast(`서비스운영정책 제3조 ⑤에 따라 등록할 수 없습니다.

귀사는 "${type.label}" 분야의 파트너사로 등록되어 있습니다. 파트너사가 같은 분야의 의뢰를 등록하면 경쟁 파트너사의 견적 내용을 열람할 수 있어 이해상충이 발생하므로, 이 분야의 의뢰 등록은 제한됩니다.

다른 분야의 의뢰는 등록하실 수 있습니다.`);
                        return;
                      }
                      setServiceType(type.id);
                    }}
                    className={`group flex items-start gap-3 rounded-xl border-2 p-4 text-left transition-all duration-150 ${
                      blocked ? "cursor-not-allowed border-border bg-muted/40 opacity-60"
                      : serviceType === type.id ? "border-primary bg-primary/5 shadow-md"
                      : "border-border hover:-translate-y-0.5 hover:border-primary hover:bg-primary/5 hover:shadow-lg"
                    }`}>
                    <div className={`mt-0.5 rounded-lg p-2 transition-colors ${serviceType === type.id ? "bg-primary/10 text-primary" : "bg-muted text-foreground/60"} ${blocked ? "" : "group-hover:bg-primary/10 group-hover:text-primary"}`}>
                      <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d={type.icon} /></svg>
                    </div>
                    <div>
                      <p className={`text-sm font-semibold text-foreground ${blocked ? "" : "group-hover:text-primary"}`}>{type.label}{blocked && <span className="ml-2 text-xs font-normal text-amber-600">등록 불가</span>}</p>
                      <p className="mt-0.5 break-keep text-xs text-foreground/50">{breakAfterSlash(type.desc)}</p>
                    </div>
                  </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Step 2: 프로젝트 정보 */}
          {step === 2 && (
            <div>
              <div className="flex items-center gap-3">
                <h2 className="text-lg font-bold text-foreground">프로젝트 기본 정보</h2>
                <span className="rounded-full bg-primary/10 px-3 py-1 text-sm font-semibold text-primary">{serviceTypes.find((s) => s.id === serviceType)?.label}</span>
              </div>
              <p className="mt-1 text-sm text-foreground/50">프로젝트의 기본 정보를 입력해주세요</p>
              <p className="mt-1 text-xs text-red-400">* 표시는 필수 입력 항목입니다</p>
              <PublicNotice />
              {serviceType === "insurance" && (
                <div className="mt-3 rounded-lg border border-primary/20 bg-primary/5 px-4 py-3">
                  <p className="text-sm text-primary">기업보험 가입 업무는 국내최초 GA보험사 <a href="https://www.kfg.co.kr" target="_blank" rel="noopener noreferrer" className="font-semibold underline hover:text-primary-dark">KFG</a>가 전담합니다. (보험대리점 등록번호 : 2001088108호)</p>
                </div>
              )}
              <div className="mt-6 space-y-5">
                <div>
                  <label className="block text-sm font-medium text-foreground">프로젝트명(가칭도 무관) *</label>
                  <input type="text" value={projectName} onChange={(e) => setProjectName(e.target.value)}
                    placeholder={serviceType === "cro" ? "예: Phase II 고혈압 치료제 임상시험" : serviceType === "cmo-cdmo" ? "예: 바이오시밀러 위탁생산" : serviceType === "smo" ? "예: 의료기기 확증 임상시험 SMO" : serviceType === "ra" ? "예: 의료기기 3등급 인허가" : serviceType === "insurance" ? "예: 임상시험 책임배상보험 가입" : serviceType === "supply" ? "예: 임상시험용 소모품 공급" : serviceType === "material" ? "예: 원료의약품 공급처 발굴" : serviceType === "marketing" ? "예: 심포지엄 대행" : "프로젝트명을 입력하세요"} maxLength={100}
                    className="mt-1 w-full rounded-lg border border-border px-4 py-2.5 text-sm outline-none focus:border-primary focus:ring-1 focus:ring-primary" />
                  <p className="mt-1 text-xs text-primary/60">숫자/문자(한영)/기호 제한 없음 / 최소 5자 이상</p>
                  <p className="mt-0.5 text-xs text-amber-600">파트너사 목록에 그대로 보이는 제목입니다. 회사명·제품 브랜드명은 넣지 마세요.</p>
                </div>
                {/* 임상시험 목적 - CRO/SMO/CMO-CDMO/RA */}
                {["cro", "smo", "cmo-cdmo"].includes(serviceType) && (
                  <div>
                    <label className="block text-sm font-medium text-foreground">{serviceType === "cmo-cdmo" ? "의뢰 목적" : "임상시험 목적"} *</label>
                    <input type="text" value={trialPurpose} onChange={(e) => setTrialPurpose(e.target.value)}
                      placeholder=""
                      className="mt-1 w-full rounded-lg border border-border px-4 py-2.5 text-sm outline-none focus:border-primary focus:ring-1 focus:ring-primary" />
                    <PublicHint />
                  </div>
                )}
                {/* 구분 - 서비스 유형별 분기 */}
                {serviceType === "cmo-cdmo" ? (
                  <>
                    <div>
                      <label className="block text-sm font-medium text-foreground">구분 *</label>
                      <ChoiceCards options={cmoCategoryOptions} isSelected={(v) => cmoCategory === v} onPick={setCmoCategory} />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-foreground">생산 단계 *</label>
                      <ChoiceChips options={cmoPhaseOptions} isSelected={(v) => cmoPhase === v} onPick={setCmoPhase} />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-foreground">제형 *</label>
                      <ChoiceChips options={formulationOptions} isSelected={(v) => formulation === v} onPick={setFormulation} />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-sm font-medium text-foreground">예상 Batch 수</label>
                        <input type="text" inputMode="numeric" value={batchCount} onChange={(e) => setBatchCount(e.target.value.replace(/\D/g, ""))}
                          placeholder="예: 3" className="mt-1 w-full rounded-lg border border-border px-4 py-2.5 text-sm outline-none focus:border-primary focus:ring-1 focus:ring-primary" />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-foreground">예상 생산 규모</label>
                        <input type="text" value={productionVolume} onChange={(e) => setProductionVolume(e.target.value)}
                          placeholder="예: 10,000 vials" className="mt-1 w-full rounded-lg border border-border px-4 py-2.5 text-sm outline-none focus:border-primary focus:ring-1 focus:ring-primary" />
                      </div>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-foreground">GMP 인증 요구사항<MultiBadge /></label>
                      <ChoiceChips multi options={gmpOptions} isSelected={(g) => gmpRequirements.includes(g)}
                        onPick={(g) => setGmpRequirements((prev) => prev.includes(g) ? prev.filter((x) => x !== g) : [...prev, g])} />
                    </div>
                  </>
                ) : serviceType === "smo" ? (
                  <>
                    <div>
                      <label className="block text-sm font-medium text-foreground">구분 *</label>
                      <ChoiceCards options={categoryOptions} isSelected={(v) => productCategory === v}
                        onPick={(v) => { setProductCategory(v); setSmoTrialPhase(""); }} />
                    </div>
                    {/* 단계 버튼은 줄이 길어서 적응증과 한 줄에 나란히 두지 않는다. */}
                    <div>
                      <label className="block text-sm font-medium text-foreground">임상시험 단계 *</label>
                      <ChoiceChips options={getTrialPhaseOptions(productCategory)} isSelected={(v) => smoTrialPhase === v} onPick={setSmoTrialPhase} />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-foreground">적응증 *</label>
                      <input type="text" value={smoIndication} onChange={(e) => setSmoIndication(e.target.value)}
                        placeholder="예: 고혈압, 당뇨" className="mt-1 w-full rounded-lg border border-border px-4 py-2.5 text-sm outline-none focus:border-primary focus:ring-1 focus:ring-primary" />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-foreground">실시기관 수 *</label>
                      <div className="mt-1 grid grid-cols-2 gap-2">
                        <input type="text" inputMode="numeric" value={smoSiteCount.capital} onChange={(e) => setSmoSiteCount({ ...smoSiteCount, capital: e.target.value.replace(/\D/g, "") })}
                          placeholder="수도권" className="w-full rounded-lg border border-border px-4 py-2.5 text-sm outline-none focus:border-primary focus:ring-1 focus:ring-primary" />
                        <input type="text" inputMode="numeric" value={smoSiteCount.local} onChange={(e) => setSmoSiteCount({ ...smoSiteCount, local: e.target.value.replace(/\D/g, "") })}
                          placeholder="지방" className="w-full rounded-lg border border-border px-4 py-2.5 text-sm outline-none focus:border-primary focus:ring-1 focus:ring-primary" />
                      </div>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-foreground">기관 유형<MultiBadge /></label>
                      <ChoiceChips multi options={siteTypeOptions} isSelected={(v) => siteTypes.includes(v)}
                        onPick={(v) => setSiteTypes((prev) => prev.includes(v) ? prev.filter((x) => x !== v) : [...prev, v])} />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-sm font-medium text-foreground">목표 대상자 수 *</label>
                        <input type="text" inputMode="numeric" value={smoSubjectCount} onChange={(e) => setSmoSubjectCount(e.target.value.replace(/\D/g, ""))}
                          placeholder="예: 200" className="mt-1 w-full rounded-lg border border-border px-4 py-2.5 text-sm outline-none focus:border-primary focus:ring-1 focus:ring-primary" />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-foreground">예상 등록 기간 (개월) *</label>
                        <input type="text" inputMode="numeric" value={smoEnrollmentPeriod} onChange={(e) => setSmoEnrollmentPeriod(e.target.value.replace(/\D/g, ""))}
                          placeholder="예: 12" className="mt-1 w-full rounded-lg border border-border px-4 py-2.5 text-sm outline-none focus:border-primary focus:ring-1 focus:ring-primary" />
                      </div>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-foreground">예상 CRC 투입 인원</label>
                      <input type="text" inputMode="numeric" value={crcCount} onChange={(e) => setCrcCount(e.target.value.replace(/\D/g, ""))}
                        placeholder="예: 5" className="mt-1 w-full max-w-xs rounded-lg border border-border px-4 py-2.5 text-sm outline-none focus:border-primary focus:ring-1 focus:ring-primary" />
                    </div>
                  </>
                ) : serviceType === "insurance" ? (
                  <>
                    {/* 보험 종류. 분야를 "임상시험 보험"에서 "기업보험"으로
                        넓혔으므로, 무엇을 들려는지부터 고르게 한다. 임상시험
                        보험을 고른 경우에만 임상 특화 항목을 묻는다. */}
                    <div>
                      <label className="block text-sm font-medium text-foreground">보험 종류 *</label>
                      <ChoiceCards options={insuranceKindOptions} isSelected={(v) => insKind === v} onPick={setInsKind} />
                    </div>

                    {insKind && insKind !== "clinical" && (
                      <div>
                        <label className="block text-sm font-medium text-foreground">내용 *</label>
                        <textarea value={insTargetScale} onChange={(e) => setInsTargetScale(e.target.value)}
                          rows={4} placeholder="가입하려는 보험의 내용을 적어주세요. 사업 내용, 가입 대상, 보장받고 싶은 범위 등"
                          className="mt-1 w-full resize-none rounded-lg border border-border px-4 py-2.5 text-sm outline-none focus:border-primary focus:ring-1 focus:ring-primary" />
                        <PublicHint />
                      </div>
                    )}

                    {insKind && (
                      <div>
                        <label className="block text-sm font-medium text-foreground">선호 보험사<MultiBadge text="최대 2개" /></label>
                        <ChoiceChips multi options={insurerOptions} isSelected={(ins) => preferredInsurers.includes(ins)}
                          isDisabled={() => preferredInsurers.length >= 2}
                          onPick={(ins) => setPreferredInsurers((prev) => prev.includes(ins) ? prev.filter((i) => i !== ins) : [...prev, ins])} />
                        {preferredInsurers.includes(INSURER_OTHER) && (
                          <input type="text" value={insurerOther} onChange={(e) => setInsurerOther(e.target.value)}
                            placeholder="원하시는 보험사를 적어주세요"
                            className="mt-2 w-full rounded-lg border border-border px-4 py-2.5 text-sm outline-none focus:border-primary focus:ring-1 focus:ring-primary" />
                        )}
                      </div>
                    )}

                    {insKind === "clinical" && (
                    <>
                    <div>
                      <label className="block text-sm font-medium text-foreground">구분 *</label>
                      <ChoiceCards options={categoryOptions} isSelected={(v) => productCategory === v}
                        onPick={(v) => { setProductCategory(v); setInsTrialPhase(""); }} />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-foreground">임상시험 단계 *</label>
                      <ChoiceChips options={getTrialPhaseOptions(productCategory)} isSelected={(v) => insTrialPhase === v} onPick={setInsTrialPhase} />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-foreground">적응증 *</label>
                      <input type="text" value={insIndication} onChange={(e) => setInsIndication(e.target.value)}
                        placeholder="예: 고혈압" className="mt-1 w-full rounded-lg border border-border px-4 py-2.5 text-sm outline-none focus:border-primary focus:ring-1 focus:ring-primary" />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-sm font-medium text-foreground">시험 대상자 수 *</label>
                        <input type="text" inputMode="numeric" value={insSubjectCount} onChange={(e) => setInsSubjectCount(e.target.value.replace(/\D/g, ""))}
                          placeholder="예: 100" className="mt-1 w-full rounded-lg border border-border px-4 py-2.5 text-sm outline-none focus:border-primary focus:ring-1 focus:ring-primary" />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-foreground">대상자 유형 *</label>
                        <ChoiceChips options={subjectTypeOptions} isSelected={(v) => subjectType === v} onPick={setSubjectType} />
                      </div>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-foreground">실시기관명 * <span className="ml-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">매칭 확정 후 공개</span></label>
                      <input type="text" value={insSiteNames} onChange={(e) => setInsSiteNames(e.target.value)}
                        placeholder="예: 서울대학교병원, 연세대학교 세브란스병원" className="mt-1 w-full rounded-lg border border-border px-4 py-2.5 text-sm outline-none focus:border-primary focus:ring-1 focus:ring-primary" />
                      <p className="mt-1 text-xs text-foreground/60">여러 기관은 쉼표(,)로 구분해주세요</p>
                    </div>
                    </>
                    )}
                    {/* 보험 기간과 보상 한도는 임상시험 보험에만 있는 항목이
                        아니다. 어떤 보험이든 기간이 있고 한도가 있다.
                        그런데 임상 블록 안에 들어 있어서, 생산물배상책임보험을
                        고른 사람에게는 칸이 보이지 않는데 검증은 입력을
                        요구했다 — 넘어갈 방법이 없는 막다른 길이었다. */}
                    {insKind && (
                      <>
                        <div>
                          <label className="block text-sm font-medium text-foreground">예상 보험 기간 (개월) *</label>
                          <input type="text" inputMode="numeric" value={insurancePeriod} onChange={(e) => setInsurancePeriod(e.target.value.replace(/\D/g, ""))}
                            placeholder="예: 24" className="mt-1 w-full max-w-xs rounded-lg border border-border px-4 py-2.5 text-sm outline-none focus:border-primary focus:ring-1 focus:ring-primary" />
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                          <div>
                            <label className="block text-sm font-medium text-foreground">보상 한도 (1인당)</label>
                            <input type="text" inputMode="numeric" value={compensationPerPerson} onChange={(e) => setCompensationPerPerson(e.target.value.replace(/\D/g, "").replace(/\B(?=(\d{3})+(?!\d))/g, ","))}
                              placeholder="예: 100,000,000" className="mt-1 w-full rounded-lg border border-border px-4 py-2.5 text-sm outline-none focus:border-primary focus:ring-1 focus:ring-primary" />
                          </div>
                          <div>
                            <label className="block text-sm font-medium text-foreground">보상 한도 (총)</label>
                            <input type="text" inputMode="numeric" value={compensationTotal} onChange={(e) => setCompensationTotal(e.target.value.replace(/\D/g, "").replace(/\B(?=(\d{3})+(?!\d))/g, ","))}
                              placeholder="예: 1,000,000,000" className="mt-1 w-full rounded-lg border border-border px-4 py-2.5 text-sm outline-none focus:border-primary focus:ring-1 focus:ring-primary" />
                          </div>
                        </div>
                        {/* 계약자와 등록번호도 마찬가지다. 보험을 드는
                            주체는 어떤 보험이든 있어야 한다. 임상 블록
                            안에 있어서, 검증은 모든 보험에 요구하는데
                            칸은 임상시험 보험에만 나왔다. */}
                        <div>
                          <label className="block text-sm font-medium text-foreground">계약자 *</label>
                          <ChoiceChips options={[{ value: "individual", label: "개인" }, { value: "corporation", label: "법인" }]}
                            isSelected={(v) => insContractorType === v}
                            onPick={(v) => { setInsContractorType(v); setInsContractorId(""); }} />
                        </div>
                        {/* 주민등록번호는 받지 않는다. 법령 근거 없이 수집할 수 없는
                            정보다(개인정보보호법 제24조의2). 매칭 후 보험사가 직접 받는다. */}
                        {insContractorType === "individual" && (
                          <p className="rounded-lg bg-muted px-3 py-2 text-xs leading-relaxed text-foreground/60">
                            개인 계약자의 주민등록번호는 여기서 받지 않습니다. 매칭이 확정되면 보험사가 직접 확인합니다.
                          </p>
                        )}
                        {insContractorType === "corporation" && (
                          <div>
                            <label className="block text-sm font-medium text-foreground">
                              사업자등록번호 *
                            </label>
                            <input type="text" inputMode="numeric" value={insContractorId}
                              onChange={(e) => {
                                const d = e.target.value.replace(/\D/g, "").slice(0, 10);
                                if (d.length <= 3) setInsContractorId(d);
                                else if (d.length <= 5) setInsContractorId(`${d.slice(0, 3)}-${d.slice(3)}`);
                                else setInsContractorId(`${d.slice(0, 3)}-${d.slice(3, 5)}-${d.slice(5)}`);
                              }}
                              placeholder="000-00-00000"
                              maxLength={12}
                              className="mt-1 w-full max-w-xs rounded-lg border border-border px-4 py-2.5 text-sm outline-none focus:border-primary focus:ring-1 focus:ring-primary" />
                            <p className="mt-1 text-xs text-amber-600">※ 보험사 견적 산출을 위한 필수 정보입니다. 견적을 내야 해서 매칭 전에도 기업보험 파트너사(보험사)에게 보입니다.</p>
                          </div>
                        )}
                      </>
                    )}
                  </>
                ) : serviceType === "ra" ? (
                  <>
                    <div>
                      <label className="block text-sm font-medium text-foreground">구분 *</label>
                      <ChoiceCards options={categoryOptions} isSelected={(v) => productCategory === v}
                        onPick={(v) => { setProductCategory(v); setRaDeviceGrade(""); setPhase(""); setRaDrugType(""); setTasks([]); setTaskDetails({}); }} />
                    </div>
                    {productCategory === "medical-device" && (
                      <div>
                        <label className="block text-sm font-medium text-foreground">등급 *</label>
                        <ChoiceChips options={["1등급", "2등급", "3등급", "4등급"]} isSelected={(v) => raDeviceGrade === v} onPick={setRaDeviceGrade} />
                      </div>
                    )}
                    {productCategory === "pharmaceutical" && (
                      <div>
                        <label className="block text-sm font-medium text-foreground">의약품 유형 *</label>
                        <ChoiceChips options={raDrugTypeOptions} isSelected={(v) => raDrugType === v} onPick={setRaDrugType} />
                      </div>
                    )}
                    <div>
                      <label className="block text-sm font-medium text-foreground">단계 *</label>
                      <ChoiceChips options={getRaPhaseOptions(productCategory)} isSelected={(v) => phase === v} onPick={setPhase} />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-foreground">제품 정보 *</label>
                      <textarea value={raProductInfo} onChange={(e) => setRaProductInfo(e.target.value)}
                        rows={3} placeholder="품목분류, 성분·제형, 제품 특성 등을 입력해주세요"
                        className="mt-1 w-full resize-none rounded-lg border border-border px-4 py-2.5 text-sm outline-none focus:border-primary focus:ring-1 focus:ring-primary" />
                      <PublicHint />
                    </div>
                  </>
                ) : serviceType === "supply" ? (
                  <>
                    <div>
                      <label className="block text-sm font-medium text-foreground">공급 유형 *</label>
                      <ChoiceCards options={supplyTypeOptions} isSelected={(v) => supplyType === v}
                        onPick={(v) => { setSupplyType(v); const t = supplyTypeTask[v]; setTasks(t ? [t] : []); }} />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-sm font-medium text-foreground">납품 수량 *</label>
                        <input type="text" value={supplyQty} onChange={(e) => setSupplyQty(e.target.value)}
                          placeholder="예: 500세트" className="mt-1 w-full rounded-lg border border-border px-4 py-2.5 text-sm outline-none focus:border-primary focus:ring-1 focus:ring-primary" />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-foreground">납품 희망일</label>
                        <div className="relative mt-1">
                          <button type="button" className="absolute left-3 top-1/2 -translate-y-1/2 text-foreground/60 hover:text-primary"
                            onClick={() => { const el = document.getElementById("supplyDeliveryDateInput") as HTMLInputElement; el?.showPicker?.(); el?.focus(); }}>
                            <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 012.25-2.25h13.5A2.25 2.25 0 0121 7.5v11.25m-18 0A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75m-18 0v-7.5A2.25 2.25 0 015.25 9h13.5A2.25 2.25 0 0121 11.25v7.5m-9-6h.008v.008H12v-.008zM12 15h.008v.008H12V15zm0 2.25h.008v.008H12v-.008zM9.75 15h.008v.008H9.75V15zm0 2.25h.008v.008H9.75v-.008zM7.5 15h.008v.008H7.5V15zm0 2.25h.008v.008H7.5v-.008zm6.75-4.5h.008v.008h-.008v-.008zm0 2.25h.008v.008h-.008V15zm0 2.25h.008v.008h-.008v-.008zm2.25-4.5h.008v.008H16.5v-.008zm0 2.25h.008v.008H16.5V15z" /></svg>
                          </button>
                          <input type="date" id="supplyDeliveryDateInput" value={supplyDeliveryDate} onChange={(e) => setSupplyDeliveryDate(e.target.value)}
                            min={new Date().toISOString().split("T")[0]}
                            className="w-full cursor-pointer rounded-lg border border-border py-2.5 pl-10 pr-4 text-sm outline-none focus:border-primary focus:ring-1 focus:ring-primary"
                            onClick={(e) => { (e.target as HTMLInputElement).showPicker?.(); }} />
                          {supplyDeliveryDate && (
                            <p className="mt-1 text-xs text-foreground/50">선택된 날짜: {new Date(supplyDeliveryDate + "T00:00:00").toLocaleDateString("ko-KR", { year: "numeric", month: "long", day: "numeric", weekday: "long" })}</p>
                          )}
                        </div>
                      </div>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-foreground">납품 방식</label>
                      <ChoiceChips options={[...supplyDeliveryOptions, { value: "", label: "선택 안 함" }]}
                        isSelected={(v) => supplyDeliveryMethod === v} onPick={setSupplyDeliveryMethod} />
                    </div>
                    {supplyType === "print" && (
                      <>
                        <div className="grid grid-cols-2 gap-3">
                          <div>
                            <label className="block text-sm font-medium text-foreground">임상코드번호 <span className="ml-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">매칭 확정 후 공개</span></label>
                            <input type="text" value={printClinicalCode} onChange={(e) => setPrintClinicalCode(e.target.value)}
                              placeholder="예: 1706CLG013" className="mt-1 w-full rounded-lg border border-border px-4 py-2.5 text-sm outline-none focus:border-primary focus:ring-1 focus:ring-primary" />
                          </div>
                          <div>
                            <label className="block text-sm font-medium text-foreground">해당 기관 <span className="ml-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">매칭 확정 후 공개</span></label>
                            <input type="text" value={printSites} onChange={(e) => setPrintSites(e.target.value)}
                              placeholder="예: 서울대병원, 세브란스병원" className="mt-1 w-full rounded-lg border border-border px-4 py-2.5 text-sm outline-none focus:border-primary focus:ring-1 focus:ring-primary" />
                          </div>
                        </div>
                        <div>
                          <label className="block text-sm font-medium text-foreground">인쇄 품목<MultiBadge /></label>
                          <ChoiceChips multi options={printItemOptions} isSelected={(item) => printItems.includes(item)}
                            onPick={(item) => setPrintItems((prev) => prev.includes(item) ? prev.filter((i) => i !== item) : [...prev, item])} />
                        </div>
                      </>
                    )}
                    {supplyType && (
                      <div>
                        <label className="block text-sm font-medium text-foreground">배송 장소 <span className="ml-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">매칭 확정 후 공개</span></label>
                        <div className="mt-1 flex gap-2">
                          <input type="text" value={printDeliveryAddress} onChange={(e) => setPrintDeliveryAddress(e.target.value)}
                            placeholder="주소 검색을 눌러 주소를 입력하세요" className="flex-1 rounded-lg border border-border px-4 py-2.5 text-sm outline-none focus:border-primary focus:ring-1 focus:ring-primary" />
                          <button type="button" onClick={openAddressSearch}
                            className="flex-shrink-0 rounded-lg border border-border px-4 py-2.5 text-sm font-medium text-foreground/70 transition-colors hover:bg-muted">
                            주소 검색
                          </button>
                        </div>
                        <p className="mt-1 text-xs text-foreground/60">주소 검색 후 건물명·층·호수 등 상세주소를 이어서 입력할 수 있습니다.</p>
                      </div>
                    )}
                  </>
                ) : serviceType === "material" ? (
                  <>
                    <div>
                      <label className="block text-sm font-medium text-foreground">원료 구분 *</label>
                      <ChoiceCards options={materialKindOptions} isSelected={(v) => matKind === v} onPick={setMatKind} />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-foreground">원료명 (성분명) *</label>
                      <input type="text" value={matName} onChange={(e) => setMatName(e.target.value)}
                        placeholder="예: Metformin HCl, 미결정셀룰로오스"
                        className="mt-1 w-full rounded-lg border border-border px-4 py-2.5 text-sm outline-none focus:border-primary focus:ring-1 focus:ring-primary" />
                      <p className="mt-1 text-xs text-foreground/60">
                        CAS 번호나 규격이 있으면 함께 적어주세요. 정확할수록 맞는 공급처를 찾기 쉽습니다.
                      </p>
                      <PublicHint />
                    </div>
                    {/* 필요 등급은 고르지 않아도 된다. 버튼은 다시 눌러 끌 수 없으므로
                        잘못 눌렀을 때 비울 수 있게 「선택 안 함」을 둔다. */}
                    <div>
                      <label className="block text-sm font-medium text-foreground">필요 등급</label>
                      <ChoiceChips options={[...materialGradeOptions, { value: "", label: "선택 안 함" }]}
                        isSelected={(v) => matGrade === v} onPick={setMatGrade} />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-foreground">필요 수량 *</label>
                      <input type="text" value={matQty} onChange={(e) => setMatQty(e.target.value)}
                        placeholder="예: 100kg, 연간 2톤"
                        className="mt-1 w-full rounded-lg border border-border px-4 py-2.5 text-sm outline-none focus:border-primary focus:ring-1 focus:ring-primary" />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-foreground">납품 희망일</label>
                      <input type="date" value={matDeliveryDate} onChange={(e) => setMatDeliveryDate(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-border px-4 py-2.5 text-sm outline-none focus:border-primary focus:ring-1 focus:ring-primary" />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-foreground">필요 서류<MultiBadge /></label>
                      <ChoiceChips multi options={["COA(시험성적서)", "MSDS", "DMF", "GMP 증명서", "원산지 증명", "샘플"]}
                        isSelected={(d) => matDocs.includes(d)}
                        onPick={(d) => setMatDocs(matDocs.includes(d) ? matDocs.filter((x) => x !== d) : [...matDocs, d])} />
                    </div>
                  </>
                ) : serviceType === "marketing" ? (
                  <MarketingFields
                    types={mktTypes}
                    answers={mktAnswers}
                    onTypesChange={setMktTypes}
                    onAnswersChange={setMktAnswers}
                  />
                ) : (
                  <div>
                    <label className="block text-sm font-medium text-foreground">구분 *</label>
                    <ChoiceCards options={categoryOptions} isSelected={(v) => productCategory === v}
                      onPick={(v) => { setProductCategory(v); setTrialPhase(""); }} />
                  </div>
                )}

                {serviceType !== "cro" && serviceType !== "cmo-cdmo" && serviceType !== "smo" && serviceType !== "insurance" && serviceType !== "ra" && serviceType !== "supply" && serviceType !== "marketing" && (
                  <div>
                    <label className="block text-sm font-medium text-foreground">단계 *</label>
                    <ChoiceChips options={phaseOptions} isSelected={(v) => phase === v} onPick={setPhase} />
                  </div>
                )}

                {/* CRO 선택 시 임상시험 필드 */}
                {serviceType === "cro" && (
                  <>
                    <div>
                      <label className="block text-sm font-medium text-foreground">임상시험 단계 *</label>
                      <ChoiceChips options={getTrialPhaseOptions(productCategory)} isSelected={(v) => trialPhase === v} onPick={setTrialPhase} />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-foreground">적응증 *</label>
                      <input type="text" value={indication} onChange={(e) => setIndication(e.target.value)}
                        placeholder="예: 고혈압, 불면증" className="mt-1 w-full rounded-lg border border-border px-4 py-2.5 text-sm outline-none focus:border-primary focus:ring-1 focus:ring-primary" />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-sm font-medium text-foreground">시험 대상자 수 *</label>
                        <input type="text" inputMode="numeric" value={subjectCount} onChange={(e) => setSubjectCount(e.target.value.replace(/\D/g, ""))}
                          placeholder="예: 100" className="mt-1 w-full rounded-lg border border-border px-4 py-2.5 text-sm outline-none focus:border-primary focus:ring-1 focus:ring-primary" />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-foreground">실시기관 수 *</label>
                        <div className="mt-1 grid grid-cols-2 gap-2">
                          <input type="text" inputMode="numeric" value={siteCount.capital} onChange={(e) => setSiteCount({ ...siteCount, capital: e.target.value.replace(/\D/g, "") })}
                            placeholder="수도권" className="w-full rounded-lg border border-border px-4 py-2.5 text-sm outline-none focus:border-primary focus:ring-1 focus:ring-primary" />
                          <input type="text" inputMode="numeric" value={siteCount.local} onChange={(e) => setSiteCount({ ...siteCount, local: e.target.value.replace(/\D/g, "") })}
                            placeholder="지방" className="w-full rounded-lg border border-border px-4 py-2.5 text-sm outline-none focus:border-primary focus:ring-1 focus:ring-primary" />
                        </div>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-sm font-medium text-foreground">대상자 등록 기간 (개월) *</label>
                        <input type="text" inputMode="numeric" value={enrollmentPeriod} onChange={(e) => setEnrollmentPeriod(e.target.value.replace(/\D/g, ""))}
                          placeholder="예: 18" className="mt-1 w-full rounded-lg border border-border px-4 py-2.5 text-sm outline-none focus:border-primary focus:ring-1 focus:ring-primary" />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-foreground">치료 및 추적관찰 기간 (개월) *</label>
                        <input type="text" inputMode="numeric" value={treatmentPeriod} onChange={(e) => setTreatmentPeriod(e.target.value.replace(/\D/g, ""))}
                          placeholder="예: 6" className="mt-1 w-full rounded-lg border border-border px-4 py-2.5 text-sm outline-none focus:border-primary focus:ring-1 focus:ring-primary" />
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-sm font-medium text-foreground">CRF 유형</label>
                        <ChoiceChips options={["eCRF", "pCRF", "N/A"]} isSelected={(t) => crfType === t} onPick={setCrfType} />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-foreground">CRF 페이지 수</label>
                        <input type="text" inputMode="numeric" value={crfPages} onChange={(e) => setCrfPages(e.target.value.replace(/\D/g, ""))}
                          placeholder="예: 35" className="mt-1 w-full rounded-lg border border-border px-4 py-2.5 text-sm outline-none focus:border-primary focus:ring-1 focus:ring-primary" />
                      </div>
                    </div>
                  </>
                )}

                {/* 위탁업무 - 제일 하단 (보험 제외). 마케팅은 유형마다 「의뢰 범위」로 묻는다. */}
                {serviceType !== "insurance" && serviceType !== "marketing" && (() => {
                  const opts = serviceType === "cro" ? croTaskOptions : serviceType === "cmo-cdmo" ? cmoTaskOptions : serviceType === "smo" ? smoTaskOptions : serviceType === "ra" ? (productCategory === "pharmaceutical" ? raPharmTaskOptions : raDeviceTaskOptions) : serviceType === "supply" ? supplyTasks : serviceType === "material" ? materialTaskOptions : generalTaskOptions;
                  const allSelected = opts.length > 0 && opts.every((t) => tasks.includes(t));
                  return (
                    <div>
                      <div className="flex items-baseline justify-between gap-3">
                        <label className="block text-sm font-medium text-foreground">위탁업무 *<MultiBadge /></label>
                        <button type="button"
                          onClick={() => setTasks(allSelected ? tasks.filter((t) => !opts.includes(t)) : [...new Set([...tasks, ...opts])])}
                          className="text-xs font-medium text-primary hover:underline">
                          {allSelected ? "전체 해제" : "전체 선택"}
                        </button>
                      </div>
                      <ChoiceChips multi options={opts} isSelected={(t) => tasks.includes(t)} onPick={toggleTask} />
                    </div>
                  );
                })()}
              </div>
            </div>
          )}

          {/* Step 3: 요구사항 */}
          {step === 3 && (
            <div>
              <h2 className="text-lg font-bold text-foreground">세부 요구사항</h2>
              <p className="mt-1 text-sm text-foreground/50">프로젝트의 세부 요구사항을 입력해주세요</p>
              <p className="mt-1 text-xs text-red-400">* 표시는 필수 입력 항목입니다</p>
              <div className="mt-6 space-y-5">
                {/* 위탁업무 세부 항목 */}
                {tasks.filter((t) => ({ ...taskDetailOptions, ...cmoTaskDetailOptions, ...smoTaskDetailOptions, ...(productCategory === "pharmaceutical" ? raPharmTaskDetailOptions : raDeviceTaskDetailOptions) })[t]).length > 0 && (
                  <div>
                    <div className="flex items-center justify-between">
                      <div>
                        <label className="block text-sm font-medium text-foreground">위탁업무 세부 선택</label>
                        <p className="mt-0.5 text-xs text-foreground/60">선택한 위탁업무의 세부 항목을 체크해주세요</p>
                      </div>
                      {(() => {
                        const allOpts = { ...taskDetailOptions, ...cmoTaskDetailOptions, ...smoTaskDetailOptions, ...(productCategory === "pharmaceutical" ? raPharmTaskDetailOptions : raDeviceTaskDetailOptions) };
                        const relevantTasks = tasks.filter((t) => allOpts[t]);
                        const allSelected = relevantTasks.length > 0 && relevantTasks.every((t) => { const opts = allOpts[t] || []; return opts.every((o) => (taskDetails[t] || []).includes(o)); });
                        return (
                          <button type="button"
                            onClick={() => {
                              const updated: Record<string, string[]> = { ...taskDetails };
                              relevantTasks.forEach((t) => { updated[t] = allSelected ? [] : [...(allOpts[t] || [])]; });
                              setTaskDetails(updated);
                            }}
                            className="shrink-0 text-xs font-medium text-primary hover:underline">
                            {allSelected ? "전체 해제" : "전체 선택"}
                          </button>
                        );
                      })()}
                    </div>
                    <div className="mt-3 space-y-4">
                      {tasks.filter((t) => ({ ...taskDetailOptions, ...cmoTaskDetailOptions, ...smoTaskDetailOptions, ...(productCategory === "pharmaceutical" ? raPharmTaskDetailOptions : raDeviceTaskDetailOptions) })[t]).map((taskKey) => {
                        const options = ({ ...taskDetailOptions, ...cmoTaskDetailOptions, ...smoTaskDetailOptions, ...(productCategory === "pharmaceutical" ? raPharmTaskDetailOptions : raDeviceTaskDetailOptions) })[taskKey];
                        const selected = taskDetails[taskKey] || [];
                        const allSelected = options.length > 0 && options.every((o) => selected.includes(o));
                        return (
                          <div key={taskKey} className="rounded-xl border border-border p-4">
                            <div className="flex items-center justify-between">
                              <h4 className="text-sm font-semibold text-foreground">{taskKey}<MultiBadge /></h4>
                              <button type="button" onClick={() => toggleAllDetails(taskKey)}
                                className="shrink-0 text-xs font-medium text-primary hover:underline">
                                {allSelected ? "전체 해제" : "전체 선택"}
                              </button>
                            </div>
                            <ChoiceChips multi options={options} isSelected={(d) => selected.includes(d)} onPick={(d) => toggleDetail(taskKey, d)} />
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {serviceType !== "insurance" && (
                  <div>
                    <label className="block text-sm font-medium text-foreground">예산 범위 *</label>
                    <select value={budget} onChange={(e) => setBudget(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-border px-4 py-2.5 text-sm outline-none focus:border-primary">
                      <option value="">예상 예산 범위 선택</option>
                      {budgetOptions.map((opt) => <option key={opt} value={opt}>{opt}</option>)}
                    </select>
                  </div>
                )}
                {tasks.includes("모니터링") && (
                  <div>
                    <label className="block text-sm font-medium text-foreground">기관당 예측 모니터링 횟수</label>
                    <input type="text" inputMode="numeric" value={monitoringCount} onChange={(e) => setMonitoringCount(e.target.value.replace(/\D/g, ""))}
                      placeholder="예: 15" className="mt-1 w-full max-w-xs rounded-lg border border-border px-4 py-2.5 text-sm outline-none focus:border-primary focus:ring-1 focus:ring-primary" />
                  </div>
                )}
                <div>
                  <label className="block text-sm font-medium text-foreground">우선순위 *</label>
                  <ChoiceChips options={priorityOptions} isSelected={(v) => priority === v} onPick={setPriority} />
                </div>
                <div>
                  <label className="block text-sm font-medium text-foreground">희망 업무 시작일 *</label>
                  <div className="relative mt-1">
                    <button type="button" className="absolute left-3 top-1/2 -translate-y-1/2 text-foreground/60 hover:text-primary"
                      onClick={() => { const el = document.getElementById("startDateInput") as HTMLInputElement; el?.showPicker?.(); el?.focus(); }}>
                      <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 012.25-2.25h13.5A2.25 2.25 0 0121 7.5v11.25m-18 0A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75m-18 0v-7.5A2.25 2.25 0 015.25 9h13.5A2.25 2.25 0 0121 11.25v7.5m-9-6h.008v.008H12v-.008zM12 15h.008v.008H12V15zm0 2.25h.008v.008H12v-.008zM9.75 15h.008v.008H9.75V15zm0 2.25h.008v.008H9.75v-.008zM7.5 15h.008v.008H7.5V15zm0 2.25h.008v.008H7.5v-.008zm6.75-4.5h.008v.008h-.008v-.008zm0 2.25h.008v.008h-.008V15zm0 2.25h.008v.008h-.008v-.008zm2.25-4.5h.008v.008H16.5v-.008zm0 2.25h.008v.008H16.5V15z" /></svg>
                    </button>
                    <input type="date" id="startDateInput" value={startDate} onChange={(e) => setStartDate(e.target.value)}
                      min={new Date().toISOString().split("T")[0]}
                      className="w-full cursor-pointer rounded-lg border border-border py-2.5 pl-10 pr-4 text-sm outline-none focus:border-primary focus:ring-1 focus:ring-primary"
                      onClick={(e) => { (e.target as HTMLInputElement).showPicker?.(); }} />
                    {startDate && (
                      <p className="mt-1 text-xs text-foreground/50">선택된 날짜: {new Date(startDate + "T00:00:00").toLocaleDateString("ko-KR", { year: "numeric", month: "long", day: "numeric", weekday: "long" })}</p>
                    )}
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium text-foreground">관련 파일 첨부{serviceType === "insurance" && insKind === "clinical" ? " *" : ""} <span className="ml-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">매칭 확정 후 공개</span></label>
                  <p className="mt-0.5 text-xs text-foreground/60">첨부파일은 최종 매칭된 파트너사에게만 열립니다. 그 전에는 어떤 파트너사도 열 수 없습니다.</p>
                  {serviceType === "insurance" && (
                    <p className="mt-0.5 text-xs text-red-500">임상시험계획서 및 동의서 반드시 첨부 필요</p>
                  )}
                  <div className="mt-1">
                    {attachment ? (
                      <div className="flex items-center justify-between rounded-lg border border-border bg-muted/50 px-4 py-2.5">
                        <div className="flex items-center gap-2">
                          <svg className="h-4 w-4 text-foreground/60" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M18.375 12.739l-7.693 7.693a4.5 4.5 0 01-6.364-6.364l10.94-10.94A3 3 0 1119.5 7.372L8.552 18.32m.009-.01l-.01.01m5.699-9.941l-7.81 7.81a1.5 1.5 0 002.112 2.13" /></svg>
                          <span className="text-sm text-foreground/70">{attachment.name}</span>
                        </div>
                        <button onClick={() => setAttachment(null)} className="text-xs text-red-500 hover:underline">삭제</button>
                      </div>
                    ) : (
                      <label
                        className="flex cursor-pointer flex-col items-center gap-2 rounded-lg border-2 border-dashed border-border px-4 py-8 text-foreground/60 transition-colors hover:border-primary hover:text-primary"
                        onDragOver={(e) => { e.preventDefault(); e.currentTarget.classList.add("border-primary", "text-primary", "bg-primary/5"); }}
                        onDragLeave={(e) => { e.preventDefault(); e.currentTarget.classList.remove("border-primary", "text-primary", "bg-primary/5"); }}
                        onDrop={(e) => {
                          e.preventDefault();
                          e.currentTarget.classList.remove("border-primary", "text-primary", "bg-primary/5");
                          const file = e.dataTransfer.files?.[0];
                          if (!file) return;
                          pickAttachment(file);
                        }}
                      >
                        <svg className="h-8 w-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5m-13.5-9L12 3m0 0l4.5 4.5M12 3v13.5" /></svg>
                        <span className="text-sm">파일을 드래그하거나 클릭하여 업로드</span>
                        <span className="text-xs">PDF, DOC, DOCX, XLS, XLSX, PPT, PPTX, HWP, JPG, PNG (최대 10MB)</span>
                        <input type="file" className="hidden" onChange={handleFileChange} accept={REQUEST_ATTACHMENT_ACCEPT} />
                      </label>
                    )}
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium text-foreground">추가 요구사항</label>
                  <textarea value={additionalNotes} onChange={(e) => setAdditionalNotes(e.target.value)}
                    rows={3} placeholder="위에서 다루지 않은 특별한 요구사항이나 주의사항을 입력해주세요."
                    className="mt-1 w-full resize-none rounded-lg border border-border px-4 py-2.5 text-sm outline-none focus:border-primary focus:ring-1 focus:ring-primary" />
                  <PublicHint contact />
                </div>
              </div>
            </div>
          )}

          {/* Step 4: 검토 */}
          {step === 4 && (
            <div>
              <h2 className="text-lg font-bold text-foreground">견적 요청서 최종 검토</h2>
              <p className="mt-1 text-sm text-foreground/50">입력하신 정보를 확인하고 견적 요청을 제출하세요</p>
              {(() => {
                const risks = identityRisks();
                return (
                  <div className={`mt-4 rounded-xl border p-4 ${risks.length > 0 ? "border-amber-300 bg-amber-50" : "border-primary/20 bg-primary/5"}`}>
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className={`text-sm font-semibold ${risks.length > 0 ? "text-amber-800" : "text-primary"}`}>
                          {risks.length > 0 ? `회사가 드러날 수 있는 부분이 ${risks.length}곳 있습니다` : "파트너사에게는 회사명 없이 이렇게 보입니다"}
                        </p>
                        <p className="mt-0.5 text-xs leading-relaxed text-foreground/60">
                          {risks.length > 0
                            ? risks.map((r) => `${r.why} 「${r.text}」`).join(", ")
                            : "제출 전에 파트너사 화면으로 한 번 확인해 보세요."}
                        </p>
                      </div>
                      <button type="button" onClick={() => setShowPreview(true)}
                        className="flex-shrink-0 rounded-lg border border-primary bg-white px-4 py-2 text-sm font-semibold text-primary hover:bg-primary/5">
                        파트너사에게 보이는 화면
                      </button>
                    </div>
                  </div>
                );
              })()}
              <div className="mt-6 space-y-6">
                <div className="border-b border-border pb-4">
                  <h3 className="text-base font-bold text-foreground">서비스 유형</h3>
                  <p className="mt-1 text-sm text-foreground/70">{serviceTypes.find((s) => s.id === serviceType)?.label}</p>
                </div>
                <div className="border-b border-border pb-4">
                  <h3 className="text-base font-bold text-foreground">프로젝트 기본 정보</h3>
                  <div className="mt-3 grid grid-cols-2 gap-3 text-sm">
                    <div><span className="text-foreground/60">프로젝트명</span><p className="font-medium text-foreground">{projectName}</p></div>
                    <div><span className="text-foreground/60">구분</span><p className="font-medium text-foreground">{serviceType === "cmo-cdmo" ? (cmoCategoryOptions.find((c) => c.value === cmoCategory)?.label || "-") : (categoryOptions.find((c) => c.value === productCategory)?.label || "-")}</p></div>
                    {["cro", "smo", "cmo-cdmo"].includes(serviceType) && trialPurpose && (
                      <div className="col-span-2"><span className="text-foreground/60">{serviceType === "cmo-cdmo" ? "의뢰 목적" : "임상시험 목적"}</span><p className="font-medium text-foreground">{trialPurpose}</p></div>
                    )}
                    {serviceType !== "cro" && serviceType !== "cmo-cdmo" && serviceType !== "smo" && serviceType !== "insurance" && (
                      <div><span className="text-foreground/60">단계</span><p className="font-medium text-foreground">{phaseOptions.find((p) => p.value === phase)?.label || "-"}</p></div>
                    )}
                    {serviceType !== "insurance" && tasks.length > 0 && (
                      <div className="col-span-2"><span className="text-foreground/60">위탁업무</span><p className="font-medium text-foreground">{tasks.join(", ")}</p>
                        {tasks.filter((t) => (taskDetails[t] || []).length > 0).length > 0 && (
                          <div className="mt-2 space-y-1">
                            {tasks.filter((t) => (taskDetails[t] || []).length > 0).map((t) => (
                              <p key={t} className="text-xs text-foreground/50">- {t}: {taskDetails[t].join(", ")}</p>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                  {serviceType === "cro" && (
                    <div className="mt-4 rounded-lg bg-primary/5 p-4">
                      <h4 className="text-sm font-semibold text-foreground">임상시험 세부 정보</h4>
                      <div className="mt-2 grid grid-cols-2 gap-3 text-sm">
                        <div><span className="text-foreground/60">적응증</span><p className="font-medium text-foreground">{indication || "-"}</p></div>
                        <div><span className="text-foreground/60">임상시험 단계</span><p className="font-medium text-foreground">{trialPhase || "-"}</p></div>
                        <div><span className="text-foreground/60">대상자 수</span><p className="font-medium text-foreground">{subjectCount || "-"}명</p></div>
                        <div><span className="text-foreground/60">실시기관</span><p className="font-medium text-foreground">수도권 {siteCount.capital || 0} / 지방 {siteCount.local || 0}</p></div>
                        <div><span className="text-foreground/60">등록기간</span><p className="font-medium text-foreground">{enrollmentPeriod || "-"}개월</p></div>
                        <div><span className="text-foreground/60">치료/추적관찰</span><p className="font-medium text-foreground">{treatmentPeriod || "-"}개월</p></div>
                        <div><span className="text-foreground/60">CRF</span><p className="font-medium text-foreground">{crfType} / {crfPages || "-"}페이지</p></div>
                      </div>
                    </div>
                  )}
                  {serviceType === "smo" && (
                    <div className="mt-4 rounded-lg bg-primary/5 p-4">
                      <h4 className="text-sm font-semibold text-foreground">SMO 세부 정보</h4>
                      <div className="mt-2 grid grid-cols-2 gap-3 text-sm">
                        <div><span className="text-foreground/60">적응증</span><p className="font-medium text-foreground">{smoIndication || "-"}</p></div>
                        <div><span className="text-foreground/60">임상시험 단계</span><p className="font-medium text-foreground">{smoTrialPhase || "-"}</p></div>
                        <div><span className="text-foreground/60">실시기관</span><p className="font-medium text-foreground">수도권 {smoSiteCount.capital || 0} / 지방 {smoSiteCount.local || 0}</p></div>
                        <div><span className="text-foreground/60">기관 유형</span><p className="font-medium text-foreground">{siteTypes.map((v) => siteTypeOptions.find((o) => o.value === v)?.label).join(", ") || "-"}</p></div>
                        <div><span className="text-foreground/60">목표 대상자 수</span><p className="font-medium text-foreground">{smoSubjectCount || "-"}명</p></div>
                        <div><span className="text-foreground/60">예상 등록 기간</span><p className="font-medium text-foreground">{smoEnrollmentPeriod || "-"}개월</p></div>
                        {crcCount && <div><span className="text-foreground/60">CRC 투입 인원</span><p className="font-medium text-foreground">{crcCount}명</p></div>}
                      </div>
                    </div>
                  )}
                  {serviceType === "insurance" && (
                    <div className="mt-4 rounded-lg bg-primary/5 p-4">
                      <h4 className="text-sm font-semibold text-foreground">기업보험 세부 정보</h4>
                      <div className="mt-2 grid grid-cols-2 gap-3 text-sm">
                        <div><span className="text-foreground/60">보험 종류</span><p className="font-medium text-foreground">{insuranceKindOptions.find((o) => o.value === insKind)?.label || "-"}</p></div>
                        {insKind !== "clinical" && <div className="col-span-2"><span className="text-foreground/60">내용</span><p className="whitespace-pre-line font-medium text-foreground">{insTargetScale || "-"}</p></div>}
                        {insKind === "clinical" && <div><span className="text-foreground/60">임상시험 단계</span><p className="font-medium text-foreground">{insTrialPhase || "-"}</p></div>}
                        {insKind === "clinical" && <div><span className="text-foreground/60">적응증</span><p className="font-medium text-foreground">{insIndication || "-"}</p></div>}
                        {insKind === "clinical" && <div><span className="text-foreground/60">대상자 수</span><p className="font-medium text-foreground">{insSubjectCount || "-"}명</p></div>}
                        {insKind === "clinical" && <div><span className="text-foreground/60">대상자 유형</span><p className="font-medium text-foreground">{subjectTypeOptions.find((o) => o.value === subjectType)?.label || "-"}</p></div>}
                        {insKind === "clinical" && <div className="col-span-2"><span className="text-foreground/60">실시기관명</span><p className="font-medium text-foreground">{insSiteNames || "-"}</p></div>}
                        <div><span className="text-foreground/60">예상 보험 기간</span><p className="font-medium text-foreground">{insurancePeriod || "-"}개월</p></div>
                        {(compensationPerPerson || compensationTotal) && <div><span className="text-foreground/60">보상 한도</span><p className="font-medium text-foreground">1인당 {compensationPerPerson || "-"} / 총 {compensationTotal || "-"}</p></div>}
                        {insContractorType && <div><span className="text-foreground/60">계약자</span><p className="font-medium text-foreground">{insContractorType === "individual" ? "개인" : "법인"}</p></div>}
                        {insContractorId && <div><span className="text-foreground/60">{insContractorType === "individual" ? "주민등록번호" : "사업자등록번호"}</span><p className="font-medium text-foreground">{insContractorId}</p></div>}
                        {preferredInsurers.length > 0 && <div><span className="text-foreground/60">선호 보험사</span><p className="font-medium text-foreground">{insurerLabel() || "-"}</p></div>}
                      </div>
                    </div>
                  )}
                  {serviceType === "ra" && (
                    <div className="mt-4 rounded-lg bg-primary/5 p-4">
                      <h4 className="text-sm font-semibold text-foreground">RA/인허가 세부 정보</h4>
                      <div className="mt-2 grid grid-cols-2 gap-3 text-sm">
                        {raDeviceGrade && <div><span className="text-foreground/60">의료기기 등급</span><p className="font-medium text-foreground">{raDeviceGrade}</p></div>}
                        {raDrugType && <div><span className="text-foreground/60">의약품 유형</span><p className="font-medium text-foreground">{raDrugTypeOptions.find((o) => o.value === raDrugType)?.label || "-"}</p></div>}
                        {phase && <div><span className="text-foreground/60">단계</span><p className="font-medium text-foreground">{phaseOptions.find((p) => p.value === phase)?.label || "-"}</p></div>}
                        <div className="col-span-2"><span className="text-foreground/60">제품 정보</span><p className="font-medium text-foreground">{raProductInfo || "-"}</p></div>
                      </div>
                    </div>
                  )}
                  {serviceType === "material" && (
                    <div className="mt-4 rounded-lg bg-primary/5 p-4">
                      <h4 className="text-sm font-semibold text-foreground">원료·첨가제 공급 세부 정보</h4>
                      <div className="mt-2 grid grid-cols-2 gap-3 text-sm">
                        <div><span className="text-foreground/60">원료 구분</span><p className="font-medium text-foreground">{materialKindOptions.find((o) => o.value === matKind)?.label || "-"}</p></div>
                        <div><span className="text-foreground/60">원료명</span><p className="font-medium text-foreground">{matName || "-"}</p></div>
                        <div><span className="text-foreground/60">등급</span><p className="font-medium text-foreground">{materialGradeOptions.find((o) => o.value === matGrade)?.label || "-"}</p></div>
                        <div><span className="text-foreground/60">필요 수량</span><p className="font-medium text-foreground">{matQty || "-"}</p></div>
                        {matDeliveryDate && <div><span className="text-foreground/60">납품 희망일</span><p className="font-medium text-foreground">{matDeliveryDate}</p></div>}
                        {matDocs.length > 0 && <div className="col-span-2"><span className="text-foreground/60">필요 서류</span><p className="font-medium text-foreground">{matDocs.join(", ")}</p></div>}
                      </div>
                    </div>
                  )}
                  {serviceType === "supply" && (
                    <div className="mt-4 rounded-lg bg-primary/5 p-4">
                      <h4 className="text-sm font-semibold text-foreground">소모품 공급 세부 정보</h4>
                      <div className="mt-2 grid grid-cols-2 gap-3 text-sm">
                        <div><span className="text-foreground/60">공급 유형</span><p className="font-medium text-foreground">{supplyTypeOptions.find((o) => o.value === supplyType)?.label || "-"}</p></div>
                        <div><span className="text-foreground/60">납품 수량</span><p className="font-medium text-foreground">{supplyQty || "-"}</p></div>
                        {supplyDeliveryDate && <div><span className="text-foreground/60">납품 희망일</span><p className="font-medium text-foreground">{supplyDeliveryDate}</p></div>}
                        {supplyDeliveryMethod && <div><span className="text-foreground/60">납품 방식</span><p className="font-medium text-foreground">{supplyDeliveryOptions.find((o) => o.value === supplyDeliveryMethod)?.label || "-"}</p></div>}
                        {printClinicalCode && <div><span className="text-foreground/60">임상코드번호</span><p className="font-medium text-foreground">{printClinicalCode}</p></div>}
                        {printSites && <div><span className="text-foreground/60">해당 기관</span><p className="font-medium text-foreground">{printSites}</p></div>}
                        {printItems.length > 0 && <div className="col-span-2"><span className="text-foreground/60">인쇄 품목</span><p className="font-medium text-foreground">{printItems.join(", ")}</p></div>}
                        {printDeliveryAddress && <div className="col-span-2"><span className="text-foreground/60">배송 장소</span><p className="font-medium text-foreground">{printDeliveryAddress}</p></div>}
                      </div>
                    </div>
                  )}
                  {serviceType === "marketing" && (
                    <div className="mt-4 rounded-lg bg-primary/5 p-4">
                      <h4 className="text-sm font-semibold text-foreground">마케팅 대행 세부 정보</h4>
                      {marketingSummary(mktTypes, mktAnswers).map((s) => (
                        <div key={s.key} className="mt-3">
                          <p className="text-sm font-semibold text-primary">{s.label}</p>
                          <div className="mt-1.5 grid grid-cols-1 gap-x-3 gap-y-2 text-sm sm:grid-cols-2">
                            {s.rows.map((r) => (
                              <div key={r.label}><span className="text-foreground/60">{r.label}</span><p className="font-medium text-foreground">{r.value}</p></div>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                  {serviceType === "cmo-cdmo" && (
                    <div className="mt-4 rounded-lg bg-primary/5 p-4">
                      <h4 className="text-sm font-semibold text-foreground">CMO/CDMO 세부 정보</h4>
                      <div className="mt-2 grid grid-cols-2 gap-3 text-sm">
                        <div><span className="text-foreground/60">구분</span><p className="font-medium text-foreground">{cmoCategoryOptions.find((c) => c.value === cmoCategory)?.label || "-"}</p></div>
                        <div><span className="text-foreground/60">생산 단계</span><p className="font-medium text-foreground">{cmoPhaseOptions.find((p) => p.value === cmoPhase)?.label || "-"}</p></div>
                        <div><span className="text-foreground/60">제형</span><p className="font-medium text-foreground">{formulationOptions.find((f) => f.value === formulation)?.label || "-"}</p></div>
                        <div><span className="text-foreground/60">Batch 수 / 생산 규모</span><p className="font-medium text-foreground">{batchCount || "-"}회 / {productionVolume || "-"}</p></div>
                        {gmpRequirements.length > 0 && (
                          <div className="col-span-2"><span className="text-foreground/60">GMP 인증</span><p className="font-medium text-foreground">{gmpRequirements.join(", ")}</p></div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
                <div>
                  <h3 className="text-base font-bold text-foreground">세부 요구사항</h3>
                  <div className="mt-3 grid grid-cols-2 gap-3 text-sm">
                    <div><span className="text-foreground/60">예산 범위</span><p className="font-medium text-foreground">{budget}</p></div>
                    <div><span className="text-foreground/60">우선순위</span><p className="font-medium text-foreground">{priorityOptions.find((p) => p.value === priority)?.label}</p></div>
                    <div><span className="text-foreground/60">희망 업무 시작일</span><p className="font-medium text-foreground">{new Date(startDate + "T00:00:00").toLocaleDateString("ko-KR", { year: "numeric", month: "long", day: "numeric" })}</p></div>
                  </div>
                  {attachment && (
                    <div className="mt-3 flex items-center gap-2 text-sm">
                      <svg className="h-4 w-4 text-foreground/60" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M18.375 12.739l-7.693 7.693a4.5 4.5 0 01-6.364-6.364l10.94-10.94A3 3 0 1119.5 7.372L8.552 18.32m.009-.01l-.01.01m5.699-9.941l-7.81 7.81a1.5 1.5 0 002.112 2.13" /></svg>
                      <span className="text-foreground/70">{attachment.name}</span>
                    </div>
                  )}
                  {additionalNotes && (
                    <div className="mt-3"><span className="text-sm text-foreground/60">추가 요구사항</span><p className="mt-0.5 text-sm text-foreground/70">{additionalNotes}</p></div>
                  )}
                </div>
              </div>
              <label className="mt-6 flex cursor-pointer items-start gap-2.5 rounded-xl border border-border bg-background p-4">
                <input type="checkbox" checked={identityChecked} onChange={(e) => setIdentityChecked(e.target.checked)}
                  className="mt-0.5 h-4 w-4 flex-shrink-0 accent-primary" />
                <span className="text-sm leading-relaxed text-foreground/80">
                  제목과 직접 쓴 내용에 <b>회사명·제품 브랜드명·담당자 연락처</b> 등 우리 회사를 알 수 있는 정보가 없는지 확인했습니다.
                  <span className="block text-xs text-foreground/50">의뢰 내용은 매칭 전에도 해당 분야 파트너사에게 공개되고, 회사명과 연락처는 최종 매칭 후에만 공개됩니다.</span>
                </span>
              </label>
            </div>
          )}
        </div>

        {/* 하단 버튼. 모바일에선 화면 아래에 붙여 둔다 — 입력이 길어
            버튼을 찾으러 끝까지 스크롤하지 않아도 되게. */}
        <div className="sticky bottom-0 z-30 -mx-4 mt-6 flex items-center justify-between gap-2 border-t border-border bg-muted/95 px-4 py-3 backdrop-blur sm:static sm:mx-0 sm:border-0 sm:bg-transparent sm:px-0 sm:py-0 sm:backdrop-blur-none">
          <div className="flex gap-2">
            {step > 1 && !(editRequestId && step <= 2) && (
              <button onClick={() => setStep(step - 1)}
                className="inline-flex h-11 sm:min-w-[128px] items-center justify-center gap-2 rounded-lg bg-slate-700 px-3 text-sm sm:px-5 font-semibold text-white shadow-sm transition-colors hover:bg-slate-900">
                <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" /></svg>
                이전 단계
              </button>
            )}
            {step > 1 && (
              <button onClick={saveDraft}
                className="inline-flex h-11 sm:min-w-[128px] items-center justify-center rounded-lg border border-border px-3 text-sm sm:px-5 font-semibold text-amber-600 transition-colors hover:bg-amber-50">
                임시저장
              </button>
            )}
          </div>

          {step < 4 ? (
            <button onClick={handleNext}
              className="inline-flex h-11 sm:min-w-[128px] items-center justify-center rounded-lg bg-primary px-5 text-sm sm:px-6 font-semibold text-white transition-colors hover:bg-primary-dark">
              다음 단계
            </button>
          ) : (
            <button onClick={handleSubmit} aria-disabled={!identityChecked}
              className={`inline-flex h-11 sm:min-w-[128px] items-center justify-center gap-2 rounded-lg bg-primary px-5 text-sm sm:px-6 font-semibold text-white transition-colors hover:bg-primary-dark ${identityChecked ? "" : "opacity-50"}`}>
              <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 12L3.269 3.126A59.768 59.768 0 0121.485 12 59.77 59.77 0 013.27 20.876L5.999 12zm0 0h7.5" /></svg>
              {editRequestId ? "수정 완료" : "견적 요청 제출"}
            </button>
          )}
        </div>
      </div>

      {/* 파트너사에게 보이는 화면 미리보기. 파트너사 「받은의뢰관리」 상세와 같은
          부품(RequestDescription)을 쓴다. */}
      {showPreview && (() => {
        const { publicLines, privateLines } = splitPrivateLines(buildLines());
        const risks = identityRisks().map((r) => r.text);
        const category = serviceTypes.find((t) => t.id === serviceType)?.label ?? "";
        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={() => setShowPreview(false)}>
            <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white p-6 shadow-xl" onClick={(e) => e.stopPropagation()}>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold text-primary">미리보기 · 파트너사에게 보이는 화면</p>
                  <p className="mt-0.5 text-xs text-foreground/50">노란색은 회사가 드러날 수 있는 부분입니다.</p>
                </div>
                <button type="button" onClick={() => setShowPreview(false)} className="rounded-lg p-1 text-foreground/60 hover:bg-muted" aria-label="닫기">
                  <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
                </button>
              </div>
              <div className="mt-5 space-y-4">
                <span className="inline-block rounded-lg bg-muted px-2.5 py-1 text-xs font-medium text-foreground/60">{category}</span>
                <h3 className="text-lg font-bold text-foreground">{mark(projectName, risks)}</h3>
                <div className="grid grid-cols-2 gap-4">
                  <div className="rounded-xl border border-border p-4">
                    <p className="text-sm text-foreground/60">의뢰사</p>
                    <p className="mt-1 text-base font-semibold text-foreground">의뢰사 비공개 <span className="text-xs font-normal text-foreground/60">(매칭 성사 후 공개)</span></p>
                  </div>
                  <div className="rounded-xl border border-border p-4">
                    <p className="text-sm text-foreground/60">예산</p>
                    <p className="mt-1 text-base font-semibold text-primary">{budget || "-"}</p>
                  </div>
                  <div className="rounded-xl border border-border p-4">
                    <p className="text-sm text-foreground/60">희망 마감일</p>
                    <p className="mt-1 text-base font-semibold text-foreground">{startDate ? new Date(startDate + "T00:00:00").toLocaleDateString("ko-KR") : "미정"}</p>
                  </div>
                  <div className="rounded-xl border border-border p-4">
                    <p className="text-sm text-foreground/60">등록일</p>
                    <p className="mt-1 text-base font-semibold text-foreground">{new Date().toLocaleDateString("ko-KR")}</p>
                  </div>
                </div>
                <RequestDescription description={publicLines.join("\n")} risks={risks} />
                {(privateLines.length > 0 || attachment) && (
                  <div className="rounded-xl border border-dashed border-emerald-300 bg-emerald-50/50 p-4">
                    <p className="text-sm font-semibold text-emerald-800">매칭 확정 후에만 공개되는 정보</p>
                    <p className="mt-0.5 text-xs text-emerald-800/70">아래 내용은 지금 파트너사에게 보이지 않고, 최종 매칭된 한 곳에만 공개됩니다.</p>
                    <ul className="mt-2 space-y-1 text-sm text-foreground/70">
                      {privateLines.map((l) => <li key={l}>{l}</li>)}
                      {attachment && <li>첨부파일: {attachment.name}</li>}
                    </ul>
                  </div>
                )}
              </div>
              <div className="mt-6 flex justify-end">
                <button type="button" onClick={() => setShowPreview(false)}
                  className="rounded-lg bg-primary px-5 py-2.5 text-sm font-semibold text-white hover:bg-primary-dark">확인</button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* 임시저장 불러오기 모달 */}
      {showDraftModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="mx-4 w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl">
            <h3 className="text-lg font-bold text-foreground">임시저장된 의뢰서</h3>
            <p className="mt-2 text-sm text-foreground/60">이전에 작성 중이던 견적 요청서가 있습니다.</p>
            {pendingDraft && (() => {
              try {
                const d = JSON.parse(pendingDraft);
                return (
                  <div className="mt-3 rounded-lg bg-muted p-3 text-sm">
                    {d.projectName && <p className="font-medium text-foreground">{d.projectName}</p>}
                    {d.serviceType && <p className="mt-1 text-xs text-foreground/50">서비스: {serviceTypes.find((s) => s.id === d.serviceType)?.label || d.serviceType}</p>}
                  </div>
                );
              } catch { return null; }
            })()}
            <div className="mt-5 flex flex-col gap-2">
              <button onClick={() => {
                if (pendingDraft) applyFormData(JSON.parse(pendingDraft));
                setShowDraftModal(false);
                setPendingDraft(null);
              }} className="w-full rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-primary-dark">
                이어서 작성하기
              </button>
              <button onClick={() => {
                clearDraft();
                setShowDraftModal(false);
                setPendingDraft(null);
              }} className="w-full rounded-lg border border-border px-4 py-2.5 text-sm font-medium text-foreground/60 transition-colors hover:bg-muted">
                새로 작성하기
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ── 비공개 매칭 도우미 ─────────────────────────────────────────

// 매칭 확정 후에만 공개하는 칸(54단계). 적는 순간 의뢰사가 드러난다.
// 기업보험 사업자등록번호는 보험사 견적에 필요해 여기 넣지 않는다.
const PRIVATE_LABELS = ["실시기관명", "임상코드번호", "해당 기관", "배송 장소"];
const PRIVATE_KEYS = ["insSiteNames", "printClinicalCode", "printSites", "printDeliveryAddress"];

function splitPrivateLines(lines: string[]) {
  const isPrivate = (l: string) => PRIVATE_LABELS.some((p) => l.startsWith(`${p}: `));
  // 주민등록번호는 어디에도 남기지 않는다(예전 임시저장에 남아 있을 수 있다).
  const kept = lines.filter((l) => !l.startsWith("주민등록번호:"));
  return { publicLines: kept.filter((l) => !isPrivate(l)), privateLines: kept.filter(isPrivate) };
}

function splitPrivateData(data: Record<string, unknown>) {
  const publicData: Record<string, unknown> = {};
  const privateData: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(data)) {
    if (PRIVATE_KEYS.includes(k)) privateData[k] = v;
    else publicData[k] = v;
  }
  if (publicData.insContractorType === "individual") delete publicData.insContractorId;
  return { publicData, privateData };
}

// 2단계 머리의 안내. 글을 쓰기 전에 한 번 알린다.
// 직접 쓰는 칸 아래에 붙는 한 줄 안내. 위의 큰 안내(PublicNotice)는 한 번
// 읽고 지나가므로, 글을 쓰는 자리에서 다시 알린다.
function PublicHint({ contact = false }: { contact?: boolean }) {
  return (
    <p className="mt-1 text-xs text-amber-600">
      매칭 전 파트너사에게 공개됩니다. 회사명·제품 브랜드명{contact ? "·담당자 연락처" : ""}는 적지 마세요.
    </p>
  );
}

function PublicNotice() {
  return (
    <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3">
      <p className="text-sm font-semibold text-amber-800">직접 쓰는 내용은 매칭 전에 파트너사에게 공개됩니다</p>
      <p className="mt-0.5 text-xs leading-relaxed text-amber-800/80">
        회사명과 연락처는 최종 매칭 후에만 공개됩니다. 제목이나 설명에 회사명·제품 브랜드명·담당자 연락처를 적으면
        그 전에 회사가 드러납니다. 「매칭 확정 후 공개」 표시가 있는 칸은 매칭된 한 곳에만 보입니다.
      </p>
    </div>
  );
}
