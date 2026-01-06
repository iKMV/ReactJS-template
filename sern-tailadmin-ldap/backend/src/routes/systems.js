import { Router } from "express";
import { requireAuth } from "../middleware/requireAuth.js";
import { getSqlPool, sql } from "../db/mssql.js";

export const systemsRouter = Router();

systemsRouter.get("/", requireAuth, async (req, res, next) => {
  try {
    const pool = await getSqlPool();

    const result = await pool
      .request()
      .query("SELECT * FROM tbl_system_info ORDER BY id");

    res.json({ systems: result.recordset || [] });
  } catch (e) {
    return next(e);
  }
});

// Public endpoint to fetch a system's name by id (no token required)
// Usage: GET /api/systems/name?id=1 -> { id: 1, name: "..." }
systemsRouter.get("/name", async (req, res, next) => {
  try {
    const id = Number(req.query.id || 1);
    const pool = await getSqlPool();

    const result = await pool
      .request()
      .input("id", sql.Int, id)
      .query(
        "SELECT TOP 1 id, name, title FROM tbl_system_info WHERE id = @id",
      );

    let row = result.recordset?.[0] || null;
    // Fallback: if requested id not found, return the first available system
    if (!row) {
      const fb = await pool
        .request()
        .query("SELECT TOP 1 id, name, title FROM tbl_system_info ORDER BY id");
      row = fb.recordset?.[0] || null;
    }

    const name = (row?.title ?? row?.name ?? "");
    res.json({ id: row?.id ?? id, name });
  } catch (e) {
    return next(e);
  }
});

