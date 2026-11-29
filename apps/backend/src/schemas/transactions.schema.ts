import { z } from "zod";
import { isoDate, money, optionalText } from "./common.schema";

// The kind (income/expense) is taken from the category, so clients only send categoryId.
export const transactionBody = z.object({
  storeId: z.number().int().positive(),
  date: isoDate,
  categoryId: z.number().int().positive(),
  amount: money,
  note: optionalText,
});

export type TransactionBody = z.infer<typeof transactionBody>;
