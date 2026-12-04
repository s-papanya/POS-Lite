import * as storeClosuresRepository from "../repositories/storeClosures.repository";
import type { StoreClosure } from "../repositories/storeClosures.repository";
import type { StoreClosureBody } from "../schemas/storeClosures.schema";
import * as storesService from "./stores.service";
import * as auditService from "./audit.service";
import type { AuthUser } from "./auth.service";
import { notFound } from "../helpers/httpError";

export const list = (filter: { from: string; to: string; storeId?: number }) => storeClosuresRepository.list(filter);

const describe = (c: StoreClosure) =>
  `ร้าน "${c.storeName}" ปิด ${c.startDate === c.endDate ? c.startDate : `${c.startDate} ถึง ${c.endDate}`}${c.note ? ` (${c.note})` : ""}`;

const snapshot = ({ createdAt, createdByName, ...rest }: StoreClosure) => rest;

/** Anyone logged in may close a store for a day (the person at the store knows); it is logged. */
export async function create(body: StoreClosureBody, actor: AuthUser): Promise<StoreClosure[]> {
  const storeIds = [...new Set(body.storeIds)];
  for (const id of storeIds) await storesService.requireExisting(id);
  const created: StoreClosure[] = [];
  for (const storeId of storeIds) {
    const id = await storeClosuresRepository.create({ ...body, storeId }, actor.id);
    const closure = (await storeClosuresRepository.findById(id))!;
    await auditService.record(actor, {
      action: "create",
      entity: "store",
      entityId: storeId,
      storeId,
      summary: describe(closure),
      after: snapshot(closure),
    });
    created.push(closure);
  }
  return created;
}

export async function remove(id: number, actor: AuthUser) {
  const before = await storeClosuresRepository.findById(id);
  if (!before || !(await storeClosuresRepository.remove(id))) throw notFound("Closure");
  await auditService.record(actor, {
    action: "delete",
    entity: "store",
    entityId: before.storeId,
    storeId: before.storeId,
    summary: describe(before),
    before: snapshot(before),
  });
}

/** Ids of stores closed on `date` by a closure (the weekly schedule is checked separately). */
export const closedOn = (date: string) => storeClosuresRepository.closedOn(date);
