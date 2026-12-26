import { z } from "zod";

export const enquirySchema = z.object({
  spaceId: z.uuid(),
  message: z.string().trim().min(10, "Write your question in at least 10 characters.").max(1000),
});
export const enquiryReplySchema = z.object({
  enquiryId: z.uuid(),
  reply: z.string().trim().min(2, "Write a reply.").max(1000),
});
