import { cn } from "@/lib/utils";

interface BadgeProps {
  children: React.ReactNode;
  variant?: "new" | "sale" | "trending" | "hot";
  className?: string;
}

export function Badge({ children, variant = "new", className }: BadgeProps) {
  const variants = {
    new: "bg-brand-black text-white",
    sale: "bg-brand-red text-white",
    trending: "bg-brand-gold text-white",
    hot: "bg-orange-500 text-white",
  };

  return (
    <span
      className={cn(
        "inline-flex items-center px-2 py-0.5 text-[10px] font-bold uppercase tracking-widest",
        variants[variant],
        className
      )}
    >
      {children}
    </span>
  );
}
