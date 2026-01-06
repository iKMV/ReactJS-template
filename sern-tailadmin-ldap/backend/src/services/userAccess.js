import { getSqlPool, sql } from "../db/mssql.js";

function validateIdentifierPart(part) {
  // allow typical SQL identifiers only
  return /^[A-Za-z_][A-Za-z0-9_]*$/.test(part);
}

function getTableIdentifier() {
  const raw = process.env.USERS_TABLE || "vw_users_access";
  const parts = raw.split(".");
  if (parts.length > 2) {
    throw new Error("USERS_TABLE must be 'table' or 'schema.table'");
  }

  for (const p of parts) {
    if (!validateIdentifierPart(p)) {
      throw new Error("USERS_TABLE contains invalid characters");
    }
  }

  return parts.map((p) => `[${p}]`).join(".");
}

function getColumnIdentifier(envKey, fallback) {
  const col = process.env[envKey] || fallback;
  if (!validateIdentifierPart(col)) {
    throw new Error(`${envKey} contains invalid characters`);
  }
  return `[${col}]`;
}

export async function assertUserAllowed({ username, systemId }) {
  const pool = await getSqlPool();

  const table = getTableIdentifier();
  const usernameCol = getColumnIdentifier("USERS_USERNAME_COLUMN", "username");

  const result = await pool
    .request()
    .input("username", sql.NVarChar, username)
    .query(`SELECT TOP 1 * FROM ${table} WHERE ${usernameCol} = @username`);

  const row = result.recordset?.[0];
  if (!row) {
    return {
      allowed: false,
      reason: "not_found",
      message: "User is not authorized for this application.",
    };
  }

  const systemColName = process.env.USERS_SYSTEM_ID_COLUMN || "system_id";
  if (systemId && Object.prototype.hasOwnProperty.call(row, systemColName)) {
    const rowSystemId = row[systemColName];
    if (rowSystemId != null && String(rowSystemId) !== String(systemId)) {
      return {
        allowed: false,
        reason: "system_mismatch",
        message: "User is not authorized for this system.",
      };
    }
  }

  const activeColName = process.env.USERS_ACTIVE_COLUMN || "is_active";
  const inactiveValue = process.env.USERS_INACTIVE_VALUE ?? "1";
  if (Object.prototype.hasOwnProperty.call(row, activeColName)) {
    const activeValue = row[activeColName];
    if (String(activeValue) === String(inactiveValue)) {
      return {
        allowed: false,
        reason: "inactive",
        message: "Your account is inactive. Please contact the administrator.",
      };
    }
  }

  return {
    allowed: true,
    userRow: row,
  };
}
