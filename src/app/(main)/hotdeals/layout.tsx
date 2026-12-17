import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "웨비나 핫딜",
  robots: { index: false, follow: false },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
