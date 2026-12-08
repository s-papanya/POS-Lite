// Confirms, by LINE, when a store catches up on a sales entry after being reminded, and keeps
// each user's on-time count for the month. See docs/features/line-notifications.md.
import * as recordingScoreRepository from "../repositories/recordingScore.repository";
import * as lineService from "./line.service";
import type { AuthUser } from "./auth.service";

const monthOf = (date: string) => date.slice(0, 7);

/** The current month ("YYYY-MM"), Thailand time, as shown in Settings → ผู้ใช้. */
export const currentMonth = () => monthOf(lineService.thailandClock(new Date()).date);

/**
 * Called after an income entry is saved. If this store/date had an open "forgot to record"
 * reminder, resolves it, gives the actor +1 on-time point for the month, and tells LINE who
 * caught it up. Never throws: the entry is already saved, so a problem here must not fail it.
 */
export async function checkRecorded(storeId: number, storeName: string, date: string, actor: AuthUser): Promise<void> {
  try {
    if (!(await recordingScoreRepository.resolveReminder(storeId, date))) return;
    const count = await recordingScoreRepository.incrementScore(actor.id, monthOf(date));
    await lineService.notifyRecorded({ actor, storeName, date, count });
  } catch (err) {
    console.error("on-time score update failed", err);
  }
}

export const scoresForMonth = recordingScoreRepository.scoresForMonth;
