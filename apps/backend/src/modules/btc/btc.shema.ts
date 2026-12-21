import { z } from "zod";

export const btcOrderSchema = z.object({
  roundId: z.string().uuid(),
  side: z.enum(["UP", "DOWN"]),
  amount: z.number().finite().min(1),
});

export const btcOverrideSchema = z.object({
  roundId: z.string().uuid(),
  side: z.enum(["UP", "DOWN"]).nullable(),
});

export type BtcOrderInput = z.infer<typeof btcOrderSchema>;
export type BtcOverrideInput = z.infer<typeof btcOverrideSchema>;
