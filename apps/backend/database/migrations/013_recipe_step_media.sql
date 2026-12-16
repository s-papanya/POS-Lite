-- A step's picture can now be a photo or a short looping clip (at most ~15 s, checked by the app;
-- 20 MB, checked by the API), so its column is renamed from photo_id to media_id.
ALTER TABLE recipe_steps RENAME COLUMN photo_id TO media_id;
ALTER TABLE recipe_steps RENAME CONSTRAINT recipe_steps_photo_id_fkey TO recipe_steps_media_id_fkey;
ALTER INDEX recipe_steps_photo_idx RENAME TO recipe_steps_media_idx;
