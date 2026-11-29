import * as categoriesRepository from "../repositories/categories.repository";
import type { Kind } from "../repositories/categories.repository";
import { HttpError, notFound } from "../helpers/httpError";

export const list = (includeInactive: boolean) => categoriesRepository.list(includeInactive);

export const create = (name: string, kind: Kind) => categoriesRepository.create(name, kind);

export async function update(id: number, fields: { name?: string; isActive?: boolean }) {
  const category = await categoriesRepository.update(id, fields);
  if (!category) throw notFound("Category");
  return category;
}

/** Loads a category and optionally checks it is of the expected kind. */
export async function requireExisting(id: number, expectedKind?: Kind) {
  const category = await categoriesRepository.findById(id);
  if (!category) throw notFound("Category");
  if (expectedKind && category.kind !== expectedKind) {
    throw new HttpError(400, `Category must be of kind "${expectedKind}"`);
  }
  return category;
}
