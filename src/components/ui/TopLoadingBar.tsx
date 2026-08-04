"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";

function Bar({ loading }: { loading: boolean }) {
  const [width, setWidth] = useState(0);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (loading) {
      setWidth(0);
      // Rapid initial jump to feel instant
      const t1 = setTimeout(() => setWidth(30), 10);
      const t2 = setTimeout(() => setWidth(60), 200);
      const t3 = setTimeout(() => setWidth(80), 600);
      timerRef.current = t3;
      return () => { clearTimeout(t1); clearTimeout(t2); clearTimeout(t3); };
    } else {
      setWidth(100);
      const t = setTimeout(() => setWidth(0), 400);
      timerRef.current = t;
      return () => clearTimeout(t);
    }
  }, [loading]);

  return (
    <div
      className="fixed top-0 left-0 right-0 z-[9999] pointer-events-none"
      style={{ height: 2 }}
    >
      <div
        className="h-full bg-brand-pink transition-[width,opacity] ease-out"
        style={{
          width: `${width}%`,
          opacity: width === 0 ? 0 : 1,
          transitionDuration: width === 100 ? "150ms" : "400ms",
        }}
      />
    </div>
  );
}

export default function TopLoadingBar() {
  const pathname     = usePathname();
  const searchParams = useSearchParams();
  const [loading, setLoading] = useState(false);
  const prevRef = useRef<string>("");

  useEffect(() => {
    const current = pathname + searchParams.toString();
    if (current !== prevRef.current) {
      prevRef.current = current;
      setLoading(true);
      const t = setTimeout(() => setLoading(false), 400);
      return () => clearTimeout(t);
    }
  }, [pathname, searchParams]);

  return <Bar loading={loading} />;
}
