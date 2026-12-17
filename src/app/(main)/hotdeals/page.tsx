"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import ClientHotdeals from "@/components/hotdeal/ClientHotdeals";
import PartnerHotdeals from "@/components/hotdeal/PartnerHotdeals";

// 웨비나 핫딜(58단계). 지금 역할에 따라 보이는 것이 다르다.
export default function HotdealsPage() {
  const { user, isLoading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!isLoading && !user) router.push("/login");
  }, [isLoading, user, router]);

  if (isLoading || !user) {
    return <div className="flex min-h-screen items-center justify-center text-foreground/50">불러오는 중...</div>;
  }
  return (
    <div className="min-h-screen bg-muted py-8">
      <div className="mx-auto max-w-5xl px-4 sm:px-6">
        {user.activeRole === "partner" ? <PartnerHotdeals /> : <ClientHotdeals />}
      </div>
    </div>
  );
}
