"use client";

import PasswordInput from "@/components/PasswordInput";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { listMyCompanyRequests, listPartnerRequests } from "@/lib/data/requests";
import PartnerProfileEditor from "@/components/partner/PartnerProfileEditor";
import CompanyLogo from "@/components/CompanyLogo";
import { uploadCompanyLogo, removeCompanyLogo, validateLogo } from "@/lib/data/companyLogo";
import {
  listCompanyMembers,
  createCompanyInvite,
  delegateCompanyAdmin,
  setMemberStatus,
  deleteMyAccount,
  updateMyProfile,
  updateMyPartnerCategories,
  setMarketingConsent,
  changeMyPassword,
} from "@/lib/data/notices";
import {
  listMyChangeRequests,
  submitChangeRequest,
  FIELD_LABELS,
  type CompanyChangeRequest,
} from "@/lib/data/changeRequests";
import type { PartnerCategory } from "@/types/auth";
import { toast } from "@/components/ui/Toast";
import { userMessage, loadFailed } from "@/lib/errorMessage";
import { promptDialog } from "@/components/ui/Prompt";
import { confirmDialog } from "@/components/ui/Confirm";

const allPartnerCategories: PartnerCategory[] = [
  "CRO", "CMO/CDMO", "SMO", "RA/인허가", "기업보험", "소모품 공급", "원료·첨가제 공급", "마케팅 대행",
];

