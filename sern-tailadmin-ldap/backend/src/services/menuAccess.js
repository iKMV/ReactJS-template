import { getSqlPool, sql } from "../db/mssql.js";

function validateIdentifierPart(part) {
  return /^[A-Za-z_][A-Za-z0-9_]*$/.test(part);
}

function getTableIdentifier() {
  const raw = process.env.MENUS_VIEW || "vw_system_module_access";
  const parts = raw.split(".");
  if (parts.length > 2) {
    throw new Error("MENUS_VIEW must be 'view' or 'schema.view'");
  }

  for (const p of parts) {
    if (!validateIdentifierPart(p)) {
      throw new Error("MENUS_VIEW contains invalid characters");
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

export async function getUserMenus({ userLevel }) {
  const pool = await getSqlPool();
  const view = getTableIdentifier();
  
  // This should be 'user_level' as per your vw_system_module_access
  const identityCol = getColumnIdentifier("MENUS_IDENTITY_COLUMN", "user_level");
  
  // Remove the enabled/disabled filter since your data uses 0 for enabled
  const deletedColRaw = process.env.MENUS_DELETED_COLUMN || "is_deleted";
  const deletedValueRaw = process.env.MENUS_DELETED_VALUE ?? "0";
  const hasDeletedCol = validateIdentifierPart(deletedColRaw);
  const deletedCol = hasDeletedCol ? `[${deletedColRaw}]` : null;
  // Debug log the query parameters
  console.log('Querying menus with params:', {
    view,
    identityCol,
    userLevel,
    deletedCol,
    deletedValue: deletedValueRaw
  });
  const request = pool.request().input("userLevel", sql.Int, userLevel);
  const whereParts = [`${identityCol} = @userLevel`];
  
  // Only filter out deleted items
  if (deletedCol) {
    request.input("deleted_value", sql.NVarChar, String(deletedValueRaw));
    whereParts.push(`${deletedCol} = @deleted_value`);
  }
  const query = `
    SELECT 
      id, menu_id, menu_name, icon, routes
    FROM ${view} 
    WHERE ${whereParts.join(" AND ")}
    ORDER BY menu_id
  `;
  console.log('Executing query:', query);
  try {
    const result = await request.query(query);
    console.log('Query result:', {
      recordCount: result.recordset?.length || 0,
      firstFewRecords: result.recordset?.slice(0, 3) || []
    });
    return result.recordset || [];
  } catch (error) {
    console.error('Database query error:', error);
    throw error;
  }
}
