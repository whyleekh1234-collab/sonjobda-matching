import { createClient } from "@/lib/supabase/client";

// 의뢰서 첨부파일(55단계).
//
// 임상시험계획서처럼 회사명이 찍힌 문서가 대부분이라 매칭 전에는 아무도
// 열 수 없다. 의뢰를 올린 회사, 운영자, 최종 매칭된 파트너사만 연다.
// 판단은 서버(/api/request-attachment)가 요청마다 다시 한다.

const BUCKET = "request-attachments";
const MAX_BYTES = 10 * 1024 * 1024;

// 확장자 → 저장할 때 붙일 형식. 브라우저가 .hwp 형식을 비워 보내는 일이 많아
// 파일이 알려 주는 형식 대신 확장자로 정한다.
const TYPES: Record<string, string> = {
  pdf: "application/pdf",
  doc: "application/msword",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xls: "application/vnd.ms-excel",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  ppt: "application/vnd.ms-powerpoint",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  hwp: "application/x-hwp",
};

export const REQUEST_ATTACHMENT_ACCEPT = Object.keys(TYPES).map((e) => `.${e}`).join(",");

const extOf = (name: string) => (name.split(".").pop() ?? "").toLowerCase();

export function validateRequestAttachment(file: File): string | null {
  if (!TYPES[extOf(file.name)]) return "PDF, Word, Excel, PowerPoint, 한글, JPG, PNG 파일만 올릴 수 있습니다.";
  if (file.size > MAX_BYTES) return "파일 크기는 10MB 이하만 가능합니다.";
  return null;
}

// 의뢰 하나에 파일 하나. 경로는 회사 폴더 바로 아래 「의뢰id.확장자」 —
// 탈퇴 때 회사 폴더를 훑어 지우는 코드(api/account/delete)가 한 단계만 본다.
const pathsFor = (companyId: string, requestId: string) =>
  [...new Set(Object.keys(TYPES))].map((e) => `${companyId}/${requestId}.${e}`);

export async function uploadRequestAttachment(companyId: string, requestId: string, file: File): Promise<void> {
  const err = validateRequestAttachment(file);
  if (err) throw new Error(err);
  const ext = extOf(file.name);
  const path = `${companyId}/${requestId}.${ext}`;
  const supabase = createClient();
  // 덮어쓰기(upsert)는 insert 정책과 부딪힌다. 예전 파일을 먼저 치운다.
  await supabase.storage.from(BUCKET).remove(pathsFor(companyId, requestId));
  const { error: upErr } = await supabase.storage.from(BUCKET).upload(path, file, { contentType: TYPES[ext] });
  if (upErr) throw new Error("첨부파일을 올리지 못했습니다: " + upErr.message);
  const { error } = await supabase.rpc("set_request_attachment", { p_request_id: requestId, p_path: path, p_name: file.name });
  if (error) throw new Error(error.message);
}

export async function removeRequestAttachment(companyId: string, requestId: string): Promise<void> {
  const supabase = createClient();
  await supabase.storage.from(BUCKET).remove(pathsFor(companyId, requestId));
  const { error } = await supabase.rpc("set_request_attachment", { p_request_id: requestId, p_path: null, p_name: null });
  if (error) throw new Error(error.message);
}

// 열람용 서명 링크. 볼 자격이 없으면 서버가 거절한다.
export async function openRequestAttachment(requestId: string): Promise<string> {
  const res = await fetch("/api/request-attachment", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ requestId }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.url) throw new Error(data.message ?? "첨부파일을 열 수 없습니다.");
  return data.url as string;
}
