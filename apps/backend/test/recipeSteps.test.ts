// Recipe photo, steps (with a photo or short clip and the ingredients they use) and the video: YouTube link or clip.
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { pool } from "../src/configs/db";
import { youtubeId } from "../src/schemas/media.schema";
import { removeUnused } from "../src/services/media.service";
import { createUser, resetDatabase, testPassword } from "./helpers";
import { startApi, type Api } from "./http";

const OWNER_PASSWORD = testPassword();
const MOM_PASSWORD = testPassword();

let api: Api;
let owner: string;
let mom: string;
let flourId: number;
let butterId: number;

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
  flourId = (await api.call("POST", "/ingredients", { name: "แป้ง", unit: "กรัม", packSize: 1000, packPrice: 45 }, owner)).json.ingredient.id;
  butterId = (await api.call("POST", "/ingredients", { name: "เนย", unit: "กรัม", packSize: 227, packPrice: 95 }, owner)).json.ingredient.id;
});

async function upload(kind: "image" | "video", contentType: string) {
  const bytes = Buffer.from(`${kind} bytes ${Math.random()}`);
  const start = await api.call("POST", "/media/uploads", { kind, contentType, size: bytes.length }, owner);
  expect(start.status).toBe(201);
  const put = await api.send("PUT", start.json.upload.url, bytes, { "content-type": contentType, cookie: owner });
  expect(put.status).toBe(204);
  return start.json.media as { id: string; url: string };
}

const base = () => ({
  name: "คุกกี้",
  yieldQty: 20,
  items: [{ ingredientId: flourId, quantity: 400 }, { ingredientId: butterId, quantity: 100 }],
});

