// 마케팅 대행 의뢰서의 유형과 유형별 질문.
//
// 운영자가 정리한 「Chaja Marketing Service list.xlsx」를 그대로 옮긴 것이다.
// 화면에 그리는 일, 빠진 칸을 찾는 일, 의뢰서 본문을 만드는 일이 모두 이
// 정의 하나를 본다. 항목을 고칠 일이 생기면 여기만 고치면 된다.
//
// 엑셀에서 뺀 것: 모든 유형의 「예상 총예산」, 디지털 마케팅의 「희망 시작
// 시점」, 환자 지원 프로그램의 「예상 운영 예산」과 운영 기간 중 시작 시점.
// 의뢰서 3단계의 예산·희망 업무 시작일과 같은 질문이라 두 번 묻지 않는다.
// 희망 업무 시작일은 의뢰 마감일이기도 해서 전광판 집계에 들어간다.
//
// 「희망 일정」은 남겼다. 행사가 열리는 날이라, 대행 업무를 시작하는 날과
// 다르다 — 심포지엄은 몇 달 전부터 준비를 시작한다.

import { eul } from "@/lib/text";

export type MarketingAnswer = string | string[];
export type MarketingAnswers = Record<string, Record<string, MarketingAnswer>>;

export type MarketingField = {
  key: string;
  label: string;
  // date는 달력으로 고른다. 비워 둘 수 있다(미정).
  kind: "text" | "date" | "single" | "multi";
  options?: string[];
  placeholder?: string;
  // 이 선택지를 고르면 옆에 칸을 하나 더 연다("여러 회" → 횟수, "기타" → 내용).
  // 값은 `${key}__extra`에 담긴다.
  extra?: { when: string[]; placeholder: string; numeric?: boolean };
  // 선택과 함께 글자도 받는 항목(개최 지역·장소). 값은 `${key}__text`.
  // when에 든 선택지를 골랐을 때만 칸을 연다.
  text?: { placeholder: string; when: string[] };
  // 다른 항목에서 이 중 하나를 골랐을 때만 묻는다.
  showIf?: { field: string; anyOf: string[] };
  // 처음 글자 칸 하나만 필수다. 나머지 글자 칸은 「미정」이 흔한 것들이라
  // 비워 둘 수 있다. 선택 항목은 모두 「미정」「상담 후 결정」 같은 빠져나갈
  // 선택지가 있으므로 모두 필수로 둔다.
  required?: boolean;
};

export type MarketingType = {
  key: string;
  label: string;
  short: string;
  desc: string;
  icon: string; // heroicons outline path
  fields: MarketingField[];
};

// 함께 고를 수 없는 선택지. 「상담 후 결정」과 「의뢰 범위: 행사장 섭외」를
// 동시에 고르면 무엇을 맡기는지 알 수 없다. 이것을 누르면 다른 것이
// 꺼지고, 다른 것을 누르면 이것이 꺼진다.
export const EXCLUSIVE_OPTIONS = new Set(["상담 후 결정", "별도 산출물 불필요"]);

// 「의뢰 범위」는 다른 분야의 「위탁업무」 자리를 대신한다. 파트너사가 견적을
// 쓸 때 업무범위가 의뢰서의 위탁업무 줄에서 만들어지기 때문이다.
const SCOPE = "scope";

const AUDIENCE: MarketingField = {
  key: "audience", label: "참석 대상", kind: "multi",
  options: ["의료진", "업계 관계자", "일반 소비자", "사내 임직원", "기타"],
  extra: { when: ["기타"], placeholder: "기타 참석 대상" },
};
const HEADCOUNT: MarketingField = {
  key: "headcount", label: "예상 참석 인원", kind: "single",
  options: ["50명 미만", "50~100명 미만", "100~300명 미만", "300명 이상", "미정"],
};
const SESSIONS: MarketingField = {
  key: "sessions", label: "진행 횟수", kind: "single",
  options: ["1회", "여러 회", "미정"],
  extra: { when: ["여러 회"], placeholder: "예상 횟수", numeric: true },
};
const VENUE: MarketingField = {
  key: "venue", label: "개최 지역·장소", kind: "single",
  options: ["장소 확정", "장소 섭외 필요", "미정"],
  text: { placeholder: "희망 지역 또는 장소 (예: 서울 강남)", when: ["장소 확정", "장소 섭외 필요"] },
};

