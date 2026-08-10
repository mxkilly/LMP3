// Branded payment method chips — inline SVG for crisp rendering at any size

function Chip({ children, className }: { children: React.ReactNode; className: string }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1.5 text-[10px] font-bold leading-none tracking-wide select-none ${className}`}
    >
      {children}
    </span>
  );
}

export function MtnMomoBadge() {
  return (
    <Chip className="bg-[#FFCB05] text-[#0D0D0D]">
      <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-[#0D0D0D] text-[#FFCB05] text-[7px] font-black flex-shrink-0">M</span>
      MTN MoMo
    </Chip>
  );
}

export function TelecelBadge() {
  return (
    <Chip className="bg-[#E30613] text-white">
      <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-white/20 text-white text-[7px] font-black flex-shrink-0">T</span>
      Telecel Cash
    </Chip>
  );
}

export function AirtelBadge() {
  return (
    <Chip className="bg-[#C41230] text-white">
      <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-white/20 text-white text-[7px] font-black flex-shrink-0">AT</span>
      AirtelTigo
    </Chip>
  );
}

export function CardBadge() {
  return (
    <Chip className="bg-[#1C1917] text-white border border-gray-700">
      <svg width="13" height="10" viewBox="0 0 13 10" fill="none" className="flex-shrink-0">
        <rect width="13" height="10" rx="1.5" fill="#374151"/>
        <rect x="0" y="2.5" width="13" height="2.5" fill="#6B7280"/>
        <rect x="2" y="6.5" width="4" height="1.5" rx="0.5" fill="#9CA3AF"/>
      </svg>
      Card
    </Chip>
  );
}

export function CashBadge() {
  return (
    <Chip className="bg-[#15803D] text-white">
      <svg width="12" height="12" viewBox="0 0 12 12" fill="none" className="flex-shrink-0">
        <path d="M2 3h8v6H2z" stroke="white" strokeWidth="1" strokeOpacity="0.7" fill="none" strokeLinejoin="round"/>
        <circle cx="6" cy="6" r="1.5" stroke="white" strokeWidth="0.8" strokeOpacity="0.7"/>
      </svg>
      On Delivery
    </Chip>
  );
}

export function AllPaymentBadges({
  onlinePayment = false,
  payOnDelivery = false,
}: {
  onlinePayment?: boolean;
  payOnDelivery?: boolean;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {onlinePayment && <CardBadge />}
      {payOnDelivery && <CashBadge />}
    </div>
  );
}
