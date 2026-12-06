import { z } from "zod";

export const createMarketSchema = z
  .object({
    title: z.string().trim().min(1),
    description: z.string().trim().min(1),
    opensAt: z.coerce.date(),
    closesAt: z.coerce.date(),
    outcomes: z
      .array(z.object({ name: z.enum(["Yes", "No"]) }))
      .length(2)
      .refine((outcomes) => new Set(outcomes.map((o) => o.name)).size === 2, {
        message: "Outcomes must be Yes and No",
      })
      .optional(),
  })
  .refine((data) => data.closesAt > data.opensAt, {
    message: "closesAt must be after opensAt",
  });

export type createMarketType = z.infer<typeof createMarketSchema>;