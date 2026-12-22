import { z } from "zod";
export const reportSchema = z
  .object({
    summary: z.string().trim().min(1).max(1400),
    items: z.array(z.string().max(500)).max(10),
    verdict: z.enum(["ready", "pass", "revise", "coverage"]),
  })
  .strict();
export const handoffSchema = reportSchema.extend({
  role: z.enum(["explorer", "planner", "reviewer", "tester"]),
  reads: z.array(z.string()),
  run: z.number(),
});
export type Report = z.infer<typeof reportSchema>;
export type Handoff = z.infer<typeof handoffSchema>;
