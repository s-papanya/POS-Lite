import * as categoriesRepository from "../repositories/categories.repository";
import type { Kind } from "../repositories/categories.repository";
import { HttpError, notFound } from "../helpers/httpError";

export const list = (includeInactive: boolean) => categoriesRepository.list(includeInactive);

export async function create(input: { name: string; kind?: Kind; parentId?: number | null }) {
  if (input.parentId) {
    const parent = await requireExisting(input.parentId);
    if (parent.parentId !== null) {
      throw new HttpError(400, "Subcategories cannot have their own subcategories");
    }
    return categoriesRepository.create(input.name, parent.kind, parent.id);
  }
  if (!input.kind) throw new HttpError(400, "kind is required");
  return categoriesRepository.create(input.name, input.kind, null);
}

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
