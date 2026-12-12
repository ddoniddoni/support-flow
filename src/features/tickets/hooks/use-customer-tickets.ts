import { useQuery } from "@tanstack/react-query";

import { listCustomerTickets } from "../api/tickets-api";

export function useCustomerTickets({ customerId, excludeTicketId, enabled }: { customerId: string | null; excludeTicketId: string; enabled: boolean }) {
  return useQuery({
    queryKey: ["customer-tickets", customerId, excludeTicketId],
    queryFn: () => listCustomerTickets({ customerId: customerId as string, excludeTicketId }),
    enabled: enabled && !!customerId,
    staleTime: 60_000,
  });
}
