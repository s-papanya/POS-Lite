# API

All endpoints are under `/api`. Everything except `/health` and `/auth/login` requires the session cookie.

Each feature lists its own endpoints in [features/](features/). Rules that apply everywhere:

- Write operations on stores, categories, and fixed costs, and every `/users` endpoint, require an admin (other users get 403).
- Omitting `storeId` combines all stores.
- Dates use `YYYY-MM-DD`. A date range may cover at most 400 days.
- Money is sent as decimal strings (e.g. `"1234.50"`).
