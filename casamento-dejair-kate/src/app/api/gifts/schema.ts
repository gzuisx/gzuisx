import { z } from "zod";

export const giftBodySchema = z.object({
  giftId: z.string().min(1).max(60),
  name: z.string().trim().min(3).max(120).refine((v) => v.split(/\s+/).length >= 2, "nome e sobrenome"),
  email: z.string().trim().toLowerCase().max(160).pipe(z.email()),
  message: z.string().trim().max(600).optional(),
  // Campo-isca invisível: robôs costumam preenchê-lo.
  website: z.string().max(0).optional(),
});
