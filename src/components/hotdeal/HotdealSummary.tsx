import { dateLabel, discountRate, timeLabel, won, type AdminHotdeal, type Hotdeal, type MyHotdeal } from "@/lib/data/hotdeals";

// 의뢰사·파트너사·관리자 화면이 같은 모양을 쓴다.
export default function HotdealSummary({ deal }: { deal: Hotdeal | MyHotdeal | AdminHotdeal }) {
  return (
    <>
      <p className="text-sm font-semibold text-primary">
        {dateLabel(deal.event_date)} <span className="tabular-nums">{timeLabel(deal)}</span>
      </p>
      <h3 className="mt-1 break-keep text-lg font-bold text-foreground">{deal.title}</h3>
      <div className="mt-3 flex flex-wrap items-baseline gap-x-2">
        <span className="text-lg font-bold text-red-600">{discountRate(deal)}%</span>
        <span className="text-xl font-bold tabular-nums text-foreground">{won(deal.deal_price)}</span>
        <span className="text-sm tabular-nums text-foreground/50 line-through">{won(deal.list_price)}</span>
      </div>
      <dl className="mt-4 space-y-2 text-sm">
        <div>
          <dt className="text-xs font-semibold text-foreground/60">포함 내용</dt>
          <dd className="mt-0.5 whitespace-pre-line break-words text-foreground/80">{deal.includes}</dd>
        </div>
        {deal.note && (
          <div>
            <dt className="text-xs font-semibold text-foreground/60">참고 사항</dt>
            <dd className="mt-0.5 whitespace-pre-line break-words text-foreground/80">{deal.note}</dd>
          </div>
        )}
      </dl>
      <p className="mt-3 text-xs text-foreground/60">신청 마감 {dateLabel(deal.apply_by)}</p>
    </>
  );
}
