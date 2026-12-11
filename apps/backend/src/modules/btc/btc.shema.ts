import { z } from "zod";

export const btcOrderSchema = z.object({
  roundId: z.string().uuid(),
  side: z.enum(["UP", "DOWN"]),
  amount: z.number().finite().min(1),
});

export type BtcOrderInput = z.infer<typeof btcOrderSchema>;
