-- Recipes with pictures: a photo of the finished product, step-by-step instructions (each with an
-- optional photo or short clip and the ingredients it uses) and one video for the whole recipe, either a
-- YouTube link or an uploaded clip.
ALTER TABLE recipes ADD COLUMN photo_id UUID REFERENCES media(id) ON DELETE SET NULL;
ALTER TABLE recipes ADD COLUMN video_id UUID REFERENCES media(id) ON DELETE SET NULL;
ALTER TABLE recipes ADD COLUMN video_youtube_id TEXT CHECK (video_youtube_id ~ '^[A-Za-z0-9_-]{11}$');
ALTER TABLE recipes ADD CONSTRAINT recipes_one_video CHECK (video_id IS NULL OR video_youtube_id IS NULL);
CREATE INDEX recipes_photo_idx ON recipes (photo_id);
CREATE INDEX recipes_video_idx ON recipes (video_id);

CREATE TABLE recipe_steps (
  id           SERIAL PRIMARY KEY,
  recipe_id    INTEGER NOT NULL REFERENCES recipes(id) ON DELETE CASCADE,
  position     INTEGER NOT NULL,
  instruction  TEXT NOT NULL,
  -- A photo or a short looping clip (at most ~15 s, checked by the app; 20 MB, checked by the API).
  media_id     UUID REFERENCES media(id) ON DELETE SET NULL
);
CREATE INDEX recipe_steps_recipe_idx ON recipe_steps (recipe_id, position);
CREATE INDEX recipe_steps_media_idx ON recipe_steps (media_id);

-- Which of the recipe's ingredients a step uses (shown with the recipe's quantity).
CREATE TABLE recipe_step_ingredients (
  step_id        INTEGER NOT NULL REFERENCES recipe_steps(id) ON DELETE CASCADE,
  ingredient_id  INTEGER NOT NULL REFERENCES ingredients(id),
  PRIMARY KEY (step_id, ingredient_id)
);
CREATE INDEX recipe_step_ingredients_ingredient_idx ON recipe_step_ingredients (ingredient_id);
