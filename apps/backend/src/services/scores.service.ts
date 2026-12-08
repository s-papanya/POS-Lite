// Points for catching up after the LINE "forgot to record" reminder. See docs/features/line-notifications.md.
import * as scoresRepository from "../repositories/scores.repository";
import type { Transaction } from "../repositories/transactions.repository";
import * as lineService from "./line.service";
import type { AuthUser } from "./auth.service";

/** This month ("YYYY-MM") in Thailand. Points count in the month they are earned. */
export const currentMonth = () => lineService.thailandClock(new Date()).date.slice(0, 7);

/**
 * Call after an entry is saved. When it is sales for a store and day the reminder went out for,
 * and nobody has caught that day up yet, `actor` gets +1 point and LINE is told. Never throws:
 * the entry is already saved.
 */
export async function onEntrySaved(t: Transaction, actor: AuthUser): Promise<void> {
  if (t.kind !== "income") return;
  try {
    if (!(await scoresRepository.resolveReminder(t.storeId, t.date, actor.id))) return;
    const points = await scoresRepository.addPoint(actor.id, currentMonth());
    await lineService.notifyCaughtUp({ actor, storeName: t.storeName, date: t.date, points });
  } catch (err) {
    console.error("Reminder score failed", err);
  }
}

export const pointsForMonth = scoresRepository.pointsForMonth;