export const MARKETING_TYPES: MarketingType[] = [
  {
    key: "webinar",
    label: "웨비나",
    short: "웨비나",
    desc: "온라인 실시간·녹화 송출",
    icon: "m15.75 10.5 4.72-4.72a.75.75 0 0 1 1.28.53v11.38a.75.75 0 0 1-1.28.53l-4.72-4.72M4.5 18.75h9a2.25 2.25 0 0 0 2.25-2.25v-9a2.25 2.25 0 0 0-2.25-2.25h-9A2.25 2.25 0 0 0 2.25 7.5v9a2.25 2.25 0 0 0 2.25 2.25Z",
    fields: [
      { key: "topic", label: "행사 주제 / 제품 분야", kind: "text", required: true, placeholder: "예: 고혈압 신약 런칭 웨비나" },
      AUDIENCE,
      HEADCOUNT,
      { key: "format", label: "진행 방식", kind: "single", options: ["실시간 웨비나", "사전 녹화 송출", "실시간·녹화 혼합", "상담 후 결정"] },
      SESSIONS,
      { key: "date", label: "진행 희망 일정", kind: "date" },
      { key: SCOPE, label: "의뢰 범위", kind: "multi",
        options: ["전체 기획·운영", "촬영·송출", "스튜디오 섭외", "디자인 제작", "참석자 모집·홍보", "등록·참석자 관리", "상담 후 결정"] },
      { key: "deliverables", label: "희망 산출물", kind: "multi",
        options: ["행사 녹화본", "편집 영상", "하이라이트·숏폼 영상", "다시보기(VOD) 제공", "참석·시청 통계 보고서", "설문·Q&A 결과 정리", "별도 산출물 불필요", "상담 후 결정"] },
    ],
  },
  {
    key: "symposium",
    label: "오프라인 심포지엄",
    short: "심포지엄",
    desc: "행사장 개최·현장 운영",
    icon: "M12 18.75a6 6 0 0 0 6-6v-1.5m-6 7.5a6 6 0 0 1-6-6v-1.5m6 7.5v3.75m-3.75 0h7.5M12 15.75a3 3 0 0 1-3-3V4.5a3 3 0 1 1 6 0v8.25a3 3 0 0 1-3 3Z",
    fields: [
      { key: "topic", label: "행사 주제 / 제품 분야", kind: "text", required: true, placeholder: "예: 2027 당뇨 치료 심포지엄" },
      AUDIENCE,
      HEADCOUNT,
      { key: "format", label: "진행 방식", kind: "single", options: ["오프라인", "온·오프라인 병행", "상담 후 결정"] },
      SESSIONS,
      { key: "date", label: "행사 희망 일정", kind: "date" },
      VENUE,
      { key: SCOPE, label: "의뢰 범위", kind: "multi",
        options: ["전체 기획·운영", "행사장 섭외", "현장 운영", "무대·음향·영상", "디자인·제작물", "참석자 모집·초청", "등록·참석자 관리", "온라인 송출", "상담 후 결정"] },
      { key: "deliverables", label: "희망 산출물", kind: "multi",
        options: ["행사 사진", "행사 녹화본", "편집·하이라이트 영상", "참석 현황 보고서", "설문·Q&A 결과 정리", "행사 운영 결과 보고서", "별도 산출물 불필요", "상담 후 결정"] },
    ],
  },
  {
    key: "meeting",
    label: "소규모 미팅(ABM·RTM)",
    short: "소규모 미팅",
    desc: "자문회의·라운드테이블",
    icon: "M18 18.72a9.094 9.094 0 0 0 3.741-.479 3 3 0 0 0-4.682-2.72m.94 3.198.001.031c0 .225-.012.447-.037.666A11.944 11.944 0 0 1 12 21c-2.17 0-4.207-.576-5.963-1.584A6.062 6.062 0 0 1 6 18.719m12 0a5.971 5.971 0 0 0-.941-3.197m0 0A5.995 5.995 0 0 0 12 12.75a5.995 5.995 0 0 0-5.058 2.772m0 0a3 3 0 0 0-4.681 2.72 8.986 8.986 0 0 0 3.74.477m.94-3.197a5.971 5.971 0 0 0-.94 3.197M15 6.75a3 3 0 1 1-6 0 3 3 0 0 1 6 0Zm6 3a2.25 2.25 0 1 1-4.5 0 2.25 2.25 0 0 1 4.5 0Zm-13.5 0a2.25 2.25 0 1 1-4.5 0 2.25 2.25 0 0 1 4.5 0Z",
    fields: [
      { key: "topic", label: "미팅 주제 / 제품 분야", kind: "text", required: true, placeholder: "예: 항암제 적응증 확대 자문회의" },
      { key: "meetingType", label: "미팅 유형", kind: "single",
        options: ["ABM(자문회의)", "RTM(라운드테이블 미팅)", "기타", "상담 후 결정"],
        extra: { when: ["기타"], placeholder: "미팅 유형" } },
      { key: "audience", label: "참석 대상", kind: "multi",
        options: ["의료진", "업계 전문가·관계자", "기타"],
        extra: { when: ["기타"], placeholder: "기타 참석 대상" } },
      { key: "headcount", label: "예상 참석 인원", kind: "single",
        options: ["10명 미만", "10~20명 미만", "20~30명 미만", "30명 이상", "미정"] },
      SESSIONS,
      { key: "date", label: "미팅 희망 일정", kind: "date" },
      VENUE,
      { key: SCOPE, label: "의뢰 범위", kind: "multi",
        options: ["전체 기획·운영", "장소·식음료 준비", "참석자 초청·일정 조율", "현장 운영", "발표자료·제작물 준비", "회의록·결과 보고서 작성", "상담 후 결정"] },
      { key: "deliverables", label: "희망 산출물", kind: "multi",
        options: ["행사 사진", "회의 녹음·녹화본", "회의록", "주요 의견·자문 결과 요약 보고서", "별도 산출물 불필요", "상담 후 결정"] },
    ],
  },
  {
    key: "booth",
    label: "학회 부스 운영",
    short: "학회 부스",
    desc: "부스 확보·시공·현장 운영",
    icon: "M13.5 21v-7.5a.75.75 0 0 1 .75-.75h3a.75.75 0 0 1 .75.75V21m-4.5 0H2.36m11.14 0H18m0 0h3.64m-1.39 0V9.349M3.75 21V9.349m0 0a3.001 3.001 0 0 0 3.75-.615A2.993 2.993 0 0 0 9.75 9.75c.896 0 1.7-.393 2.25-1.016a2.993 2.993 0 0 0 2.25 1.016c.896 0 1.7-.393 2.25-1.015a3.001 3.001 0 0 0 3.75.614m-16.5 0a3.004 3.004 0 0 1-.621-4.72l1.189-1.19A1.5 1.5 0 0 1 5.378 3h13.243a1.5 1.5 0 0 1 1.06.44l1.19 1.189a3 3 0 0 1-.621 4.72M6.75 18h3.75a.75.75 0 0 0 .75-.75V13.5a.75.75 0 0 0-.75-.75H6.75a.75.75 0 0 0-.75.75v3.75c0 .414.336.75.75.75Z",
    fields: [
      { key: "topic", label: "홍보 제품·서비스 분야", kind: "text", required: true, placeholder: "예: 비만 치료제" },
      { key: "conference", label: "학회명", kind: "text", placeholder: "예: 대한내과학회 추계학술대회 · 미정이면 비워두세요" },
      { key: "date", label: "참가 일정", kind: "date" },
      { key: "place", label: "개최 장소", kind: "text", placeholder: "행사장명 또는 지역 · 미정이면 비워두세요" },
      { key: "secured", label: "부스 확보 여부", kind: "single", options: ["확보 완료", "신청 중", "신청·확보 지원 필요", "미정"] },
      { key: "size", label: "부스 규모", kind: "single",
        options: ["1부스", "2부스", "3부스 이상", "미정"],
        extra: { when: ["3부스 이상"], placeholder: "부스 수", numeric: true } },
      { key: "boothType", label: "부스 형태", kind: "single", options: ["기본 제공 부스 활용", "별도 디자인·시공", "상담 후 결정"] },
      { key: SCOPE, label: "의뢰 범위", kind: "multi",
        options: ["전체 기획·운영", "부스 디자인·시공·철거", "현장 운영 인력", "홍보물·기념품 제작", "영상·디지털 콘텐츠 제작", "방문객 이벤트·설문", "상담 후 결정"] },
      { key: "deliverables", label: "희망 산출물", kind: "multi",
        options: ["부스 설치·현장 사진", "현장 영상", "방문객·상담 실적 보고서", "설문·이벤트 결과 정리", "부스 운영 결과 보고서", "별도 산출물 불필요", "상담 후 결정"] },
    ],
  },
  {
    key: "psp",
    label: "환자 지원 프로그램(PSP·PAP)",
    short: "환자 지원",
    desc: "PSP·PAP 기획·운영",
    icon: "M21 8.25c0-2.485-2.099-4.5-4.688-4.5-1.935 0-3.597 1.126-4.312 2.733-.715-1.607-2.377-2.733-4.313-2.733C5.1 3.75 3 5.765 3 8.25c0 7.22 9 12 9 12s9-4.78 9-12Z",
    fields: [
      { key: "topic", label: "대상 질환 / 제품 분야", kind: "text", required: true, placeholder: "예: 류마티스 관절염 / 주사제" },
      { key: "programType", label: "프로그램 유형", kind: "single", options: ["PSP", "PAP", "PSP·PAP 통합", "상담 후 결정"] },
      { key: "pspKinds", label: "PSP 세부 유형", kind: "multi",
        options: ["콜센터", "간호사 방문프로그램", "병원 방문프로그램", "의료진 교육프로그램", "캠페인", "기타", "상담 후 결정"],
        extra: { when: ["기타"], placeholder: "기타 PSP 유형" },
        showIf: { field: "programType", anyOf: ["PSP", "PSP·PAP 통합"] } },
      { key: "stage", label: "추진 단계", kind: "single", options: ["신규 프로그램 기획", "기존 프로그램 운영 대행", "기존 프로그램 개선·확대"] },
      { key: "patients", label: "예상 참여 환자 수", kind: "text", placeholder: "전체 운영 기간의 예상 등록 인원 · 미정이면 비워두세요" },
      { key: "region", label: "운영 지역", kind: "single",
        options: ["전국", "특정 지역", "미정"],
        extra: { when: ["특정 지역"], placeholder: "운영 지역" } },
      { key: "period", label: "운영 기간", kind: "text", placeholder: "예: 12개월 · 미정이면 비워두세요" },
      { key: "process", label: "신청·동의·심사 진행 방식", kind: "single", options: ["온라인", "오프라인", "온·오프라인 병행", "상담 후 결정"] },
      { key: "onlineScope", label: "온라인 처리 필요 범위", kind: "multi",
        options: ["참여 신청", "전자 동의", "증빙서류 제출", "심사·보완 요청", "결과·환급 안내", "상담 후 결정"],
        showIf: { field: "process", anyOf: ["온라인", "온·오프라인 병행"] } },
      { key: "onlineChannel", label: "희망 온라인 채널", kind: "multi",
        options: ["카카오톡 연계", "웹·모바일 페이지", "전용 앱", "기존 시스템 활용", "업체 제안 요청"],
        showIf: { field: "process", anyOf: ["온라인", "온·오프라인 병행"] } },
      { key: "papRefund", label: "PAP 예상 환급 규모", kind: "text",
        placeholder: "월평균 환급 총액 / 월 최대 예상 환급액 · 미정이면 비워두세요",
        showIf: { field: "programType", anyOf: ["PAP", "PSP·PAP 통합"] } },
      { key: "papPayment", label: "PAP 환급금 집행 방식", kind: "single",
        options: ["의뢰사 직접 지급", "의뢰사 사전 입금 후 대행사 지급", "대행사 선지급 후 정산", "상담 후 결정"],
        showIf: { field: "programType", anyOf: ["PAP", "PSP·PAP 통합"] } },
      { key: SCOPE, label: "의뢰 범위", kind: "multi",
        options: ["전체 기획·운영", "프로그램 기획", "운영 대행", "운영 시스템 구축", "상담 후 결정"] },
      { key: "deliverables", label: "희망 산출물", kind: "multi",
        options: ["프로그램 운영 매뉴얼", "환자·의료진 교육자료", "등록·참여·이용 현황 보고서", "상담·방문·교육 활동 보고서", "신청·심사·환급 현황 보고서", "환급금 정산서", "만족도 조사 결과", "별도 산출물 불필요", "상담 후 결정"] },
    ],
  },
  {
    key: "digital",
    label: "디지털 마케팅",
    short: "디지털",
    desc: "광고·콘텐츠·채널 운영",
    icon: "M10.34 15.84c-.688-.06-1.386-.09-2.09-.09H7.5a4.5 4.5 0 1 1 0-9h.75c.704 0 1.402-.03 2.09-.09m0 9.18c.253.962.584 1.892.985 2.783.247.55.06 1.21-.463 1.511l-.657.38c-.551.318-1.26.117-1.527-.461a20.845 20.845 0 0 1-1.44-4.282m3.102.069a18.03 18.03 0 0 1-.59-4.59c0-1.586.205-3.124.59-4.59m0 9.18a23.848 23.848 0 0 1 8.835 2.535M10.34 6.66a23.847 23.847 0 0 0 8.835-2.535m0 0A23.74 23.74 0 0 0 18.795 3m.38 1.125a23.91 23.91 0 0 1 1.014 5.395m-1.014 8.855c-.118.38-.245.754-.38 1.125m.38-1.125a23.91 23.91 0 0 0 1.014-5.395m0-3.46c.495.413.811 1.035.811 1.73 0 .695-.316 1.317-.811 1.73m0-3.46a24.347 24.347 0 0 1 0 3.46",
    fields: [
      { key: "topic", label: "홍보 제품·서비스 분야", kind: "text", required: true, placeholder: "예: 탈모 치료제" },
      { key: "purpose", label: "마케팅 목적", kind: "multi",
        options: ["브랜드·제품 인지도 향상", "질환 인식·정보 제공", "방문·유입 확대", "회원·참여자 모집", "문의·상담·구매 유도", "상담 후 결정"] },
      { key: "target", label: "주요 타깃", kind: "multi",
        options: ["의료진", "환자·보호자", "일반 소비자", "업계 관계자", "기타"],
        extra: { when: ["기타"], placeholder: "기타 타깃" } },
      { key: SCOPE, label: "의뢰 범위", kind: "multi",
        options: ["전체 전략·기획·운영", "온라인 광고 집행", "콘텐츠 제작", "채널 운영", "웹페이지·랜딩페이지 제작", "성과 분석", "상담 후 결정"] },
      { key: "channels", label: "희망 채널", kind: "multi",
        options: ["네이버", "구글", "유튜브", "인스타그램·페이스북", "카카오", "의료진 전용 플랫폼", "기타", "업체 제안 요청"],
        extra: { when: ["기타"], placeholder: "기타 채널" } },
      { key: "assets", label: "기존 채널·자료 보유 여부", kind: "multi",
        options: ["운영 중인 채널·웹사이트 있음", "활용 가능한 콘텐츠·소재 있음", "신규 구축·제작 필요", "상담 후 결정"] },
      { key: "period", label: "예상 운영 기간", kind: "single",
        options: ["1개월 미만", "1~3개월 미만", "3~6개월 미만", "6~12개월 미만", "12개월 이상", "미정"] },
      { key: "deliverables", label: "희망 산출물", kind: "multi",
        options: ["제작 콘텐츠·광고 소재", "웹·랜딩페이지", "콘텐츠 게시·채널 운영 내역", "광고 집행·성과 보고서", "웹·랜딩페이지 유입·전환 분석 보고서", "종합 결과·개선 제안서", "별도 산출물 불필요", "상담 후 결정"] },
    ],
  },
  {
    // 2026-12-09 추가. 임상용 인쇄물(ICF/CRF)은 소모품 공급 분야에 있다.
    // 여기는 제품 홍보용 인쇄물이다.
    key: "print",
    label: "인쇄물 제작",
    short: "인쇄물",
    desc: "브로셔·리플렛·포스터 등",
    icon: "M6.72 13.829c-.24.03-.48.062-.72.096m.72-.096a42.415 42.415 0 0 1 10.56 0m-10.56 0L6.34 18m10.94-4.171c.24.03.48.062.72.096m-.72-.096L17.66 18m0 0 .229 2.523a1.125 1.125 0 0 1-1.12 1.227H7.231c-.662 0-1.18-.568-1.12-1.227L6.34 18m11.318 0h1.091A2.25 2.25 0 0 0 21 15.75V9.456c0-1.081-.768-2.015-1.837-2.175a48.055 48.055 0 0 0-1.913-.247M6.34 18H5.25A2.25 2.25 0 0 1 3 15.75V9.456c0-1.081.768-2.015 1.837-2.175a48.041 48.041 0 0 1 1.913-.247m10.5 0a48.536 48.536 0 0 0-10.5 0m10.5 0V3.375c0-.621-.504-1.125-1.125-1.125h-8.25c-.621 0-1.125.504-1.125 1.125v3.659M18 10.5h.008v.008H18V10.5Zm-3 0h.008v.008H15V10.5Z",
    fields: [
      { key: "topic", label: "제품 분야 / 인쇄물 용도", kind: "text", required: true, placeholder: "예: 고지혈증 치료제 제품 브로셔" },
      { key: "printKinds", label: "인쇄물 종류", kind: "multi",
        options: ["브로셔", "리플렛·전단", "포스터", "배너·X배너", "카탈로그·책자", "기타"],
        extra: { when: ["기타"], placeholder: "기타 인쇄물 종류" } },
      { key: "target", label: "배포 대상", kind: "multi",
        options: ["의료진", "환자·보호자", "일반 소비자", "업계 관계자", "사내 임직원", "기타"],
        extra: { when: ["기타"], placeholder: "기타 배포 대상" } },
      { key: "quantity", label: "예상 수량", kind: "text", placeholder: "예: 브로셔 1,000부, 포스터 50장 · 미정이면 비워두세요" },
      { key: "spec", label: "규격·사양", kind: "single",
        options: ["사양 확정", "업체 제안 요청", "미정"],
        text: { placeholder: "규격·용지·페이지 수 (예: A4 3단 접지, 아트지 200g)", when: ["사양 확정"] } },
      { key: "design", label: "디자인", kind: "single",
        options: ["디자인 파일 있음(인쇄만)", "기존 디자인 수정", "신규 디자인 필요", "상담 후 결정"] },
      { key: "date", label: "납품 희망 일정", kind: "date" },
      { key: "delivery", label: "납품 방식", kind: "single",
        options: ["한 곳 일괄 납품", "여러 곳 분산 배송", "미정"],
        text: { placeholder: "납품 지역 (예: 서울)", when: ["한 곳 일괄 납품", "여러 곳 분산 배송"] } },
      { key: SCOPE, label: "의뢰 범위", kind: "multi",
        options: ["기획·문안 작성", "디자인", "인쇄·후가공", "의약품 광고 심의 대응", "납품·배송", "상담 후 결정"] },
      { key: "deliverables", label: "희망 산출물", kind: "multi",
        options: ["인쇄물 완제품", "디자인 원본 파일", "PDF(디지털 배포용)", "별도 산출물 불필요", "상담 후 결정"] },
    ],
  },
];

