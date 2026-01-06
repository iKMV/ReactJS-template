import { useEffect, useState } from "react";
import { apiFetch } from "../api/client";
import { getCurrentUser } from "../auth/token";

export function useSystemTitle() {
  const [systemTitle, setSystemTitle] = useState<string>("");

  useEffect(() => {
    let cancelled = false;

    async function loadSystemTitle() {
      try {
        const jwtUser = getCurrentUser();
        const systemId = jwtUser?.system_id || "1";

        const data = await apiFetch<{ id: number; name?: string }>(
          `/api/systems/name?id=${encodeURIComponent(String(systemId))}`,
        ).catch(() => null);
        const title = (data?.name ?? "") as string;

        if (cancelled) return;
        setSystemTitle(title);
      } catch {
        if (cancelled) return;
        setSystemTitle("");
      }
    }

    loadSystemTitle();

    return () => {
      cancelled = true;
    };
  }, []);

  return systemTitle;
}
