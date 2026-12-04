import { Router } from "express";
import * as storeClosuresController from "../controllers/storeClosures.controller";

// Anyone logged in: the person at the store ticks "ปิดร้านวันนี้"; every change is in the activity log.
export const storeClosuresRoutes = Router();

storeClosuresRoutes.get("/", storeClosuresController.list);
storeClosuresRoutes.post("/", storeClosuresController.create);
storeClosuresRoutes.delete("/:id", storeClosuresController.remove);
