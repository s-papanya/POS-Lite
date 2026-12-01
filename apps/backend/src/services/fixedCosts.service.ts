import * as fixedCostsRepository from "../repositories/fixedCosts.repository";
import type { FixedCostBody } from "../schemas/fixedCosts.schema";
import * as categoriesService from "./categories.service";
import * as storesService from "./stores.service";
import { notFound } from "../helpers/httpError";

export const list = (storeId?: number) => fixedCostsRepository.list(storeId);

async function validateRefs(body: FixedCostBody) {
  await storesService.requireExisting(body.storeId);
  await categoriesService.requireExisting(body.categoryId, "expense");
}

export async function requireFixedCost(id: number) {
  const fixedCost = await fixedCostsRepository.findById(id);
  if (!fixedCost) throw notFound("Fixed cost");
  return fixedCost;
}

export async function create(body: FixedCostBody) {
  await validateRefs(body);
  return requireFixedCost(await fixedCostsRepository.create(body));
}

export async function update(id: number, body: FixedCostBody) {
  await validateRefs(body);
  if (!(await fixedCostsRepository.update(id, body))) throw notFound("Fixed cost");
  return requireFixedCost(id);
}

export async function remove(id: number) {
  if (!(await fixedCostsRepository.remove(id))) throw notFound("Fixed cost");
}
