# Recipe costing

Settings → สูตรและต้นทุนขนม (page `/recipes`). Ingredient prices as bought (e.g. 1000 กรัม for 45 baht) and fixed recipes (ingredients per batch, pieces per batch, optional selling price). Shows the planned cost per batch and per piece, cost as % of the selling price, gross profit per piece, and which ingredients make up most of the cost. Changing an ingredient's price recalculates every recipe. Recipes are shared by all stores; everyone can view them, admins edit them. Comparing the recipe with what baking really used is planned next.

## API

| Method | Path | Purpose |
| --- | --- | --- |
| GET, POST · PUT, DELETE `/:id` | `/ingredients` | Ingredient prices (writes **admin**; delete refused while a recipe uses it) |
| GET, POST · PUT, DELETE `/:id` | `/recipes` | Recipes with their ingredient lines (writes **admin**) |

General API rules (auth, dates, money) are in [../api.md](../api.md).