// 예전 의뢰서에 남아 있는 유형. 새로 고를 수는 없지만, 이미 올라온 의뢰를
// 읽을 때 이름이 비지 않도록 둔다(2026-11 개편 전 CSO 의뢰가 매칭 완료 상태로 있다).
export const LEGACY_MARKETING_LABELS: Record<string, string> = {
  cso: "CSO(영업대행)",
  patient: "환자유치 프로그램",
  data: "데이터 구독",
  other: "기타",
};

export function marketingTypeLabel(key: string): string {
  return MARKETING_TYPES.find((t) => t.key === key)?.label ?? LEGACY_MARKETING_LABELS[key] ?? key;
}

// 저장된 의뢰의 유형 목록. 개편 전에는 mktType 하나만 문자열로 저장했다.
export function marketingTypesOf(formData: unknown): string[] {
  const d = (formData ?? {}) as Record<string, unknown>;
  if (Array.isArray(d.mktTypes)) return d.mktTypes.map(String).filter(Boolean);
  return d.mktType ? [String(d.mktType)] : [];
}

function typeOf(key: string) {
  return MARKETING_TYPES.find((t) => t.key === key);
}

export function isFieldVisible(field: MarketingField, answers: Record<string, MarketingAnswer>): boolean {
  if (!field.showIf) return true;
  const v = answers[field.showIf.field];
  const picked = Array.isArray(v) ? v : v ? [v] : [];
  return picked.some((p) => field.showIf!.anyOf.includes(p));
}

