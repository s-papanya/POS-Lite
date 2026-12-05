// Uploads (local folder mode), ingredient photos, brand and shop, and the clean-up of unused files.
import { existsSync } from "node:fs";
import path from "node:path";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { pool } from "../src/configs/db";
import { removeUnused } from "../src/services/media.service";
import { createUser, resetDatabase, testPassword } from "./helpers";
import { startApi, type Api } from "./http";

const OWNER_PASSWORD = testPassword();
const MOM_PASSWORD = testPassword();
const PNG = Buffer.from("89504e470d0a1a0a0000000d49484452", "hex"); // any bytes do; the type is checked, not decoded

let api: Api;
let owner: string;
let mom: string;

beforeAll(async () => {
  api = await startApi();
});

afterAll(async () => {
  await api.close();
  await pool.end();
});

beforeEach(async () => {
  await resetDatabase();
  await createUser("owner", OWNER_PASSWORD, "admin");
  await createUser("mom", MOM_PASSWORD, "member");
  owner = await api.login("owner", OWNER_PASSWORD);
  mom = await api.login("mom", MOM_PASSWORD);
});

/** Asks for an upload and sends the bytes like the browser does. */
async function upload(cookie: string, bytes = PNG, contentType = "image/png") {
  const start = await api.call("POST", "/media/uploads", { kind: "image", contentType, size: bytes.length }, cookie);
  expect(start.status).toBe(201);
  expect(start.json.upload).toMatchObject({ method: "PUT", url: `/api/media/local/${start.json.media.id}` });
  const put = await api.send("PUT", start.json.upload.url, bytes, { "content-type": contentType, cookie });
  expect(put.status).toBe(204);
  return start.json.media as { id: string; url: string };
}

const flour = { name: "แป้งเค้ก", unit: "กรัม", packSize: "1000", packPrice: "45" };

describe("media", () => {
  it("uploads a photo, serves it, and shows it with the ingredient's brand and shop", async () => {
    const photo = await upload(owner);
    expect(photo.url).toBe(`/api/media/files/${photo.id}.png`);

    const file = await api.send("GET", photo.url, undefined, { cookie: mom });
    expect(file.status).toBe(200);
    expect(file.headers.get("content-type")).toBe("image/png");
    expect(Buffer.from(await file.bytes())).toEqual(PNG);

    const created = await api.call("POST", "/ingredients", { ...flour, brand: "บัวแดง", shop: "แม็คโคร", photoId: photo.id }, owner);
    expect(created.status).toBe(201);
    expect(created.json.ingredient).toMatchObject({ brand: "บัวแดง", shop: "แม็คโคร", photo });

    const list = await api.call("GET", "/ingredients", undefined, mom);
    expect(list.json.ingredients[0]).toMatchObject({ photo, brand: "บัวแดง", shop: "แม็คโคร" });

    // Blank brand and shop are stored as nothing; the photo can be removed.
    const cleared = await api.call("PUT", `/ingredients/${created.json.ingredient.id}`, { ...flour, brand: " ", photoId: null }, owner);
    expect(cleared.json.ingredient).toMatchObject({ brand: null, shop: null, photo: null });
  });

  it("refuses wrong types, sizes, members, unknown photos and bytes that do not match", async () => {
    const bad = (body: object) => api.call("POST", "/media/uploads", body, owner);
    expect((await bad({ kind: "image", contentType: "image/gif", size: 10 })).status).toBe(400);
    expect((await bad({ kind: "image", contentType: "video/mp4", size: 10 })).status).toBe(400);
    expect((await bad({ kind: "image", contentType: "image/png", size: 6 * 1024 * 1024 })).status).toBe(400);
    expect((await bad({ kind: "video", contentType: "video/mp4", size: 99 * 1024 * 1024 })).status).toBe(201);
    expect((await api.call("POST", "/media/uploads", { kind: "image", contentType: "image/png", size: 10 }, mom)).status).toBe(403);

    const start = await bad({ kind: "image", contentType: "image/png", size: PNG.length });
    const wrongSize = await api.send("PUT", start.json.upload.url, Buffer.from("short"), { "content-type": "image/png", cookie: owner });
    expect(wrongSize.status).toBe(400);
    const wrongType = await api.send("PUT", start.json.upload.url, PNG, { "content-type": "image/jpeg", cookie: owner });
    expect(wrongType.status).toBe(400);

    const unknown = await api.call("POST", "/ingredients", { ...flour, photoId: crypto.randomUUID() }, owner);
    expect(unknown.status).toBe(400);
    const notUuid = await api.call("POST", "/ingredients", { ...flour, photoId: "../../etc/passwd" }, owner);
    expect(notUuid.status).toBe(400);
    expect((await api.send("GET", "/api/media/files/..%2F..%2Fetc%2Fpasswd", undefined, { cookie: owner })).status).toBe(400);
    expect((await api.send("GET", `/api/media/files/${crypto.randomUUID()}.png`, undefined, { cookie: owner })).status).toBe(404);
    expect((await api.send("GET", `/api/media/files/${crypto.randomUUID()}.png`, undefined, {})).status).toBe(401);
  });

  it("deletes files nothing uses a day after upload, and keeps photos in use", async () => {
    const used = await upload(owner);
    const replaced = await upload(owner);
    const abandoned = await upload(owner);
    const fresh = await upload(owner);
    const i = await api.call("POST", "/ingredients", { ...flour, photoId: replaced.id }, owner);
    await api.call("PUT", `/ingredients/${i.json.ingredient.id}`, { ...flour, photoId: used.id }, owner);
    await pool.query(`UPDATE media SET created_at = now() - interval '25 hours' WHERE id <> $1`, [fresh.id]);

    expect(await removeUnused()).toEqual({ removed: 2 });
    const { rows } = await pool.query<{ id: string }>(`SELECT id FROM media ORDER BY created_at`);
    expect(rows.map((r) => r.id).sort()).toEqual([used.id, fresh.id].sort());
    const fileOf = (m: { id: string }) => path.join(process.env.MEDIA_DIR!, `${m.id}.png`);
    expect(existsSync(fileOf(used))).toBe(true);
    expect(existsSync(fileOf(replaced))).toBe(false);
    expect(existsSync(fileOf(abandoned))).toBe(false);

    // Deleting the ingredient frees its photo for the next clean-up.
    await api.call("DELETE", `/ingredients/${i.json.ingredient.id}`, undefined, owner);
    expect(await removeUnused()).toEqual({ removed: 1 });
    expect(existsSync(fileOf(used))).toBe(false);
  });
});
