import { useQuery } from "@tanstack/react-query";

import type { Tables } from "@/types/database";

import { countTicketViews, type TicketViewCountKey } from "../api/tickets-api";

/** Lives under the "tickets" key so every ticket mutation that refreshes lists refreshes counts too. */
export function useTicketViewCounts({ profile, keys }: { profile: Pick<Tables<"profiles">, "id" | "role">; keys: TicketViewCountKey[] }) {
  return useQuery({
    queryKey: ["tickets", "view-counts", profile.id, profile.role, keys],
    queryFn: () => countTicketViews({ profile, keys }),
    refetchInterval: 30000,
  });
}