function picked(v: MarketingAnswer | undefined): string[] {
  return Array.isArray(v) ? v : v ? [v] : [];
}

// 2027-03-15 → 2027년 3월 15일(월). 달력 이전에 글로 적은 값(「2027년 3월 중」)은 그대로 둔다.
export function formatDate(v: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return v;
  const d = new Date(v + "T00:00:00");
  if (Number.isNaN(d.getTime())) return v;
  const w = "일월화수목금토"[d.getDay()];
  return `${d.getFullYear()}년 ${d.getMonth() + 1}월 ${d.getDate()}일(${w})`;
}

/** 선택에 딸린 입력칸이 지금 열려 있는지. 닫힌 칸에 남은 글자는 의뢰서에 싣지 않는다. */
export function isTextVisible(field: MarketingField, answers: Record<string, MarketingAnswer>): boolean {
  if (!field.text) return false;
  return picked(answers[field.key]).some((p) => field.text!.when.includes(p));
}

/** 빠진 칸이 있으면 사용자에게 보여줄 문구를, 없으면 null. */
export function validateMarketing(types: string[], answers: MarketingAnswers): string | null {
  if (types.length === 0) return "마케팅 유형을 하나 이상 선택해주세요.";
  for (const key of types) {
    const t = typeOf(key);
    if (!t) continue;
    const a = answers[key] ?? {};
    for (const f of t.fields) {
      if (!isFieldVisible(f, a)) continue;
      const v = a[f.key];
      if (f.kind === "text" || f.kind === "date") {
        if (f.required && !String(v ?? "").trim()) return `[${t.short}] ${f.label}${eul(f.label)} 입력해주세요.`;
        continue;
      }
      const sel = picked(v);
      if (sel.length === 0) return `[${t.short}] ${f.label}${eul(f.label)} 선택해주세요.`;
      if (f.extra && sel.some((s) => f.extra!.when.includes(s)) && !String(a[`${f.key}__extra`] ?? "").trim()) {
        return `[${t.short}] ${f.extra.placeholder}${eul(f.extra.placeholder)} 입력해주세요.`;
      }
    }
  }
  return null;
}

