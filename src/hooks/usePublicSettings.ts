"use client";

import { useEffect, useState } from "react";
import {
  mergePublicSettings,
  type PublicSettings,
} from "@/lib/publicSettings";

let cached: PublicSettings | null = null;
let request: Promise<PublicSettings> | null = null;

async function loadSettings(force = false): Promise<PublicSettings> {
  if (request) return request;
  if (cached && !force) return cached;

  const pending = fetch("/api/settings", { cache: "no-store" })
    .then(async (response) => {
      if (!response.ok) throw new Error("Unable to load site settings");
      const payload = await response.json();
      return mergePublicSettings(payload.settings);
    })
    .catch(() => mergePublicSettings())
    .then((settings) => {
      cached = settings;
      return settings;
    })
    .finally(() => {
      request = null;
    });

  request = pending;
  return pending;
}

export function usePublicSettings(): PublicSettings {
  const [settings, setSettings] = useState<PublicSettings>(
    cached ?? mergePublicSettings()
  );

  useEffect(() => {
    let active = true;
    const refresh = () => {
      loadSettings(true).then((next) => {
        if (active) setSettings(next);
      });
    };
    refresh();
    window.addEventListener("lampsi-settings-updated", refresh);
    return () => {
      active = false;
      window.removeEventListener("lampsi-settings-updated", refresh);
    };
  }, []);

  return settings;
}
