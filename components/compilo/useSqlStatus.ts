"use client";

// Klases skolēna SQL kopsavilkums skolotājam (BACKLOG 32, migrācija v39). Sūta tikai klases biedrs, 3 s pēc
// pēdējās palaišanas savā datubāzē, un tikai tad, ja kopsavilkums ir mainījies.
import { useCallback, useEffect, useRef } from "react";
import { loadBrowserClient } from "@/lib/supabase/client";
import type { SqlSchema } from "@/lib/compilo/runner-sql";
import { buildSqlStatus } from "@/lib/compilo/sql-status";

const SEND_DELAY_MS = 3000;

export function useSqlStatus(enabled: boolean) {
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const sent = useRef<string | null>(null);

  const report = useCallback(
    (schema: SqlSchema, history: readonly string[]) => {
      if (!enabled) return;
      const status = buildSqlStatus(schema, history);
      const body = JSON.stringify(status);
      if (body === sent.current) return;
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(async () => {
        timer.current = null;
        try {
          const sb = await loadBrowserClient();
          const { error } = await sb.rpc("rpc_save_compilo_sql_status", { p_tables: status.tables, p_queries: status.queries });
          if (error) throw error;
          sent.current = body;
        } catch (error) {
          // Skolotājs redzēs iepriekšējo kopsavilkumu. Skolēna darbu tas netraucē.
          console.error("compilo sql status", error);
        }
      }, SEND_DELAY_MS);
    },
    [enabled],
  );

  const clear = useCallback(async () => {
    if (!enabled) return;
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    sent.current = null;
    try {
      const { error } = await (await loadBrowserClient()).rpc("rpc_clear_compilo_sql_status");
      if (error) throw error;
    } catch (error) {
      console.error("compilo sql status clear", error);
    }
  }, [enabled]);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  return { report, clear };
}
