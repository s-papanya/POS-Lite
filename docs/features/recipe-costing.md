# Recipe costing

Settings → สูตรและต้นทุนขนม (page `/recipes`). Ingredient prices as bought (e.g. 1000 กรัม for 45 baht) and fixed recipes (ingredients per batch, pieces per batch, optional selling price). Shows the planned cost per batch and per piece, cost as % of the selling price, gross profit per piece, and which ingredients make up most of the cost. Changing an ingredient's price recalculates every recipe. Recipes are shared by all stores; everyone can view them, admins edit them. Comparing the recipe with what baking really used is planned next.

## Recipe photo, steps and video

A recipe can have a photo of the finished cake, ordered steps and one video, so new staff can see how it is
made. Each step (up to 30) has its text, a photo **or** a short clip, and the ingredients it uses; an open
recipe card shows them as `วิธีทำ` with the amount of each ingredient (`แป้ง 400 กรัม`). Removing an
ingredient from the recipe also removes it from the steps.

Step clips are short animations: at most 15 seconds (checked in the browser before upload) and 20 MB
(checked by the API), played muted and looping like a GIF. In the card a clip plays when tapped and pauses
on the next tap (and when scrolled away). `▶ เริ่มทำตามสูตร` (or tapping a step's number) opens a full-screen
view with one step at a time: the clip plays by itself, the text and ingredients are below, and
`← ก่อนหน้า` / `ถัดไป →`, a swipe or the arrow keys change step. The screen is kept on while it is open
(where the browser supports it).

The recipe can also have one longer video for the whole recipe, which is either a YouTube link (`youtu.be/…`, `watch?v=…`,
`/shorts/…`, `/embed/…`, `/live/…`; played from `youtube-nocookie.com`) or a clip uploaded from the phone
(MP4 or MOV up to 100 MB, about 1–2 minutes; shows upload progress). iPhone clips in HEVC may not play on
other phones: the form suggests Settings → Camera → Formats → Most Compatible. Save is disabled while a file
is still uploading.

## How far one pack goes

An open recipe card shows, under each ingredient, how many pieces one pack of it is enough for
(`1 แพ็ก (227 กรัม) พอทำ ~45 ชิ้น`), and a summary: buying one pack of everything makes about N pieces, and
which ingredient runs out first. Pieces are rounded down and assume the recipe scales evenly.

## Photos, brand and shop

Each ingredient can have a photo of the exact product to buy, its brand and the shop it comes from, so the
person shopping buys the right thing. The photo is taken or picked on the phone in the ingredient form; the
app shrinks it (WebP, at most 1600 px, usually 100–400 KB) and uploads it right away. See
[Uploaded files](#uploaded-files) for where files live.

## Shopping list (ต้องซื้อ)

Tab `ต้องซื้อ`: choose how many batches of each recipe to make. The list adds up what the batches use, rounds
each ingredient up to whole packs (`ซื้อ 2 × 1,000 กรัม`, `ใช้ 1,200 กรัม`), prices them at the recorded pack
price and groups them by shop (ingredients without a shop last), with the photo and brand. Items can be ticked
off while shopping. Each line shows what is left after the planned batches (`ใช้ 1,200 กรัม · เหลือ 800 กรัม`),
and a box at the top says how many pieces the bought packs are really enough for (`คุกกี้ 90 ชิ้น (ตั้งใจทำ 60)`)
and which ingredient runs out first; with several recipes, all are scaled by the same factor. The plan and the ticks are kept on that phone only (browser storage) until `เริ่มรายการใหม่`.
It does not yet subtract what the store already has in stock.

## Uploaded files

- **AWS:** a private S3 bucket `pos-lite-web-media-…` (`infra/terraform/media.tf`) served by CloudFront at
  `/media/<id>.<ext>`. The browser uploads straight to S3 with a presigned POST from the API that fixes the
  file's name, type and exact size, so files never pass through Lambda. Deleted files stay recoverable as old
  versions for 30 days.
- **DEV / single server** (no `MEDIA_BUCKET`): files go to `MEDIA_DIR` (default `uploads/` in the backend's
  working directory) and are served by the API at `/api/media/files/<id>.<ext>` to logged-in users.
- File names are random UUIDs. On AWS anyone who has a file's link can open it without logging in; the names
  cannot be guessed or listed.
- A file nothing refers to (an upload that was never saved, a replaced photo, the photo of a deleted
  ingredient or recipe, a removed step photo or clip, a replaced video) is deleted by the hourly scheduled task a day after it was uploaded.
- Not in the weekly database backup: the database only stores each file's name.

## API

| Method | Path | Purpose |
| --- | --- | --- |
| GET, POST · PUT, DELETE `/:id` | `/ingredients` | Ingredient prices, `brand`, `shop`, `photoId` (writes **admin**; delete refused while a recipe uses it) |
| POST | `/media/uploads` | **Admin.** `{kind: image\|video, contentType, size}` → `{media: {id, url}, upload}`: where to send the bytes (S3 presigned POST, or `PUT /media/local/:id` without a bucket). Images: JPEG, PNG, WebP up to 5 MB; videos: MP4, MOV up to 100 MB |
| GET, PUT | `/media/files/:key` · `/media/local/:id` | Only without a bucket: serve a file / receive an upload's bytes (admin) |
| GET, POST · PUT, DELETE `/:id` | `/recipes` | Recipes with their ingredient lines, `photoId`, `steps: [{instruction, mediaId, ingredientIds}]` (`mediaId`: a photo or a video of at most 20 MB) (ingredients must be in the recipe), and either `youtubeUrl` or `videoId` (an uploaded video). Reads return `photo`, `steps[].media: {kind: 'image' \| 'video', id, url}`, `video: {type: 'youtube', youtubeId} \| {type: 'file', id, url} \| null` (writes **admin**) |

General API rules (auth, dates, money) are in [../api.md](../api.md).
