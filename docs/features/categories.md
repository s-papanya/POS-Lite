# Categories and subcategories

Default income and expense categories, which can be extended or hidden, plus one level of subcategories (e.g. วัตถุดิบ › หมู, ผัก). An entry may use a main category or one of its subcategories. Reports show each main category with a breakdown by subcategory.

## API

| Method | Path | Purpose |
| --- | --- | --- |
| GET, POST · PATCH `/:id` | `/categories` | List, create, update (name, isActive) |

Writes require an admin (other users get 403). Categories accept `parentId` to create a subcategory.

General API rules (auth, dates, money) are in [../api.md](../api.md).
