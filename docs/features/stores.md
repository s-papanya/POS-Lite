# Stores

Add, rename, close, and reopen stores. A header selector switches between one store and **all stores combined**, and the choice is remembered on the device.

## API

| Method | Path | Purpose |
| --- | --- | --- |
| GET, POST · PATCH `/:id` | `/stores` | List (`?includeInactive=true`), create, update (name, note, isActive) |

Writes require an admin (other users get 403).

General API rules (auth, dates, money) are in [../api.md](../api.md).
