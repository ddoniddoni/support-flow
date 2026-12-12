import { useMutation, useQueryClient } from "@tanstack/react-query";

import { recordDemoEvent } from "@/features/demo/demo-missions";

import { createTicket } from "../api/tickets-api";

export function useCreateTicket() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: createTicket,
    onSuccess: () => {
      recordDemoEvent("ticket-created");
      void queryClient.invalidateQueries({ queryKey: ["tickets"] });
      void queryClient.invalidateQueries({ queryKey: ["dashboard-stats"] });
      void queryClient.invalidateQueries({ queryKey: ["ai-dashboard-stats"] });
      void queryClient.invalidateQueries({ queryKey: ["ai-review-queue"] });
    },
  });
}
