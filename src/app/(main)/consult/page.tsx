"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, CornerDownRight, CheckCircle2 } from "lucide-react";
import { HOME_CATEGORIES } from "@/components/home/shared";

// 데모 신청. 가입 전에 사람과 먼저 이야기해 보고 싶은 방문자를 위한
// 자리다. 받은 신청은 관리자 화면 문의 관리에 「데모 신청」으로 쌓이고
// 운영자에게 메일이 간다(api/consult).

const ROLES = [
  { v: "client", l: "의뢰사로 이용" },
  { v: "partner", l: "파트너사로 참여" },
  { v: "unsure", l: "아직 모르겠음" },
];

const POINTS = [
  "의뢰서 하나로 여러 파트너사의 견적을 한 번에 받습니다",
  "최대 5곳까지 1차 선정해 조건을 보완한 견적을 다시 받습니다",
  "최종 매칭 전까지 회사명과 연락처는 공개되지 않습니다",
];

const input =
  "w-full border-0 border-b border-[#0b1020]/25 bg-transparent px-0 py-2.5 text-[15px] text-[#0b1020] outline-none transition-colors placeholder:text-[#0b1020]/35 focus:border-primary focus:ring-0";

export default function ConsultPage() {
  const [form, setForm] = useState({ company: "", name: "", email: "", phone: "", message: "" });
  const [role, setRole] = useState("client");
  const [cats, setCats] = useState<string[]>([]);
  const [agree, setAgree] = useState(false);
  const [showTerms, setShowTerms] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm({ ...form, [k]: e.target.value });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (form.company.trim().length < 2) return setError("회사명을 입력해주세요.");
    if (form.name.trim().length < 2) return setError("담당자명을 입력해주세요.");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) return setError("올바른 이메일을 입력해주세요.");
    if (!agree) return setError("개인정보 수집·이용에 동의해주세요.");
    setSending(true);
    try {
      const res = await fetch("/api/consult", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, role, categories: cats, agree }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message ?? "접수하지 못했습니다.");
      setDone(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "접수하지 못했습니다.");
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#f4f6fa]">
      <div className="mx-auto max-w-7xl px-5 pb-14 pt-10 sm:pb-24 sm:px-6 sm:pt-20 lg:px-8">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#6b7287]">데모 신청</p>
        <h1 className="mt-4 max-w-3xl break-keep text-[clamp(1.5rem,7.6vw,2.25rem)] font-extrabold leading-[1.2] tracking-[-0.04em] text-[#0b1020] sm:text-6xl sm:leading-[1.08]">
          손잡다매칭이 우리 회사에
          <br /> 맞는지 먼저 물어보세요
        </h1>

        <div className="mt-8 grid gap-8 sm:mt-12 lg:grid-cols-[1.05fr_1fr] lg:gap-12">
          {/* 양식 */}
          <div className="rounded-3xl bg-white p-5 shadow-sm ring-1 ring-black/5 sm:p-10">
            {done ? (
              <div className="flex min-h-[420px] flex-col items-center justify-center text-center">
                <CheckCircle2 className="h-12 w-12 text-primary" />
                <h2 className="mt-5 text-2xl font-bold tracking-tight text-[#0b1020]">데모 신청이 접수되었습니다</h2>
                <p className="mt-3 break-keep text-[15px] text-[#3b4256]">
                  담당자가 확인 후 남겨주신 연락처로 연락드리겠습니다.
                </p>
                <Link href="/" className="mt-8 text-sm font-semibold text-primary hover:underline">
                  메인으로 돌아가기
                </Link>
              </div>
            ) : (
              <form onSubmit={submit} noValidate>
                <h2 className="text-xl font-bold tracking-tight text-[#0b1020] sm:text-2xl">데모 신청</h2>

                <div className="mt-6 space-y-5">
                  <div className="grid gap-5 sm:grid-cols-2">
                    <label className="block">
                      <span className="text-xs font-medium text-[#3b4256]">회사명 *</span>
                      <input value={form.company} onChange={set("company")} maxLength={100} className={input} />
                    </label>
                    <label className="block">
                      <span className="text-xs font-medium text-[#3b4256]">담당자명 *</span>
                      <input value={form.name} onChange={set("name")} maxLength={50} className={input} />
                    </label>
                  </div>
                  <div className="grid gap-5 sm:grid-cols-2">
                    <label className="block">
                      <span className="text-xs font-medium text-[#3b4256]">이메일 *</span>
                      <input type="email" value={form.email} onChange={set("email")} maxLength={254} className={input} />
                    </label>
                    <label className="block">
                      <span className="text-xs font-medium text-[#3b4256]">연락처</span>
                      <input type="tel" value={form.phone} onChange={set("phone")} maxLength={30} className={input} />
                    </label>
                  </div>

                  <div>
                    <span className="text-xs font-medium text-[#3b4256]">어떻게 이용하실 예정인가요?</span>
                    <div className="mt-2 grid gap-1 sm:grid-cols-3 rounded-xl bg-[#f4f6fa] p-1">
                      {ROLES.map((r) => (
                        <button
                          key={r.v}
                          type="button"
                          onClick={() => setRole(r.v)}
                          className={`rounded-lg px-2 py-2.5 text-[13px] font-semibold transition-colors ${
                            role === r.v ? "bg-[#0b1020] text-white" : "text-[#3b4256] hover:bg-white"
                          }`}
                        >
                          {r.l}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <span className="text-xs font-medium text-[#3b4256]">관심 분야 <span className="text-[#6b7287]">(여러 개 선택)</span></span>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {HOME_CATEGORIES.map((c) => {
                        const on = cats.includes(c.label);
                        return (
                          <button
                            key={c.label}
                            type="button"
                            onClick={() => setCats(on ? cats.filter((x) => x !== c.label) : [...cats, c.label])}
                            className={`rounded-lg px-3 py-2 text-[13px] font-medium transition-colors ${
                              on ? "bg-primary text-white" : "bg-[#f4f6fa] text-[#3b4256] hover:bg-primary/10 hover:text-primary"
                            }`}
                          >
                            {c.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <label className="block">
                    <span className="text-xs font-medium text-[#3b4256]">궁금한 점</span>
                    <textarea
                      value={form.message}
                      onChange={set("message")}
                      rows={3}
                      maxLength={2000}
                      placeholder="예: 임상 CRO를 찾고 있는데 어떻게 진행되나요?"
                      className={`${input} resize-none`}
                    />
                  </label>

                  {/* 개인정보 수집·이용 동의(개인정보 보호법 제15조) */}
                  <div className="rounded-xl bg-[#f4f6fa] p-4">
                    <label className="flex items-start gap-2.5">
                      <input
                        type="checkbox"
                        checked={agree}
                        onChange={(e) => setAgree(e.target.checked)}
                        className="mt-0.5 h-4 w-4 rounded border-[#0b1020]/30 text-primary focus:ring-primary"
                      />
                      <span className="text-[13px] text-[#2a3145]">
                        개인정보 수집·이용에 동의합니다. (필수)
                        <button type="button" onClick={() => setShowTerms(!showTerms)} className="ml-1.5 text-[#6b7287] underline">
                          {showTerms ? "접기" : "내용 보기"}
                        </button>
                      </span>
                    </label>
                    {showTerms && (
                      <ul className="mt-3 space-y-1 pl-6 text-xs leading-relaxed text-[#3b4256]">
                        <li>· 수집 항목: 회사명, 담당자명, 이메일, (선택) 연락처, 문의 내용</li>
                        <li>· 이용 목적: 데모 신청 회신</li>
                        <li>· 보유 기간: 이용 목적을 달성하면 지체 없이 파기합니다. 관계 법령에 보존 의무가 있으면 그 기간 동안 보관합니다.</li>
                        <li>· 동의를 거부할 수 있으며, 거부하면 데모 신청을 할 수 없습니다.</li>
                      </ul>
                    )}
                  </div>

                  {error && <p className="text-sm font-medium text-red-600">{error}</p>}

                  <button
                    type="submit"
                    disabled={sending}
                    className="group inline-flex w-full items-center justify-center gap-2 rounded-full bg-primary sm:w-auto px-7 py-3.5 text-sm font-semibold text-white transition-colors hover:bg-primary-dark disabled:opacity-60"
                  >
                    {sending ? "접수 중..." : "데모 신청하기"}
                    {!sending && <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />}
                  </button>
                </div>
              </form>
            )}
          </div>

          {/* 오른쪽: 그라데이션 판 + 이용하면 좋은 점 */}
          <div>
            <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#1e3a8a] via-primary to-[#06b6d4] p-6 sm:p-8">
              <div aria-hidden className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-white/20 blur-3xl" />
              <div className="relative rounded-2xl bg-white p-5 shadow-xl">
                <p className="text-[11px] font-semibold text-[#6b7287]">진행 순서</p>
                <ol className="mt-3 space-y-2.5">
                  {["데모 신청", "담당자 연락", "가입·의뢰 등록 안내"].map((s, i) => (
                    <li key={s} className="flex items-center gap-3">
                      <span className="flex h-7 w-7 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary">{i + 1}</span>
                      <span className="text-sm font-semibold text-[#0b1020]">{s}</span>
                    </li>
                  ))}
                </ol>
              </div>
            </div>

            <p className="mt-8 break-keep text-xl font-medium leading-snug tracking-tight text-[#0b1020]/45 sm:text-[1.75rem]">
              손잡다매칭을 쓰면 무엇이 달라지나요?
            </p>
            <ul className="mt-5 space-y-4">
              {POINTS.map((p) => (
                <li key={p} className="flex gap-3">
                  <CornerDownRight className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
                  <span className="break-keep text-[15px] sm:text-[17px] text-[#0b1020]">{p}</span>
                </li>
              ))}
            </ul>

            <p className="mt-10 text-sm text-[#3b4256]">
              바로 시작하시겠어요?{" "}
              <Link href="/signup" className="font-semibold text-primary hover:underline">회원가입</Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