export default function MyPage() {
  const { user, logout, isLoading, changeEmail } = useAuth();
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<"profile" | "promo" | "password" | "company">("profile");
  // 다른 화면에서 /mypage?tab=promo로 바로 들어온다(파트너사 페이지 미리보기의 안내 등).
  useEffect(() => {
    const t = new URLSearchParams(window.location.search).get("tab");
    if (t === "promo" || t === "password" || t === "company") setActiveTab(t);
  }, []);
  // 마케팅 수신 동의. user가 늦게 도착하므로 아래 effect로 맞춘다.
  const [marketingOn, setMarketingOn] = useState(false);
  const [marketingAt, setMarketingAt] = useState<string | null>(null);
  const [marketingSaving, setMarketingSaving] = useState(false);
  const [editMode, setEditMode] = useState(false);
  // 로그인 이메일 변경. 확인 링크를 눌러야 실제로 바뀐다.
  const [emailEditing, setEmailEditing] = useState(false);
  const [newEmail, setNewEmail] = useState("");
  const [editForm, setEditForm] = useState({ name: "", phone: "" });
  const [pwForm, setPwForm] = useState({ current: "", newPw: "", confirm: "" });
  const [companyMembers, setCompanyMembers] = useState<{ id: string; name: string; email: string; isCompanyAdmin?: boolean; status?: string }[]>([]);
  const [inviteEmail, setInviteEmail] = useState("");
  const [showCompanyChangeModal, setShowCompanyChangeModal] = useState(false);
  const [companyChangeRequest, setCompanyChangeRequest] = useState("");
  const [changeForm, setChangeForm] = useState({ name: "", businessNumber: "", address: "" });
  const [changeRequests, setChangeRequests] = useState<CompanyChangeRequest[]>([]);
  const [logoPath, setLogoPath] = useState<string | null>(null);
  useEffect(() => { setLogoPath(user?.companyLogo ?? null); }, [user?.companyLogo]);

  useEffect(() => {
    setMarketingOn(user?.marketingConsent ?? false);
    setMarketingAt(user?.marketingConsentAt ?? null);
  }, [user?.marketingConsent, user?.marketingConsentAt]);

  // 체크박스를 먼저 움직여 두고 저장한다. 실패하면 되돌린다 — 네트워크를
  // 기다리는 동안 체크박스가 멈춰 있으면 눌리지 않은 것처럼 보인다.
  const toggleMarketing = async (on: boolean) => {
    const prev = { on: marketingOn, at: marketingAt };
    setMarketingOn(on);
    setMarketingSaving(true);
    try {
      const at = await setMarketingConsent(on);
      setMarketingAt(at);
    } catch (err) {
      setMarketingOn(prev.on);
      setMarketingAt(prev.at);
      toast(userMessage(err, "동의 설정을 변경하지 못했습니다.", "마케팅 동의 변경"));
    } finally {
      setMarketingSaving(false);
    }
  };
  const [editingCategories, setEditingCategories] = useState(false);
  const [selectedCategories, setSelectedCategories] = useState<PartnerCategory[]>([]);
  const [summary, setSummary] = useState({
    myRequests: [] as { id: string }[],
    receivedQuotes: 0,
    submittedQuotes: 0,
    partnerRequests: 0,
  });

  // 활동 요약은 서버에서 가져온다. 파트너로 겸업하지 않는 회원은 받은 의뢰
  // 조회가 빈 배열로 돌아오므로 따로 분기하지 않는다.
  useEffect(() => {
    if (!user) return;
    let alive = true;
    (async () => {
      try {
        const [mine, partner] = await Promise.all([
          listMyCompanyRequests(user.companyId),
          user.partnerCategories?.length ? listPartnerRequests(user.companyId) : Promise.resolve([]),
        ]);
        if (!alive) return;
        setSummary({
          myRequests: mine,
          partnerRequests: partner.length,
          receivedQuotes: mine.reduce(
            (sum, r) => sum + (r.quotes || []).filter((q) => q.status === "quoted").length,
            0
          ),
          submittedQuotes: partner.filter((r) =>
            (r.quotes || []).some(
              (q) =>
                q.companyId === user.companyId &&
                ["quoted", "client_reviewing", "accepted", "client_hold", "client_rejected", "not_selected"].includes(q.status)
            )
          ).length,
        });
      } catch {
        // 요약은 부가 정보다. 실패해도 마이페이지 자체는 열려야 한다.
      }
    })();
    return () => { alive = false; };
  }, [user]);

  useEffect(() => {
    // 세션 확인이 끝나기 전에는 판단하지 않는다. 확인 중에도 user는 잠깐
    // null이라, 이걸 빼면 로그인한 사람도 로그인 화면으로 튕긴다.
    if (isLoading) return;
    if (!user) { router.push("/login"); return; }
    setEditForm({ name: user.name, phone: user.phone || "" });
    // 같은 회사 멤버는 RLS가 허용하는 범위(같은 company_id)에서 조회된다.
    listCompanyMembers(user.companyId).then(setCompanyMembers).catch(console.error);
    listMyChangeRequests().then(setChangeRequests).catch(console.error);
  }, [user, router, isLoading]);

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="text-foreground/50">불러오는 중...</div>
      </div>
    );
  }
  if (!user) return null;

  // 활동 요약
  const receivedQuotes = summary.receivedQuotes;
  const myRequests = summary.myRequests;
  const submittedQuotes = summary.submittedQuotes;

  const run = async (fn: () => Promise<void>, successMessage?: string) => {
    try {
      await fn();
      if (successMessage) toast(successMessage);
      return true;
    } catch (err) {
      toast(err instanceof Error ? err.message : '처리하지 못했습니다.');
      return false;
    }
  };

  const saveProfile = async () => {
    if (editForm.name.trim().length < 2) { toast('이름은 2자 이상 입력해주세요.'); return; }
    const ok = await run(() => updateMyProfile(editForm.name, editForm.phone), '프로필이 수정되었습니다. 새로고침 후 반영됩니다.');
    if (ok) setEditMode(false);
  };

  // 비밀번호 확인은 Supabase가 세션으로 대신한다. 예전에는 저장된 평문과
  // 비교했는데, 이제 비밀번호를 앱이 들고 있지 않다.
  const changePassword = async () => {
    if (pwForm.newPw.length < 8) { toast('새 비밀번호는 8자 이상이어야 합니다.'); return; }
    if (pwForm.newPw !== pwForm.confirm) { toast('새 비밀번호가 일치하지 않습니다.'); return; }
    const ok = await run(() => changeMyPassword(pwForm.newPw), '비밀번호가 변경되었습니다.');
    if (ok) setPwForm({ current: '', newPw: '', confirm: '' });
  };

  const deleteAccount = async () => {
    // "모든 데이터가 삭제된다"는 사실이 아니었다. 의뢰와 견적은 남는다 —
    // 전자상거래법상 5년 보존 대상이고, 상대 회사의 기록이기도 하다.
    // 무엇이 남는지 모르고 누르게 두면 나중에 분쟁이 된다.
    if (!await confirmDialog(
      "회원 탈퇴를 진행하시겠습니까?\n\n" +
      "· 계정과 담당자 정보는 삭제됩니다.\n" +
      "· 사업자등록증 사본과 회사소개서는 회사의 마지막 멤버가 탈퇴할 때 파기됩니다.\n" +
      "· 주고받은 의뢰와 견적은 남습니다. 거래 기록은 법에 따라 5년간 보존해야 합니다.",
      { confirmLabel: "계속", danger: true },
    )) return;
    if (!await confirmDialog("정말로 탈퇴하시겠습니까? 되돌릴 수 없습니다.",
      { confirmLabel: "탈퇴", danger: true })) return;
    const ok = await run(() => deleteMyAccount());
    if (!ok) return;
    await logout();
    toast('회원 탈퇴가 완료되었습니다.');
    router.push('/');
  };

  const isAdmin = user.isCompanyAdmin;

  const reloadMembers = async () => {
    try {
      setCompanyMembers(await listCompanyMembers(user.companyId));
    } catch (err) {
      console.error(err);
      toast(loadFailed(err, "회사 멤버"), "error");
    }
  };

  const delegateAdmin = async (memberId: string) => {
    if (!await confirmDialog("이 멤버에게 회사 관리자 권한을 위임하시겠습니까?\n본인의 관리자 권한은 해제됩니다.")) return;
    if (await run(() => delegateCompanyAdmin(memberId), "관리자 권한이 위임되었습니다.")) reloadMembers();
  };

  const deactivateMember = async (memberId: string) => {
    if (!await confirmDialog("이 멤버를 비활성화하시겠습니까?")) return;
    if (await run(() => setMemberStatus(memberId, "suspended"), "멤버가 비활성화되었습니다.")) reloadMembers();
  };

  const activateMember = async (memberId: string) => {
    if (await run(() => setMemberStatus(memberId, "approved"))) reloadMembers();
  };

  // 초대 링크에는 이메일이 아니라 토큰이 들어간다. 예전에는 이메일만 알면
  // 누구나 그 회사로 가입할 수 있었다.
  const sendInvite = async () => {
    if (!inviteEmail.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(inviteEmail)) {
      toast("올바른 이메일을 입력해주세요.");
      return;
    }
    try {
      const invite = await createCompanyInvite(inviteEmail);

      // 메일 발송을 시도하고, 아직 연결 전이면 링크를 직접 전달하도록 돌려준다.
      const res = await fetch("/api/invite", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: invite.token }),
      });
      const data = await res.json();

      if (data.sent) {
        toast(`${invite.email}로 초대 메일을 보냈습니다.\n링크는 14일 후 만료됩니다.`);
      } else {
        const link = data.link ?? `${window.location.origin}/signup?invite=${invite.token}`;
        try {
          await navigator.clipboard.writeText(link);
          toast(
            `메일 발송이 아직 연결되지 않아 링크를 클립보드에 복사했습니다.\n${invite.email}에게 직접 전달해주세요.\n\n링크는 14일 후 만료됩니다.`
          );
        } catch {
          // 클립보드가 막힌 환경. 글자를 띄워 두고 직접 복사하게 둔다.
          await promptDialog(
            `아래 링크를 복사해 ${invite.email}에게 전달해주세요.
링크는 14일 후 만료됩니다.`,
            { defaultValue: link, confirmLabel: "확인", cancelLabel: "닫기" },
          );
        }
      }
      setInviteEmail("");
    } catch (err) {
      toast(userMessage(err, "초대하지 못했습니다.", "멤버 초대"));
    }
  };

  const submitCompanyInfoChange = async () => {
    const ok = await run(
      () => submitChangeRequest({
        name: changeForm.name,
        businessNumber: changeForm.businessNumber,
        address: changeForm.address,
        reason: companyChangeRequest,
      }),
      "회사 정보 변경이 요청되었습니다. 관리자 승인 후 반영됩니다."
    );
    if (!ok) return;
    setShowCompanyChangeModal(false);
    setCompanyChangeRequest("");
    setChangeForm({ name: "", businessNumber: "", address: "" });
    loadChangeRequests();
  };

  const loadChangeRequests = async () => {
    try {
      setChangeRequests(await listMyChangeRequests());
    } catch (err) {
      console.error(err);
      toast(loadFailed(err, "변경 요청"), "error");
    }
  };

  const statusLabel = !user.status || user.status === "pending" ? "승인 대기" : user.status === "approved" ? "활성" : user.status === "restricted" ? "제한" : "정지";
  const statusColor = !user.status || user.status === "pending" ? "bg-yellow-100 text-yellow-700" : user.status === "approved" ? "bg-green-100 text-green-700" : user.status === "restricted" ? "bg-amber-100 text-amber-700" : "bg-red-100 text-red-700";

  return (
    <div className="min-h-screen bg-muted py-8">
      <div className="mx-auto max-w-3xl px-4 sm:px-6">
        <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">마이페이지</h1>
        <p className="mt-1 text-sm text-foreground-muted">계정 정보를 관리하세요.</p>

        {/* 탭 */}
        <div className="mt-6 flex justify-between border-b border-border sm:justify-start sm:gap-2">
          {([
            { key: "profile" as const, label: "프로필" },
            // 홍보 페이지는 파트너사만. 회사 역량이 곧 홍보 페이지 내용이라 같이 둔다.
            ...(user.roles?.includes("partner") && user.companyId ? [{ key: "promo" as const, label: "홍보 페이지" }] : []),
            { key: "password" as const, label: "비밀번호 변경" },
            { key: "company" as const, label: "소속 관리" },
          ]).map((tab) => (
            <button key={tab.key} onClick={() => setActiveTab(tab.key)}
              className={`border-b-2 px-2 py-2.5 text-[13px] font-medium transition-colors sm:px-4 sm:text-sm ${activeTab === tab.key ? "border-primary text-primary" : "border-transparent text-foreground/50 hover:text-foreground"}`}>
              {tab.label}
            </button>
          ))}
        </div>

        {/* 프로필 */}
        {activeTab === "profile" && (
          <div className="mt-6 space-y-6">
            {/* 계정 상태 */}
            <div className="flex items-center justify-between rounded-xl border border-border bg-surface shadow-card p-5">
              <div>
                <p className="text-sm text-foreground/50">계정 상태</p>
                <span className={`mt-1 inline-block rounded-full px-3 py-1 text-xs font-semibold ${statusColor}`}>{statusLabel}</span>
              </div>
              <div className="text-right">
                <p className="text-sm text-foreground/50">회원번호</p>
                <p className="mt-1 font-mono text-sm font-medium text-foreground">{(user as unknown as { memberCode?: string }).memberCode || "-"}</p>
              </div>
            </div>

            {/* 프로필 정보 */}
            <div className="rounded-xl border border-border bg-surface shadow-card p-6">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-semibold text-foreground">프로필 정보</h3>
                {!editMode ? (
                  <button onClick={() => setEditMode(true)} className="text-xs font-medium text-primary hover:underline">수정</button>
                ) : (
                  <div className="flex gap-2">
                    <button onClick={saveProfile} className="rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-white hover:bg-primary-dark">저장</button>
                    <button onClick={() => { setEditMode(false); setEditForm({ name: user.name, phone: user.phone || "" }); }} className="text-xs text-foreground/50 hover:underline">취소</button>
                  </div>
                )}
              </div>
              <div className="mt-4 grid grid-cols-2 gap-4">
                <div>
                  <p className="text-xs text-foreground/60">이름</p>
                  {editMode ? (
                    <input type="text" value={editForm.name} onChange={(e) => setEditForm({ ...editForm, name: e.target.value })} maxLength={6}
                      className="mt-1 w-full rounded-lg border border-border px-3 py-2 text-sm outline-none focus:border-primary" />
                  ) : (
                    <p className="mt-1 text-sm font-medium text-foreground">{user.name}</p>
                  )}
                </div>
                <div className="order-first col-span-2 sm:order-none sm:col-span-1">
                  <p className="text-xs text-foreground/60">이메일 <span className="text-foreground/50">(로그인 아이디)</span></p>
                  <p className="mt-1 text-sm font-medium text-foreground">{user.email}</p>
                  {/* 주소를 잘못 적었으면 비밀번호 재설정도 안내 메일도
                      받을 수 없다. 본인이 로그인한 상태에서 고칠 수 있게
                      한다 — 확인 링크는 새 주소로 간다. */}
                  {emailEditing ? (
                    <div className="mt-2">
                      <input
                        type="email"
                        value={newEmail}
                        onChange={(e) => setNewEmail(e.target.value)}
                        placeholder="새 이메일 주소"
                        className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:border-primary"
                      />
                      <p className="mt-1 text-xs text-foreground/60">
                        새 주소로 확인 메일이 갑니다. 그 링크를 눌러야 바뀝니다.
                      </p>
                      <div className="mt-2 flex gap-2">
                        <button
                          onClick={async () => {
                            try {
                              await changeEmail(newEmail);
                              setEmailEditing(false);
                              setNewEmail("");
                              toast(`${newEmail.trim()}로 확인 메일을 보냈습니다. 그 메일의 링크를 눌러주세요.`);
                            } catch (err) {
                              toast(userMessage(err, "바꾸지 못했습니다.", "로그인 이메일 변경"), "error");
                            }
                          }}
                          className="rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-white hover:bg-primary-dark"
                        >
                          확인 메일 보내기
                        </button>
                        <button
                          onClick={() => { setEmailEditing(false); setNewEmail(""); }}
                          className="rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-foreground/60 hover:bg-muted"
                        >
                          취소
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button
                      onClick={() => { setEmailEditing(true); setNewEmail(""); }}
                      className="mt-1 text-xs font-medium text-primary underline underline-offset-2 hover:text-primary-dark"
                    >
                      이메일 변경
                    </button>
                  )}
                </div>
                <div>
                  <p className="text-xs text-foreground/60">연락처</p>
                  {editMode ? (
                    <input type="text" value={editForm.phone} onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })} maxLength={13}
                      className="mt-1 w-full rounded-lg border border-border px-3 py-2 text-sm outline-none focus:border-primary" />
                  ) : (
                    <p className="mt-1 text-sm font-medium text-foreground">{user.phone || "-"}</p>
                  )}
                </div>
                <div>
                  <p className="text-xs text-foreground/60">회사명 <span className="whitespace-nowrap text-foreground/50">(수정 불가)</span></p>
                  <p className="mt-1 text-sm font-medium text-foreground">{user.company}</p>
                </div>
                <div>
                  <p className="text-xs text-foreground/60">사업자등록번호 <span className="whitespace-nowrap text-foreground/50">(수정 불가)</span></p>
                  <p className="mt-1 text-sm font-medium text-foreground">{user.businessNumber}</p>
                </div>
                <div>
                  <p className="text-xs text-foreground/60">기업주소</p>
                  <p className="mt-1 text-sm font-medium text-foreground">{user.address || "-"}</p>
                </div>
                <div>
                  <p className="text-xs text-foreground/60">회원 유형</p>
                  <div className="mt-1 flex gap-1">
                    {user.roles?.map((role) => (
                      <span key={role} className={`rounded-full px-2 py-0.5 text-xs font-medium ${role === "partner" ? "bg-emerald-100 text-emerald-700" : "bg-blue-100 text-blue-700"}`}>
                        {role === "client" ? "의뢰사" : "파트너사"}
                      </span>
                    ))}
                  </div>
                </div>
                {user.partnerCategories && user.partnerCategories.length > 0 && (
                  <div className="col-span-2">
                    <div className="flex items-center gap-2">
                      <p className="text-xs text-foreground/60">파트너사 유형</p>
                      {user.allowCategoryEdit && !editingCategories && (
                        <button onClick={() => { setEditingCategories(true); setSelectedCategories([...(user.partnerCategories || [])]); }}
                          className="rounded bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary hover:bg-primary/20">수정</button>
                      )}
                    </div>
                    {editingCategories ? (
                      <div className="mt-2">
                        <div className="flex flex-wrap gap-2">
                          {allPartnerCategories.filter((cat) => cat !== "기업보험").map((cat) => (
                            <button key={cat} type="button"
                              onClick={() => setSelectedCategories((prev) => prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat])}
                              className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-all ${
                                selectedCategories.includes(cat) ? "border-primary bg-primary/5 text-primary" : "border-border text-foreground/60 hover:border-foreground/30"
                              }`}>
                              {cat}
                            </button>
                          ))}
                        </div>
                        <div className="mt-3 flex gap-2">
                          <button onClick={async () => {
                            if (selectedCategories.length === 0) { toast("파트너사 유형을 하나 이상 선택해주세요."); return; }
                            const ok = await run(
                              () => updateMyPartnerCategories(selectedCategories),
                              "파트너사 유형이 수정되었습니다."
                            );
                            if (!ok) return;
                            setEditingCategories(false);
                            window.location.reload();
                          }}
                            className="rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-white hover:bg-primary-dark">저장</button>
                          <button onClick={() => setEditingCategories(false)}
                            className="rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-foreground/60 hover:bg-muted">취소</button>
                        </div>
                        <p className="mt-2 text-xs text-amber-600">※ 관리자가 수정을 허용한 상태입니다. 저장 후 수정 권한이 자동 해제됩니다.</p>
                      </div>
                    ) : (
                      <div className="mt-1 flex flex-wrap gap-1">
                        {user.partnerCategories.map((cat) => (
                          <span key={cat} className="rounded-md bg-muted px-2 py-0.5 text-xs text-foreground/60">{cat}</span>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* 활동 요약 */}
            <div className="rounded-xl border border-border bg-surface shadow-card p-6">
              <h3 className="text-base font-semibold text-foreground">활동 요약</h3>
              <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
                {user.roles?.includes("client") && (
                  <>
                    <div className="rounded-lg bg-muted p-4 text-center">
                      <p className="text-2xl font-bold text-primary">{myRequests.length}</p>
                      <p className="mt-1 text-xs text-foreground/50">등록한 의뢰</p>
                    </div>
                    <div className="rounded-lg bg-muted p-4 text-center">
                      <p className="text-2xl font-bold text-emerald-600">{receivedQuotes}</p>
                      <p className="mt-1 text-xs text-foreground/50">받은 견적</p>
                    </div>
                  </>
                )}
                {user.roles?.includes("partner") && (
                  <>
                    <div className="rounded-lg bg-muted p-4 text-center">
                      <p className="text-2xl font-bold text-primary">{summary.partnerRequests}</p>
                      <p className="mt-1 text-xs text-foreground/50">받은 의뢰</p>
                    </div>
                    <div className="rounded-lg bg-muted p-4 text-center">
                      <p className="text-2xl font-bold text-emerald-600">{submittedQuotes}</p>
                      <p className="mt-1 text-xs text-foreground/50">제출 견적</p>
                    </div>
                  </>
                )}
              </div>
            </div>

            {/* 마케팅 정보 수신 동의.
                정보통신망법 제50조 제8항이 수신자가 언제든 철회할 수 있어야
                한다고 정하고 있어, 가입 때 받은 동의를 여기서 되돌릴 수 있게
                둔다. 동의한 시각은 서버가 기록한 값을 그대로 보여준다. */}
            <div className="rounded-xl border border-border bg-surface p-6">
              <h3 className="text-base font-semibold text-foreground">마케팅 정보 수신</h3>
              <p className="mt-1 text-sm text-foreground/50">
                새로운 서비스와 이벤트 소식을 이메일로 보내드립니다. 승인 완료, 견적 도착,
                매칭 성사 등 서비스 이용에 필요한 안내는 동의 여부와 관계없이 발송됩니다.
              </p>
              <label className="mt-4 flex items-start gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={marketingOn}
                  disabled={marketingSaving}
                  onChange={(e) => toggleMarketing(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-border accent-primary"
                />
                <span className="text-sm text-foreground/70">
                  마케팅 정보 수신에 동의합니다. <span className="text-foreground/60">(선택)</span>
                </span>
              </label>
              {marketingOn && marketingAt && (
                <p className="ml-7 mt-1 text-xs text-foreground/60">
                  {new Date(marketingAt).toLocaleDateString("ko-KR")} 동의함
                </p>
              )}
            </div>

            {/* 회원 탈퇴 */}
            <div className="rounded-xl border border-red-100 bg-surface p-6">
              <h3 className="text-base font-semibold text-foreground">회원 탈퇴</h3>
              <p className="mt-1 break-keep text-sm leading-relaxed text-foreground/60">
                계정과 담당자 정보가 삭제되며 되돌릴 수 없습니다. 주고받은 의뢰와 견적은
                거래 기록이라 남습니다. 사업자등록증 사본과 회사소개서는 회사의 마지막 멤버가
                탈퇴할 때 파기됩니다.
              </p>
              <button onClick={deleteAccount}
                className="mt-4 rounded-lg border border-red-200 px-4 py-2 text-xs font-medium text-red-500 transition-colors hover:bg-red-50">
                회원 탈퇴
              </button>
            </div>
          </div>
        )}

        {/* 홍보 페이지 (파트너사). 공개 신청과 회사 역량 작성. */}
        {activeTab === "promo" && user.roles?.includes("partner") && user.companyId && (
          <div className="mt-6">
            <PartnerProfileEditor companyId={user.companyId} categories={user.partnerCategories ?? []} />
          </div>
        )}

        {/* 비밀번호 변경 */}
        {activeTab === "password" && (
          <div className="mt-6">
            <div className="rounded-xl border border-border bg-surface shadow-card p-6">
              <h3 className="text-base font-semibold text-foreground">비밀번호 변경</h3>
              <div className="mt-4 max-w-sm space-y-4">
                <div>
                  <label className="block text-sm font-medium text-foreground">현재 비밀번호 *</label>
                  <PasswordInput value={pwForm.current} onChange={(e) => setPwForm({ ...pwForm, current: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-border px-4 py-2.5 text-sm outline-none focus:border-primary focus:ring-1 focus:ring-primary" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-foreground">새 비밀번호 *</label>
                  <PasswordInput value={pwForm.newPw} onChange={(e) => setPwForm({ ...pwForm, newPw: e.target.value })} maxLength={12}
                    placeholder="8~12자, 영문/숫자/특수문자 중 2종 이상"
                    className="mt-1 w-full rounded-lg border border-border px-4 py-2.5 text-sm outline-none focus:border-primary focus:ring-1 focus:ring-primary" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-foreground">새 비밀번호 확인 *</label>
                  <PasswordInput value={pwForm.confirm} onChange={(e) => setPwForm({ ...pwForm, confirm: e.target.value })} maxLength={12}
                    className="mt-1 w-full rounded-lg border border-border px-4 py-2.5 text-sm outline-none focus:border-primary focus:ring-1 focus:ring-primary" />
                  {pwForm.confirm && pwForm.newPw !== pwForm.confirm && (
                    <p className="mt-1 text-xs text-red-500">비밀번호가 일치하지 않습니다.</p>
                  )}
                </div>
                <button onClick={changePassword}
                  className="rounded-lg bg-primary px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-primary-dark">
                  비밀번호 변경
                </button>
              </div>
            </div>
          </div>
        )}

        {/* 소속 관리 */}
        {activeTab === "company" && (
          <div className="mt-6 space-y-6">
            {/* 소속 회사 정보 */}
            <div className="rounded-xl border border-border bg-surface shadow-card p-6">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-semibold text-foreground">소속 회사</h3>
                {isAdmin && (
                  <button onClick={() => setShowCompanyChangeModal(true)} className="text-xs font-medium text-primary hover:underline">회사 정보 변경 요청</button>
                )}
              </div>
              {/* 로고: 회사 관리자만 바꾼다. 바꾸면 세션의 user에도 바로 반영한다. */}
              <div className="mt-4 flex items-center gap-4">
                <CompanyLogo path={logoPath} name={user.company} size={64} />
                <div className="text-sm">
                  <p className="text-foreground/60">회사 로고</p>
                  {isAdmin ? (
                    <div className="mt-1 flex items-center gap-3">
                      <label className="cursor-pointer text-xs font-medium text-primary hover:underline">
                        {logoPath ? "변경" : "올리기"}
                        <input type="file" accept="image/png,image/jpeg,image/webp" className="hidden"
                          onChange={async (e) => {
                            const f = e.target.files?.[0]; e.target.value = ""; if (!f) return;
                            const err = validateLogo(f); if (err) { toast(err); return; }
                            try { setLogoPath(await uploadCompanyLogo(user.companyId, f)); toast("로고를 저장했습니다."); }
                            catch (er) { toast(er instanceof Error ? er.message : "로고를 올리지 못했습니다."); }
                          }} />
                      </label>
                      {logoPath && (
                        <button type="button" className="text-xs text-foreground/50 hover:text-red-500"
                          onClick={async () => { if (!await confirmDialog("로고를 삭제할까요?")) return; try { await removeCompanyLogo(user.companyId); setLogoPath(null); } catch (er) { toast(er instanceof Error ? er.message : "삭제하지 못했습니다."); } }}>
                          삭제
                        </button>
                      )}
                    </div>
                  ) : (
                    <p className="mt-1 text-xs text-foreground/60">회사 관리자가 변경할 수 있습니다.</p>
                  )}
                  <p className="mt-1 text-[11px] text-foreground/50">PNG·JPG·WEBP, 2MB 이하</p>
                </div>
              </div>
              <div className="mt-4 grid grid-cols-2 gap-4 text-sm">
                <div><span className="text-foreground/60">회사명</span><p className="mt-0.5 font-medium text-foreground">{user.company}</p></div>
                <div><span className="text-foreground/60">사업자등록번호</span><p className="mt-0.5 font-medium text-foreground">{user.businessNumber}</p></div>
                <div className="col-span-2"><span className="text-foreground/60">주소</span><p className="mt-0.5 font-medium text-foreground">{user.address || "-"}</p></div>
              </div>
              {isAdmin && <p className="mt-3 text-xs text-primary/60">회사 관리자로 지정되어 있습니다</p>}

              {/* 변경 요청 이력 */}
              {changeRequests.length > 0 && (
                <div className="mt-5 border-t border-border pt-4">
                  <h4 className="text-sm font-semibold text-foreground">변경 요청 내역</h4>
                  <div className="mt-3 space-y-2">
                    {changeRequests.map((r) => (
                      <div key={r.id} className="rounded-lg border border-border p-3 text-xs">
                        <div className="flex items-center justify-between">
                          <span className={`rounded-full px-2 py-0.5 font-medium ${
                            r.status === "pending" ? "bg-amber-100 text-amber-700"
                            : r.status === "approved" ? "bg-emerald-100 text-emerald-700"
                            : "bg-red-100 text-red-600"}`}>
                            {r.status === "pending" ? "처리 대기" : r.status === "approved" ? "반영됨" : "반려됨"}
                          </span>
                          <span className="text-foreground/60">
                            {new Date(r.createdAt).toLocaleDateString("ko-KR")}
                          </span>
                        </div>
                        <div className="mt-2 space-y-1">
                          {Object.entries(r.after).map(([key, value]) => (
                            <p key={key} className="text-foreground/70">
                              <span className="text-foreground/60">{FIELD_LABELS[key] ?? key}</span>{" "}
                              <span className="line-through text-foreground/50">
                                {String(r.before[key as keyof typeof r.before] ?? "-")}
                              </span>{" "}
                              → <span className="font-medium text-foreground">{String(value)}</span>
                            </p>
                          ))}
                        </div>
                        {r.reviewNote && (
                          <p className="mt-2 text-foreground/50">관리자: {r.reviewNote}</p>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* 멤버 초대 - 회사 관리자만 */}
            {isAdmin && (
              <div className="rounded-xl border border-border bg-surface shadow-card p-6">
                <h3 className="text-base font-semibold text-foreground">멤버 초대</h3>
                <p className="mt-1 text-xs text-foreground/60">같은 회사 직원을 초대할 수 있습니다.</p>
                <div className="mt-4 flex gap-2">
                  <input type="email" value={inviteEmail} onChange={(e) => setInviteEmail(e.target.value)}
                    placeholder="초대할 이메일 주소" className="flex-1 rounded-lg border border-border px-4 py-2.5 text-sm outline-none focus:border-primary focus:ring-1 focus:ring-primary" />
                  <button onClick={sendInvite} className="rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-white hover:bg-primary-dark">초대</button>
                </div>
              </div>
            )}

            {/* 소속 멤버 */}
            <div className="rounded-xl border border-border bg-surface shadow-card p-6">
              <h3 className="text-base font-semibold text-foreground">소속 멤버 ({companyMembers.length}명)</h3>
              <p className="mt-1 text-xs text-foreground/60">같은 사업자등록번호로 가입한 멤버입니다.</p>
              <div className="mt-4 space-y-3">
                {companyMembers.map((member) => (
                  <div key={member.id} className="flex items-center justify-between rounded-lg border border-border p-3">
                    <div className="flex items-center gap-3">
                      <div className="flex h-8 w-8 items-center justify-center rounded-full bg-muted text-sm font-medium text-foreground/60">
                        {member.name.charAt(0)}
                      </div>
                      <div>
                        <p className="text-sm font-medium text-foreground">
                          {member.name}
                          {member.id === user.id && <span className="ml-1 text-xs text-primary">(나)</span>}
                          {member.isCompanyAdmin && <span className="ml-1 rounded bg-primary/10 px-1.5 py-0.5 text-xs text-primary">관리자</span>}
                          {member.status === "suspended" && <span className="ml-1 rounded bg-red-100 px-1.5 py-0.5 text-xs text-red-600">정지</span>}
                        </p>
                        <p className="text-xs text-foreground/60">{member.email}</p>
                      </div>
                    </div>
                    {/* 회사 관리자만 다른 멤버 관리 가능 */}
                    {isAdmin && member.id !== user.id && (
                      <div className="flex gap-1">
                        {!member.isCompanyAdmin && (
                          <button onClick={() => delegateAdmin(member.id)} className="rounded px-2 py-1 text-xs font-medium text-primary hover:bg-primary/5">관리자 위임</button>
                        )}
                        {member.status !== "suspended" ? (
                          <button onClick={() => deactivateMember(member.id)} className="rounded px-2 py-1 text-xs font-medium text-red-500 hover:bg-red-50">비활성화</button>
                        ) : (
                          <button onClick={() => activateMember(member.id)} className="rounded px-2 py-1 text-xs font-medium text-green-600 hover:bg-green-50">활성화</button>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>

          </div>
        )}
      </div>

      {/* 회사 정보 변경 요청 모달 */}
      {showCompanyChangeModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40" onClick={() => setShowCompanyChangeModal(false)}>
          <div className="mx-4 w-full max-w-md rounded-2xl bg-surface p-6 shadow-xl" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-lg font-bold text-foreground">회사 정보 변경 요청</h3>
            <p className="mt-1 text-sm text-foreground/50">
              바꿀 값을 직접 입력해주세요. 비워둔 항목은 그대로 유지됩니다. 관리자 승인 후 반영됩니다.
            </p>

            <div className="mt-4 space-y-3">
              <div>
                <label className="block text-xs font-medium text-foreground/60">회사명</label>
                <p className="mt-0.5 text-xs text-foreground/60">현재: {user.company}</p>
                <input type="text" value={changeForm.name}
                  onChange={(e) => setChangeForm({ ...changeForm, name: e.target.value })}
                  placeholder="변경할 회사명"
                  className="mt-1 w-full rounded-lg border border-border px-4 py-2.5 text-sm outline-none focus:border-primary focus:ring-1 focus:ring-primary" />
              </div>
              <div>
                <label className="block text-xs font-medium text-foreground/60">사업자등록번호</label>
                <p className="mt-0.5 text-xs text-foreground/60">현재: {user.businessNumber}</p>
                <input type="text" value={changeForm.businessNumber}
                  onChange={(e) => setChangeForm({ ...changeForm, businessNumber: e.target.value })}
                  placeholder="000-00-00000"
                  className="mt-1 w-full rounded-lg border border-border px-4 py-2.5 text-sm outline-none focus:border-primary focus:ring-1 focus:ring-primary" />
                <p className="mt-1 text-xs text-amber-600">변경 시 국세청 검증을 다시 받아야 합니다.</p>
              </div>
              <div>
                <label className="block text-xs font-medium text-foreground/60">주소</label>
                <p className="mt-0.5 text-xs text-foreground/60">현재: {user.address || "-"}</p>
                <input type="text" value={changeForm.address}
                  onChange={(e) => setChangeForm({ ...changeForm, address: e.target.value })}
                  placeholder="변경할 주소"
                  className="mt-1 w-full rounded-lg border border-border px-4 py-2.5 text-sm outline-none focus:border-primary focus:ring-1 focus:ring-primary" />
              </div>
              <div>
                <label className="block text-xs font-medium text-foreground/60">변경 사유</label>
                <textarea value={companyChangeRequest}
                  onChange={(e) => setCompanyChangeRequest(e.target.value)} rows={3}
                  placeholder="예: 법인명 변경으로 사업자등록증을 재발급받았습니다."
                  className="mt-1 w-full resize-none rounded-lg border border-border px-4 py-2.5 text-sm outline-none focus:border-primary focus:ring-1 focus:ring-primary" />
              </div>
            </div>

            <div className="mt-4 flex gap-2">
              <button onClick={submitCompanyInfoChange}
                className="flex-1 rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-primary-dark">
                요청 보내기
              </button>
              <button onClick={() => { setShowCompanyChangeModal(false); setCompanyChangeRequest(""); setChangeForm({ name: "", businessNumber: "", address: "" }); }}
                className="rounded-lg border border-border px-4 py-2.5 text-sm font-medium text-foreground/60 transition-colors hover:bg-muted">
                취소
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
