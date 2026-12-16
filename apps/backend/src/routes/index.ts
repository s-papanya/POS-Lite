import { Router } from "express";
import { requireAuth } from "../middlewares/auth";
import { auditRoutes } from "./audit.routes";
import { authRoutes } from "./auth.routes";
import { breakEvenRoutes } from "./breakEven.routes";
import { categoriesRoutes } from "./categories.routes";
import { fixedCostsRoutes } from "./fixedCosts.routes";
import { quickEntriesRoutes } from "./quickEntries.routes";
import { ingredientsRoutes, recipesRoutes } from "./recipes.routes";
import { lineRoutes, lineWebhookRoutes } from "./line.routes";
import { mediaRoutes } from "./media.routes";
import { reportsRoutes } from "./reports.routes";
import { storesRoutes } from "./stores.routes";
import { storeClosuresRoutes } from "./storeClosures.routes";
import { transactionsRoutes } from "./transactions.routes";
import { usersRoutes } from "./users.routes";

export const apiRoutes = Router();

apiRoutes.get("/health", (_req, res) => {
  res.json({
    status: "ok",
    service: "POS-Lite API",
  });
});

apiRoutes.use("/auth", authRoutes);
apiRoutes.use("/line/webhook", lineWebhookRoutes); // called by LINE, checked by signature

// Everything below requires a logged-in user.
apiRoutes.use(requireAuth);
apiRoutes.use("/stores", storesRoutes);
apiRoutes.use("/store-closures", storeClosuresRoutes);
apiRoutes.use("/categories", categoriesRoutes);
apiRoutes.use("/transactions", transactionsRoutes);
apiRoutes.use("/fixed-costs", fixedCostsRoutes);
apiRoutes.use("/reports", reportsRoutes);
apiRoutes.use("/break-even", breakEvenRoutes);
apiRoutes.use("/ingredients", ingredientsRoutes);
apiRoutes.use("/recipes", recipesRoutes);
apiRoutes.use("/media", mediaRoutes); // uploads are admin only
apiRoutes.use("/quick-entries", quickEntriesRoutes); // approving is admin only
apiRoutes.use("/users", usersRoutes); // admin only
apiRoutes.use("/audit-logs", auditRoutes); // admin only
apiRoutes.use("/line", lineRoutes); // admin only
