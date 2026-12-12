import { useMutation, useQueryClient } from "@tanstack/react-query";

import { recordDemoEvent } from "@/features/demo/demo-missions";

import {
  createTicketReply,
  type CreateTicketReplyInput,
} from "../api/tickets-api";

export function useCreateTicketReply() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: createTicketReply,
    onSuccess: async (_data, input: CreateTicketReplyInput) => {
      if (!input.isInternal && input.profile.role !== "customer") recordDemoEvent("reply-sent");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["notifications"] }),
        queryClient.invalidateQueries({
          queryKey: ["ticket", input.ticketId],
        }),
        queryClient.invalidateQueries({ queryKey: ["tickets"] }),
        queryClient.invalidateQueries({ queryKey: ["dashboard-stats"] }),
        queryClient.invalidateQueries({ queryKey: ["agent-management"] }),
      ]);
      await queryClient.refetchQueries({
        queryKey: ["ticket", input.ticketId],
      });
    },
  });
}
