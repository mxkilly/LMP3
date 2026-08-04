"use client";

import { useState, useRef, useCallback, useEffect } from "react";
import { GHANA_REGIONS } from "@/lib/utils";

interface NominatimAddress {
  road?: string;
  suburb?: string;
  neighbourhood?: string;
  quarter?: string;
  city?: string;
  town?: string;
  village?: string;
  state?: string;
}

interface NominatimResult {
  place_id: number;
  display_name: string;
  address: NominatimAddress;
}

interface Props {
  value: string;
  onChange: (address: string) => void;
  onSelectSuggestion?: (address: string, city: string, region: string) => void;
  placeholder?: string;
}

// Strip " Region" suffix and fuzzy-match against Ghana regions list
function mapToGhanaRegion(state?: string): string {
  if (!state) return "Greater Accra";
  const cleaned = state.replace(/ Region$/i, "").trim();
  const match = GHANA_REGIONS.find(
    (r) => r.toLowerCase() === cleaned.toLowerCase()
  );
  // Fallback: partial match (handles "Brong Ahafo" → "Brong-Ahafo")
  if (!match) {
    const partial = GHANA_REGIONS.find((r) =>
      r.toLowerCase().replace(/[-\s]/g, "").includes(cleaned.toLowerCase().replace(/[-\s]/g, ""))
    );
    return partial ?? "Greater Accra";
  }
  return match;
}

function buildShortAddress(address: NominatimAddress): string {
  const parts = [
    address.road,
    address.suburb ?? address.neighbourhood ?? address.quarter,
  ].filter(Boolean);
  return parts.join(", ");
}

export default function AddressAutocomplete({
  value,
  onChange,
  onSelectSuggestion,
  placeholder = "e.g. 12 Osu Badu St, East Legon",
}: Props) {
  const [suggestions, setSuggestions] = useState<NominatimResult[]>([]);
  const [open, setOpen] = useState(false);
  const [fetching, setFetching] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function onPointerDown(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, []);

  const fetchSuggestions = useCallback(async (q: string) => {
    if (q.length < 3) {
      setSuggestions([]);
      setOpen(false);
      return;
    }
    setFetching(true);
    try {
      // Use our server-side proxy to avoid CORS issues and add proper User-Agent
      const res = await fetch(`/api/geocode?q=${encodeURIComponent(q)}`);
      if (!res.ok) return;
      const data: NominatimResult[] = await res.json();
      setSuggestions(data);
      setOpen(data.length > 0);
    } catch {
      // fail silently — user can still type manually
    } finally {
      setFetching(false);
    }
  }, []);

  function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    const val = e.target.value;
    onChange(val);
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => fetchSuggestions(val), 500);
  }

  function handleSelect(result: NominatimResult) {
    const addr = buildShortAddress(result.address) || result.display_name.split(",")[0].trim();
    const city =
      result.address.city ??
      result.address.town ??
      result.address.village ??
      "";
    const region = mapToGhanaRegion(result.address.state);
    onChange(addr);
    onSelectSuggestion?.(addr, city, region);
    setOpen(false);
    setSuggestions([]);
  }

  return (
    <div ref={containerRef} className="relative">
      <input
        type="text"
        className="input-field pr-8"
        value={value}
        onChange={handleChange}
        onFocus={() => suggestions.length > 0 && setOpen(true)}
        placeholder={placeholder}
        autoComplete="off"
      />

      {/* Spinner */}
      {fetching && (
        <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2">
          <svg
            className="h-4 w-4 animate-spin text-gray-400"
            viewBox="0 0 24 24"
            fill="none"
            aria-hidden="true"
          >
            <circle
              className="opacity-25"
              cx="12" cy="12" r="10"
              stroke="currentColor" strokeWidth="4"
            />
            <path
              className="opacity-75"
              fill="currentColor"
              d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
            />
          </svg>
        </span>
      )}

      {/* Suggestions dropdown */}
      {open && suggestions.length > 0 && (
        <ul
          role="listbox"
          className="absolute z-50 left-0 right-0 top-full mt-1 bg-white border border-gray-200 shadow-lg max-h-56 overflow-y-auto"
        >
          {suggestions.map((s) => {
            const short = buildShortAddress(s.address);
            return (
              <li key={s.place_id} role="option" aria-selected={false}>
                <button
                  type="button"
                  className="w-full cursor-pointer text-left px-3 py-2.5 hover:bg-gray-50 border-b border-gray-100 last:border-0"
                  onMouseDown={(e) => {
                    e.preventDefault(); // prevent input blur before click fires
                    handleSelect(s);
                  }}
                >
                  {short && (
                    <span className="block text-sm font-medium text-gray-900 leading-snug">
                      {short}
                    </span>
                  )}
                  <span className="block text-xs text-gray-400 truncate leading-snug mt-0.5">
                    {s.display_name}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