describe("recipe steps and video", () => {
  it("saves a photo, ordered steps with a photo or clip and ingredients, and a YouTube video", async () => {
    const photo = await upload("image", "image/webp");
    const stepPhoto = await upload("image", "image/jpeg");
    const stepClip = await upload("video", "video/mp4");
    const res = await api.call("POST", "/recipes", {
      ...base(),
      photoId: photo.id,
      steps: [
        { instruction: "ร่อนแป้ง", mediaId: stepPhoto.id, ingredientIds: [flourId] },
        { instruction: "  ตีเนยกับแป้ง  ", mediaId: stepClip.id, ingredientIds: [butterId, flourId] },
        { instruction: "อบ 170 องศา 12 นาที" },
      ],
      youtubeUrl: "https://youtu.be/dQw4w9WgXcQ?si=abc",
    }, owner);
    expect(res.status).toBe(201);
    expect(res.json.recipe).toMatchObject({
      photo,
      video: { type: "youtube", youtubeId: "dQw4w9WgXcQ" },
      steps: [
        { instruction: "ร่อนแป้ง", media: { ...stepPhoto, kind: "image" }, ingredientIds: [flourId] },
        { instruction: "ตีเนยกับแป้ง", media: { ...stepClip, kind: "video" }, ingredientIds: [flourId, butterId].sort((a, b) => a - b) },
        { instruction: "อบ 170 องศา 12 นาที", media: null, ingredientIds: [] },
      ],
    });

    // Everyone sees it; editing replaces the steps and swaps the link for an uploaded clip.
    const list = await api.call("GET", "/recipes", undefined, mom);
    expect(list.json.recipes[0].steps).toHaveLength(3);
    const clip = await upload("video", "video/mp4");
    const id = res.json.recipe.id;
    const edited = await api.call("PUT", `/recipes/${id}`, { ...base(), steps: [{ instruction: "ผสมทุกอย่าง" }], videoId: clip.id }, owner);
    expect(edited.status).toBe(200);
    expect(edited.json.recipe).toMatchObject({
      photo: null,
      video: { type: "file", id: clip.id, url: `/api/media/files/${clip.id}.mp4` },
      steps: [{ instruction: "ผสมทุกอย่าง", ingredientIds: [] }],
    });
    expect((await pool.query(`SELECT count(*)::int AS n FROM recipe_steps`)).rows[0].n).toBe(1);
    expect((await pool.query(`SELECT count(*)::int AS n FROM recipe_step_ingredients`)).rows[0].n).toBe(0);
    expect((await api.call("PUT", `/recipes/${id}`, base(), mom)).status).toBe(403);
  });

  it("refuses bad links, two videos, wrong file kinds and steps with ingredients not in the recipe", async () => {
    const photo = await upload("image", "image/png");
    const clip = await upload("video", "video/quicktime");
    const post = (extra: object) => api.call("POST", "/recipes", { ...base(), ...extra }, owner);
    expect((await post({ youtubeUrl: "https://vimeo.com/123" })).status).toBe(400);
    expect((await post({ youtubeUrl: "https://youtube.com/watch?v=short" })).status).toBe(400);
    expect((await post({ youtubeUrl: "https://youtu.be/dQw4w9WgXcQ", videoId: clip.id })).status).toBe(400);
    expect((await post({ videoId: photo.id })).status).toBe(400);
    expect((await post({ photoId: clip.id })).status).toBe(400);
    // A step may show a short clip, but not a long one (20 MB at most).
    expect((await post({ name: "คุกกี้คลิป", steps: [{ instruction: "x", mediaId: clip.id }] })).status).toBe(201);
    const long = await api.call("POST", "/media/uploads", { kind: "video", contentType: "video/mp4", size: 20 * 1024 * 1024 + 1 }, owner);
    expect((await post({ steps: [{ instruction: "x", mediaId: long.json.media.id }] })).status).toBe(400);
    expect((await post({ steps: [{ instruction: "x", mediaId: "00000000-0000-4000-8000-000000000000" }] })).status).toBe(400);
    expect((await post({ steps: [{ instruction: "  " }] })).status).toBe(400);
    const other = (await api.call("POST", "/ingredients", { name: "ไข่", unit: "ฟอง", packSize: 30, packPrice: 120 }, owner)).json.ingredient.id;
    expect((await post({ steps: [{ instruction: "ใส่ไข่", ingredientIds: [other] }] })).status).toBe(400);
    expect((await post({ steps: [{ instruction: "x", ingredientIds: [flourId, flourId] }] })).status).toBe(400);
    expect((await post({ videoId: clip.id, youtubeUrl: "" })).status).toBe(201);
  });

  it("keeps recipe and step files while used, and cleans them up after the recipe is deleted", async () => {
    const photo = await upload("image", "image/webp");
    const stepPhoto = await upload("image", "image/webp");
    const stepClip = await upload("video", "video/mp4");
    const clip = await upload("video", "video/mp4");
    const r = await api.call("POST", "/recipes", {
      ...base(), photoId: photo.id, videoId: clip.id, steps: [{ instruction: "อบ", mediaId: stepPhoto.id }, { instruction: "ตัด", mediaId: stepClip.id }],
    }, owner);
    await pool.query(`UPDATE media SET created_at = now() - interval '2 days'`);
    expect(await removeUnused()).toEqual({ removed: 0 });

    await api.call("DELETE", `/recipes/${r.json.recipe.id}`, undefined, owner);
    expect(await removeUnused()).toEqual({ removed: 4 });
    expect((await api.send("GET", clip.url, undefined, { cookie: owner })).status).toBe(404);
  });
});

describe("youtubeId", () => {
  it("reads the id from every common link shape", () => {
    for (const link of [
      "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
      "https://m.youtube.com/watch?v=dQw4w9WgXcQ&t=42s",
      "youtube.com/watch?feature=share&v=dQw4w9WgXcQ",
      "https://youtu.be/dQw4w9WgXcQ",
      "https://www.youtube.com/shorts/dQw4w9WgXcQ",
      "https://www.youtube.com/embed/dQw4w9WgXcQ",
      "https://www.youtube.com/live/dQw4w9WgXcQ?si=x",
      "  https://music.youtube.com/watch?v=dQw4w9WgXcQ ",
    ]) {
      expect(youtubeId(link), link).toBe("dQw4w9WgXcQ");
    }
    for (const link of ["https://youtube.com/", "https://youtube.evil.com/watch?v=dQw4w9WgXcQ", "not a link", "https://youtu.be/abc"]) {
      expect(youtubeId(link), link).toBeNull();
    }
  });
});
