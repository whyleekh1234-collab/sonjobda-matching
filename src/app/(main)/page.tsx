import type { Metadata } from "next";
// 2026-12 리뉴얼. 예전 구성(sections/Hero·OpenBoard·Services·Process·CTA)은
// 되돌릴 때를 위해 파일을 남겨 두었다.
import HomeHero from "@/components/home/HomeHero";
import HotdealBlock from "@/components/home/HotdealBlock";
import LiveBlock from "@/components/home/LiveBlock";
import FeatureTabs from "@/components/home/FeatureTabs";
import CategoryGrid from "@/components/home/CategoryGrid";
import ProcessList from "@/components/home/ProcessList";
import StartBand from "@/components/home/StartBand";
import AdsSection from "@/components/sections/AdsSection";

export const metadata: Metadata = {
  alternates: { canonical: "/" },
};

// 검색엔진에 사업자 정보를 기계가 읽는 형식으로 한 번 더 알려 준다.
// 화면에 보이는 내용과 같은 사실만 적는다 — 다른 것을 적으면 구조화
// 데이터 위반으로 오히려 불이익을 받는다.
const organizationJsonLd = {
  "@context": "https://schema.org",
  "@type": "Organization",
  name: "주식회사 손잡다메디칼",
  alternateName: "손잡다매칭",
  url: "https://www.sonjobdamd.com",
  logo: "https://www.sonjobdamd.com/logo-mark.png",
  email: "contact@sonjobdamd.com",
  telephone: "+82-70-8064-6954",
  address: {
    "@type": "PostalAddress",
    streetAddress: "별내3로 322, 4층 403호",
    addressLocality: "남양주시",
    addressRegion: "경기도",
    addressCountry: "KR",
  },
};

const websiteJsonLd = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  name: "손잡다매칭",
  url: "https://www.sonjobdamd.com",
  inLanguage: "ko-KR",
};

export default function Home() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(organizationJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(websiteJsonLd) }}
      />
      <HomeHero />
      <HotdealBlock />
      {/* 전광판. 띄울 의뢰가 없으면 숫자 부분만 빠진다. */}
      <LiveBlock />
      <FeatureTabs />
      <CategoryGrid />
      {/* 광고 자리. 빈 칸도 "이 자리를 팝니다"라는 알림이라 구역은 남는다. */}
      <AdsSection />
      <ProcessList />
      <StartBand />
    </>
  );
}
