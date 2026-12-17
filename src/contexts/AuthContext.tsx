"use client";

import { createContext, useContext, useState, useEffect, useRef, type ReactNode } from "react";
import type { Session } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";
import { uploadCompanyLicense } from "@/lib/data/companyLicense";
import { uploadCompanyLogo } from "@/lib/data/companyLogo";
import { reportFailure } from "@/lib/errorMessage";
import type { User, Role, PartnerCategory, UserStatus } from "@/types/auth";

interface AuthContextType {
  user: User | null;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<void>;
  signup: (data: {
    email: string;
    password: string;
    name: string;
    company: string;
    businessNumber: string;
    phone: string;
    address?: string;
    roles: Role[];
    partnerCategories?: PartnerCategory[];
    /** 기관 종류. 병원은 의뢰사로만 가입한다(phase30). */
    orgType?: "company" | "hospital";
    /** 사업자 등록 형태. 고유번호증은 국세청 조회 대상이 아니다(phase31). */
    regDocType?: "business" | "unique";
    inviteToken?: string;
    marketingConsent?: boolean; // 선택. 광고성 정보 수신 동의.
    logo?: File | null; // 선택. 가입 직후 올린다.
    license?: File | null; // 회사를 처음 등록할 때 필수. 사업자등록증.
  }) => Promise<{ needsEmailConfirmation: boolean; licenseError?: string | null }>;
  findEmailByPhone: (name: string, phone: string) => Promise<string>;
  findEmailByEmail: (name: string, email: string) => Promise<string>;
  // 이름 + 전화번호로 본인을 확인한 뒤, 그 계정 이메일로 Supabase가 실제
  // 재설정 링크를 발송한다. 링크를 눌러 도착하는 곳은 /reset-password/confirm.
  requestPasswordReset: (email: string) => Promise<void>;
  /** 로그인 이메일을 바꾼다. 새 주소로 확인 링크가 가고, 누르면 반영된다. */
  changeEmail: (newEmail: string) => Promise<void>;
  logout: () => Promise<void>;
  switchRole: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | null>(null);

// profiles + companies + auth 이메일을 화면이 지금까지 써 온 평평한 User
// 모양으로 합친다. 18개 파일이 이 모양을 그대로 쓰고 있어서, 데이터 출처만
// localStorage에서 Supabase로 바꾸고 내보내는 모양은 유지한다.
type ProfileRow = {
  id: string;
  company_id: string;
  member_code: string;
  name: string;
  phone: string | null;
  roles: Role[];
  active_role: Role;
  partner_categories: PartnerCategory[] | null;
  status: UserStatus;
  is_company_admin: boolean;
  is_platform_admin: boolean;
  marketing_consent: boolean;
  marketing_consent_at: string | null;
  created_at: string;
  companies: {
    name: string;
    business_number: string;
    address: string | null;
    logo_path: string | null;
    org_type: string | null;
  } | null;
};

function toUser(profile: ProfileRow, email: string): User {
  return {
    id: profile.id,
    memberCode: profile.member_code,
    email,
    name: profile.name,
    companyId: profile.company_id,
    company: profile.companies?.name ?? "",
    companyLogo: profile.companies?.logo_path ?? null,
    orgType: profile.companies?.org_type === "hospital" ? "hospital" : "company",
    businessNumber: profile.companies?.business_number ?? "",
    roles: profile.roles,
    activeRole: profile.active_role,
    ...(profile.partner_categories?.length && { partnerCategories: profile.partner_categories }),
    ...(profile.phone && { phone: profile.phone }),
    ...(profile.companies?.address && { address: profile.companies.address }),
    status: profile.status,
    isCompanyAdmin: profile.is_company_admin,
    isPlatformAdmin: profile.is_platform_admin,
    marketingConsent: profile.marketing_consent ?? false,
    marketingConsentAt: profile.marketing_consent_at ?? null,
    createdAt: profile.created_at,
  };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [supabase] = useState(() => createClient());
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  // signup()이 자체적으로 signOut을 호출할 때, 그사이 onAuthStateChange가
  // 끼어들어 잠깐 로그인된 것처럼 user를 세팅했다가 다시 지우는 깜빡임을 막는다.
  const suppressAuthEvent = useRef(false);

  const loadProfile = async (session: Session): Promise<User | null> => {
    const { data, error } = await supabase
      .from("profiles")
      .select(
        "id, company_id, member_code, name, phone, roles, active_role, partner_categories, status, is_company_admin, is_platform_admin, marketing_consent, marketing_consent_at, created_at, companies(name, business_number, address, logo_path, org_type)"
      )
      .eq("id", session.user.id)
      .single();

    if (error || !data) return null;
    return toUser(data as unknown as ProfileRow, session.user.email ?? "");
  };

  /**
   * 회원 사이트가 볼 프로필.
   *
   * 운영자 세션은 "로그인하지 않은 것"으로 다룬다. login()에서 막고
   * 있었지만 그건 이 화면에서 직접 로그인할 때뿐이다. 관리자 페이지에서
   * 로그인한 뒤 메인으로 넘어오면 세션 복구 경로를 타는데, 거기에는
   * 검사가 없어 운영자가 의뢰사 배지를 달고 나타났다.
   *
   * 운영자 프로필도 roles를 비울 수 없어(스키마 제약) client가 박혀 있는
   * 탓이다. 세션을 비워 두면 배지만 사라지는 게 아니라 의뢰 등록·견적
   * 제출 같은 회원 전용 화면도 함께 닫힌다. 손잡다메디칼이 자기 플랫폼의
   * 거래 당사자가 되는 길을 막는 것이 목적이므로, 그게 맞다.
   */
  const loadMemberProfile = async (session: Session): Promise<User | null> => {
    const profile = await loadProfile(session);
    return profile && !profile.isPlatformAdmin ? profile : null;
  };

  useEffect(() => {
    supabase.auth.getSession().then(async ({ data: { session } }) => {
      if (session) setUser(await loadMemberProfile(session));
      setIsLoading(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange(async (_event, session) => {
      if (suppressAuthEvent.current) return;
      if (session) {
        setUser(await loadMemberProfile(session));
      } else {
        setUser(null);
      }
    });

    return () => listener.subscription.unsubscribe();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const login = async (email: string, password: string) => {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });

    if (error) {
      // Confirm email이 켜진 상태에서 인증 전에 로그인하면 여기로 온다.
      // 비밀번호 오류로 뭉뚱그리면 사용자가 원인을 못 찾는다.
      if (/email not confirmed/i.test(error.message)) {
        throw new Error("이메일 인증이 필요합니다. 가입 시 받은 메일의 링크를 눌러주세요.");
      }
      throw new Error("이메일 또는 비밀번호가 올바르지 않습니다.");
    }

    const profile = await loadProfile(data.session);
    if (!profile) {
      await supabase.auth.signOut();
      throw new Error("계정 정보가 올바르지 않습니다. 관리자에게 문의해주세요.");
    }

    if (profile.status === "pending") {
      await supabase.auth.signOut();
      throw new Error("관리자 승인 대기 중입니다. 승인 후 로그인할 수 있습니다.");
    }

    // 운영자는 일반 사이트에 들어올 수 없다.
    //
    // 운영자 프로필도 roles를 비울 수 없어(스키마 제약) client가 박혀 있는데,
    // 그대로 두면 운영자가 의뢰사로 보이고 의뢰 등록·견적 제출까지 된다.
    // 손잡다메디칼이 자기 플랫폼의 거래 당사자가 되는 셈이라 막는다.
    if (profile.isPlatformAdmin) {
      await supabase.auth.signOut();
      throw new Error("운영자 계정입니다. 관리자 페이지(/admin)로 로그인해주세요.");
    }

    if (profile.status === "suspended") {
      await supabase.auth.signOut();
      throw new Error("정지된 계정입니다. 관리자에게 문의해주세요.");
    }

    setUser(profile);
  };

  const signup = async (data: {
    email: string;
    password: string;
    name: string;
    company: string;
    businessNumber: string;
    phone: string;
    address?: string;
    roles: Role[];
    partnerCategories?: PartnerCategory[];
    /** 기관 종류. 병원은 의뢰사로만 가입한다(phase30). */
    orgType?: "company" | "hospital";
    /** 사업자 등록 형태. 고유번호증은 국세청 조회 대상이 아니다(phase31). */
    regDocType?: "business" | "unique";
    inviteToken?: string;
    marketingConsent?: boolean;
    logo?: File | null;
    license?: File | null;
  }) => {
    // 폼 값을 계정 메타데이터로 넘긴다. 회사와 프로필 생성은 auth.users의
    // on_auth_user_created 트리거가 같은 트랜잭션 안에서 처리한다.
    // 이렇게 해야 Confirm email 설정(가입 직후 세션 유무)과 무관하게 동작하고,
    // 계정만 생기고 프로필은 없는 껍데기가 남지 않는다.
    const { data: signUpData, error: signUpError } = await supabase.auth.signUp({
      email: data.email,
      password: data.password,
      options: {
        data: {
          name: data.name,
          phone: data.phone,
          business_number: data.businessNumber,
          company_name: data.company,
          address: data.address ?? "",
          roles: data.roles,
          active_role: data.roles[0],
          partner_categories: data.partnerCategories ?? [],
          // 병원으로 가입하면 트리거가 roles를 {client}로 고정한다.
          org_type: data.orgType ?? "company",
          reg_doc_type: data.regDocType ?? "business",
          // 이미 등록된 회사에 합류하려면 이 토큰이 있어야 한다.
          // 트리거가 검사하고, 없으면 가입 자체가 취소된다.
          invite_token: data.inviteToken ?? "",
          // 선택 항목. 트리거가 이 값을 profiles로 옮기고 동의 시각을 남긴다.
          marketing_consent: data.marketingConsent ?? false,
        },
      },
    });

    if (signUpError) {
      if (/already\s*(been\s*)?registered/i.test(signUpError.message)) {
        throw new Error("이미 가입된 이메일입니다.");
      }
      // 이메일 인증 기록이 없으면 DB 트리거가 계정 생성을 거절한다(56단계).
      // Supabase는 트리거 문구를 그대로 주기도, 뭉뚱그려 주기도 한다.
      if (/이메일 인증을 먼저|Database error saving new user/i.test(signUpError.message)) {
        throw new Error("Database error saving new user");
      }
      throw new Error("회원가입에 실패했습니다. 입력값을 확인하고 다시 시도해주세요.");
    }

    // Confirm email이 꺼져 있으면 가입 직후 로그인 상태가 된다. 승인 전까지는
    // 로그인 상태가 아니어야 하므로 바로 끊는다. suppress 플래그로 그사이
    // onAuthStateChange가 화면에 잠깐 로그인된 모습을 비추는 걸 막는다.
    let licenseError: string | null = null;
    if (signUpData.session) {
      suppressAuthEvent.current = true;
      // 로고는 세션이 있는 이 짧은 순간에 올린다. 실패해도 가입은 유효하다 —
      // 마이페이지에서 다시 올릴 수 있으니 조용히 넘어간다.
      if ((data.logo || data.license) && signUpData.user) {
        const { data: p } = await supabase.from("profiles").select("company_id").eq("id", signUpData.user.id).single();
        if (p?.company_id) {
          if (data.logo) {
            try {
              await uploadCompanyLogo(p.company_id, data.logo);
            } catch (e) {
              console.error("logo upload at signup", e);
            }
          }
          // 사업자등록증은 조용히 넘기지 않는다. 운영자가 승인 판단에 쓰는
          // 서류라 없으면 심사를 못 한다. 계정은 이미 만들어졌으므로 가입을
          // 되돌리지는 못하고, 대신 사용자에게 알려 다시 올리게 한다.
          if (data.license) {
            try {
              await uploadCompanyLicense(p.company_id, data.license);
            } catch (e) {
              licenseError = e instanceof Error ? e.message : "사업자등록증을 올리지 못했습니다.";
            }
          }
        }
      }

      // 운영자에게 가입 신청을 알린다. 반드시 signOut 전이어야 한다 — 이
      // 라우트는 세션으로 "누가 방금 가입했는지"를 확인한다.
      //
      // 전에는 가입 화면에서 이 함수가 돌아온 뒤에 불렀다. 그때는 이미 아래
      // signOut이 지나간 뒤라 늘 "세션 없음"으로 돌아갔고, 메일을 보내기 전에
      // 돌아가니 실패 기록에도 남지 않았다. 운영자는 가입 알림을 한 번도 받지
      // 못했고 아무도 몰랐다. 라우트만 따로 두드려 본 확인은 통과했다.
      //
      // 서류 업로드 뒤에 부른다. 메일에 등록증 첨부 여부가 들어가기 때문이다.
      // 기다린다 — 기다리지 않고 바로 signOut하면 요청이 쿠키를 싣기 전에
      // 세션이 지워질 수 있다. 실패해도 가입은 되돌리지 않고 기록만 남긴다.
      try {
        const res = await fetch("/api/notify/signup", { method: "POST" });
        const out = (await res.json().catch(() => ({}))) as { sent?: boolean; reason?: string };
        if (!res.ok || !out.sent) {
          reportFailure("가입 알림 메일", out.reason ?? `HTTP ${res.status}`);
        }
      } catch (e) {
        reportFailure("가입 알림 메일", e instanceof Error ? e.message : String(e));
      }

      await supabase.auth.signOut();
      suppressAuthEvent.current = false;
    } else {
      // 이메일 인증이 켜져 있으면 가입 직후 세션이 없어 위 알림을 부를 수
      // 없다. 그 상태로 조용히 넘어가면 운영자는 가입이 들어온 줄 모른다.
      // 설정을 바꾼 사람이 알 수 있게 남긴다.
      reportFailure("가입 알림 메일", "가입 직후 세션이 없어 운영자 알림을 보내지 못했습니다(이메일 인증 켜짐).");
    }

    return { needsEmailConfirmation: !signUpData.session, licenseError };
  };

  const findEmailByPhone = async (name: string, phone: string) => {
    const { data, error } = await supabase.rpc("rpc_find_email_by_phone", {
      p_name: name,
      p_phone: phone,
    });

    if (error || !data) {
      throw new Error("일치하는 회원 정보가 없습니다. 담당자 이름과 휴대폰 번호를 확인해주세요.");
    }
    return data as string;
  };

  const findEmailByEmail = async (name: string, email: string) => {
    const { data, error } = await supabase.rpc("rpc_find_email_by_email", {
      p_name: name,
      p_email: email,
    });

    if (error || !data) {
      throw new Error("일치하는 회원 정보가 없습니다. 담당자 이름과 이메일을 확인해주세요.");
    }
    return data as string;
  };

  // 가입 이메일로 재설정 링크를 보낸다.
  //
  // 그 주소로 계정이 있는지는 확인하지 않는다. Supabase도 없는 주소에
  // 오류를 내지 않는다 — 다르게 답하면 주소를 하나씩 넣어 보며 "이 회사
  // 사람이 가입했는지"를 알아낼 수 있다.
  const requestPasswordReset = async (email: string) => {
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/reset-password/confirm`,
    });
    if (error) {
      throw new Error("재설정 메일 발송에 실패했습니다. 잠시 후 다시 시도해주세요.");
    }
  };

  // 로그인 이메일 변경.
  //
  // 가입할 때 주소를 잘못 적으면 비밀번호 재설정도, 승인·제재 안내도
  // 받을 수 없다. 그런데 로그인은 된다 — 자기가 적은 주소와 비밀번호를
  // 아니까. 그래서 본인이 로그인한 상태에서 고치는 길을 연다.
  //
  // 확인 링크는 새 주소로 간다. 본인이 로그인한 채로 시작한 일이라
  // 그것으로 충분하다. 운영자가 남의 주소를 제 것으로 바꾸는 길은
  // 애초에 열지 않는다.
  //
  // Supabase의 "Secure email change"가 켜져 있으면 원래 주소도 확인해야
  // 하는데, 그 주소를 못 받아서 고치는 중이라면 영영 못 바꾼다. 그
  // 설정은 꺼 두어야 이 길이 뚫린다.
  const changeEmail = async (newEmail: string) => {
    const next = newEmail.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(next)) {
      throw new Error("이메일 형식이 올바르지 않습니다.");
    }
    if (next === user?.email?.toLowerCase()) {
      throw new Error("지금 쓰는 주소와 같습니다.");
    }
    const { error } = await supabase.auth.updateUser(
      { email: next },
      { emailRedirectTo: `${window.location.origin}/mypage` }
    );
    if (error) {
      if (/already|registered|exists/i.test(error.message)) {
        throw new Error("이미 다른 회원이 쓰는 이메일입니다.");
      }
      throw new Error("확인 메일을 보내지 못했습니다. 잠시 후 다시 시도해주세요.");
    }
  };

  const logout = async () => {
    await supabase.auth.signOut();
    setUser(null);
  };

  const switchRole = async () => {
    if (!user || !user.roles || user.roles.length < 2) return;
    const newRole: Role = user.activeRole === "client" ? "partner" : "client";

    const { error } = await supabase
      .from("profiles")
      .update({ active_role: newRole })
      .eq("id", user.id);

    if (error) return;
    setUser({ ...user, activeRole: newRole });
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        login,
        signup,
        findEmailByPhone,
        findEmailByEmail,
        requestPasswordReset,
        changeEmail,
        logout,
        switchRole,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth는 AuthProvider 내부에서 사용해야 합니다.");
  }
  return context;
}