// 고른 값에 덧붙인 내용을 붙여서 읽는다. 「여러 회」 → 「여러 회(3회)」.
function describe(f: MarketingField, a: Record<string, MarketingAnswer>): string {
  const sel = picked(a[f.key]);
  const extra = String(a[`${f.key}__extra`] ?? "").trim();
  const parts = sel.map((s) => {
    if (!(extra && f.extra?.when.includes(s))) return s;
    if (f.extra.numeric) return `${s}(${extra}${s.includes("부스") ? "부스" : "회"})`;
    return `${s}(${extra})`;
  });
  const text = isTextVisible(f, a) ? String(a[`${f.key}__text`] ?? "").trim() : "";
  if (text) parts.unshift(text);
  return parts.join(", ");
}

/**
 * 의뢰 범위를 위탁업무 목록으로 바꾼다.
 *
 * 유형을 여럿 고르면 「전체 기획·운영」이 유형마다 나와 구분이 안 되므로
 * 유형 이름을 앞에 붙인다. 하나만 고르면 붙이지 않는다.
 * 「, 」로 이어 붙여 저장하므로 구분자로 「 · 」를 쓴다.
 */
export function marketingTasks(types: string[], answers: MarketingAnswers): string[] {
  const out: string[] = [];
  for (const key of types) {
    const t = typeOf(key);
    if (!t) continue;
    for (const item of picked(answers[key]?.[SCOPE])) {
      out.push(types.length > 1 ? `${t.short} · ${item}` : item);
    }
  }
  return out;
}

/** 의뢰서 본문과 확인 화면에 쓰는 유형별 내용. 의뢰 범위는 위탁업무 줄에 따로 나가므로 뺀다. */
export function marketingSummary(types: string[], answers: MarketingAnswers) {
  return types
    .map((key) => {
      const t = typeOf(key);
      if (!t) return null;
      const a = answers[key] ?? {};
      const rows = t.fields
        .filter((f) => f.key !== SCOPE && isFieldVisible(f, a))
        .map((f) => ({
          label: f.label,
          value:
            f.kind === "date" ? formatDate(String(a[f.key] ?? "").trim())
            : f.kind === "text" ? String(a[f.key] ?? "").trim()
            : describe(f, a),
        }))
        .filter((r) => r.value);
      return { key, label: t.label, rows };
    })
    .filter((x): x is { key: string; label: string; rows: { label: string; value: string }[] } => x !== null);
}

export function marketingDescriptionLines(types: string[], answers: MarketingAnswers): string[] {
  const lines: string[] = [];
  for (const s of marketingSummary(types, answers)) {
    lines.push(`[${s.label}]`);
    for (const r of s.rows) lines.push(`  - ${r.label}: ${r.value}`);
  }
  return lines;
}
