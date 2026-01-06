import dotenv from "dotenv";
import express from "express";
import cors from "cors";

import { authRouter } from "./routes/auth.js";
import { systemsRouter } from "./routes/systems.js";
import { menusRouter } from "./routes/menus.js";
import { usersRouter } from "./routes/users.js";

dotenv.config();

const app = express();

app.use(
  cors({
    origin: process.env.CORS_ORIGIN || true,
    credentials: true,
  }),
);
app.use(express.json());

app.use("/api/auth", authRouter);
app.use("/api/systems", systemsRouter);
app.use("/api/menus", menusRouter);
app.use("/api/users", usersRouter);

app.use((err, req, res, next) => {
  // eslint-disable-next-line no-console
  console.error(err);
  const status = err.status || 500;
  const isProd = process.env.NODE_ENV === "production";
  res.status(status).json({
    message: err.expose || !isProd ? err.message : "Internal Server Error",
  });
});

const port = Number(process.env.PORT || 4000);
app.listen(port, () => {
  // eslint-disable-next-line no-console
  console.log(`API listening on http://localhost:${port}`);
});
