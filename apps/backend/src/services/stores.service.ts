import * as storesRepository from "../repositories/stores.repository";
import { notFound } from "../helpers/httpError";

export const list = (includeInactive: boolean) => storesRepository.list(includeInactive);

export const create = (name: string, note: string | null) => storesRepository.create(name, note);

export async function update(id: number, fields: Parameters<typeof storesRepository.update>[1]) {
  const store = await storesRepository.update(id, fields);
  if (!store) throw notFound("Store");
  return store;
}

export async function requireExisting(id: number) {
  const store = await storesRepository.findById(id);
  if (!store) throw notFound("Store");
  return store;
}
