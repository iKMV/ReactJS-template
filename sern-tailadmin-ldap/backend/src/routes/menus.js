import { Router } from "express";
import { requireAuth } from "../middleware/requireAuth.js";
import { getMenus } from "../controllers/MenuController.js";

export const menusRouter = Router();

menusRouter.get("/", requireAuth, getMenus);
