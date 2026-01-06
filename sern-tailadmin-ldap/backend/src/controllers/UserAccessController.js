import { z } from "zod";
import sql from "mssql";
import { query } from "../utils/db.js";
import ldap from "ldapjs";

const adUsersCache = {
  fetchedAt: 0,
  data: [],
};

const AD_USERS_CACHE_TTL_MS = 5 * 60 * 1000;

function getBoolEnv(name, fallback) {
  const raw = process.env[name];
  if (raw == null || raw === "") return fallback;
  return String(raw).toLowerCase() !== "false";
}

function normalizeArray(value) {
  if (!value) return [];
  return Array.isArray(value) ? value : [value];
}

function parseCnFromDn(dn) {
  if (!dn || typeof dn !== "string") return null;
  const match = dn.match(/CN=([^,]+)/i);
  return match ? match[1] : null;
}

function ldapSearch(client, base, options) {
  return new Promise((resolve, reject) => {
    const entries = [];
    client.search(base, options, (err, res) => {
      if (err) return reject(err);
      res.on("searchEntry", (entry) => {
        const obj = entry?.object || entry?.pojo;
        if (obj && typeof obj === "object") entries.push(obj);
      });
      res.on("error", (e) => reject(e));
      res.on("end", () => resolve(entries));
    });
  });
}

function getGroupMemberDns(groupEntry) {
  if (!groupEntry || typeof groupEntry !== "object") return [];

  const keys = Object.keys(groupEntry);
  const memberKeys = keys.filter((k) => k.toLowerCase() === "member" || k.toLowerCase().startsWith("member;range="));

  const all = [];
  for (const k of memberKeys) {
    all.push(...normalizeArray(groupEntry[k]));
  }
  // Also read from ldapjs attributes array shape
  const attrs = Array.isArray(groupEntry.attributes) ? groupEntry.attributes : [];
  for (const attr of attrs) {
    const t = String(attr?.type || "").toLowerCase();
    if (t === "member" || t.startsWith("member;range=")) {
      const vals = normalizeArray(attr?.vals || attr?.values || attr?.value);
      for (const v of vals) if (v) all.push(v);
    }
  }
  return all.filter(Boolean);
}

function getAttrValues(entry, name) {
  if (!entry || typeof entry !== "object") return [];
  // try direct property (case-insensitive)
  const directKey = Object.keys(entry).find((k) => k.toLowerCase() === String(name).toLowerCase());
  if (directKey) {
    const v = entry[directKey];
    return normalizeArray(v);
  }
  // try attributes array
  const attrs = Array.isArray(entry.attributes) ? entry.attributes : [];
  const attr = attrs.find((a) => String(a?.type || "").toLowerCase() === String(name).toLowerCase());
  if (attr) return normalizeArray(attr?.vals || attr?.values || attr?.value);
  return [];
}

function getAttrFirst(entry, name) {
  const vals = getAttrValues(entry, name);
  return vals.length ? String(vals[0]) : undefined;
}

function validateIdentifierPart(part) {
  return /^[A-Za-z_][A-Za-z0-9_]*$/.test(part);
}

function getTableIdentifier(raw) {
  const parts = String(raw || "").split(".");
  if (parts.length > 2) {
    throw new Error("USERS_CREATE_TABLE must be 'table' or 'schema.table'");
  }
  for (const p of parts) {
    if (!validateIdentifierPart(p)) {
      throw new Error("USERS_CREATE_TABLE contains invalid characters");
    }
  }
  return parts.map((p) => `[${p}]`).join(".");
}

function getColumnIdentifier(raw, fallback) {
  const col = raw || fallback;
  if (!validateIdentifierPart(col)) {
    throw new Error("Column contains invalid characters");
  }
  return `[${col}]`;
}

// CREATE USER SCHEMA
const createUserSchema = z.object({
  full_name: z.string().min(1),
  user_name: z.string().min(1),
  email_address: z.string().email(),
  viber_number: z.string().optional().nullable(),
  user_level_id: z.coerce.number().int().optional().nullable(),
  prefix: z.string().trim().min(1).optional().default("MR"),
});


// UPDATE USER SCHEMA
const updateUserSchema = z.object({
  email_address: z.string().email(),
  viber_number: z.string().optional().nullable(),
  user_level_id: z.coerce.number().int().optional().nullable(),
  prefix: z.string().trim().min(1).optional().default("MR"),
});

  // GET USER LEVELS
export const getUserLevels = async (req, res) => {
  try {
    const rawTable = process.env.USER_LEVELS_TABLE || "tbl_user_level";
    const table = getTableIdentifier(rawTable);

    const idCol = getColumnIdentifier(process.env.USER_LEVELS_ID_COLUMN, "user_level_id");
    const nameCol = getColumnIdentifier(process.env.USER_LEVELS_NAME_COLUMN, "user_level_name");

    const sqlText = `SELECT ${idCol} AS id, ${nameCol} AS name FROM ${table} ORDER BY ${nameCol} ASC`;
    const rows = await query(sqlText);

    return res.json({
      success: true,
      data: rows,
    });
  } catch (error) {
    console.error("Error fetching user levels:", error);
    return res.status(400).json({
      success: false,
      error: "Failed to fetch roles",
      details: error?.errors || error?.message,
    });
  }
};

export const getAdUsers = async (req, res) => {
  try {
    const now = Date.now();
    if (
      now - adUsersCache.fetchedAt < AD_USERS_CACHE_TTL_MS &&
      Array.isArray(adUsersCache.data) &&
      adUsersCache.data.length > 0
    ) {
      return res.json({ success: true, data: adUsersCache.data });
    }

    const url = process.env.LDAP_URL;
    const baseDn = process.env.LDAP_BASE_DN;
    const domain = process.env.LDAP_DOMAIN;
    const bindDnRaw = process.env.LDAP_BIND_DN;
    const bindPassword = process.env.LDAP_BIND_PASSWORD;

    if (!url || !baseDn || !domain) {
      return res.status(501).json({
        success: false,
        error: "Failed to fetch AD users",
        details: "LDAP is not configured (LDAP_URL, LDAP_BASE_DN, LDAP_DOMAIN)",
      });
    }

    if (!bindDnRaw || !bindPassword) {
      return res.status(501).json({
        success: false,
        error: "Failed to fetch AD users",
        details: "LDAP service bind is not configured (LDAP_BIND_DN, LDAP_BIND_PASSWORD)",
      });
    }

    const bindDnRawStr = String(bindDnRaw).trim();
    const bindDn = bindDnRawStr.includes("=") || bindDnRawStr.includes("@")
      ? bindDnRawStr
      : `${bindDnRawStr}@${domain}`;

    const client = ldap.createClient({
      url,
      reconnect: true,
      timeout: 15000,
      connectTimeout: 15000,
      tlsOptions: {
        rejectUnauthorized: getBoolEnv("LDAP_TLS_REJECT_UNAUTHORIZED", true),
      },
    });

    try {
      await new Promise((resolve, reject) => {
        client.bind(bindDn, bindPassword, (err) => {
          if (err) return reject(err);
          resolve();
        });
      });

      const exceptions = new Set(
        [
          "Users",
          "Administrators",
          "Certificate Service DCOM Access",
          "Denied RODC Password Replication Group",
          "Domain Admins",
          "Enterprise Admins",
          "Group Policy Creator Owners",
          "Guests",
          "IIS_IUSRS",
          "Inactive",
          "Pre-Windows 2000 Compatible Access",
          "Schema Admins",
          "Cert Publishers",
          "Windows Authorization Access Group",
          "Print Operators",
          "backup operators",
          "replicator",
          "remote desktop users",
          "network configuration operators",
          "performance monitor users",
          "performance log users",
          "distributed com users",
          "gryptographic operators",
          "event log readers",
          "domain computers",
          "domain controllers",
          "domain users",
          "domain guests",
          "RAS and ias servers",
          "server operators",
          "cryptographic operators",
          "account operators",
          "incoming forest trust builders",
          "terminal server license servers",
          "allowed rodc password replication group",
          "read-only domain controllers",
          "enterprise read-only domain controllers",
          "dnsadmins",
          "dnsupdateproxy",
          "server operators",
        ].map((s) => String(s).toLowerCase()),
      );


      const byUsername = new Map();

      // 1) Prefer direct user search: person user accounts, non-computers, not disabled
      const userFilter = "(&" +
        "(objectCategory=person)" +
        "(objectClass=user)" +
        "(!(objectClass=computer))" +
        "(!(userAccountControl:1.2.840.113556.1.4.803:=2))" + // not disabled
        "(sAMAccountName=*)" +
      ")";
      const usersBase = process.env.LDAP_USERS_BASE_DN || baseDn;
      const users = await ldapSearch(client, usersBase, {
        filter: userFilter,
        scope: "sub",
        attributes: ["sAMAccountName", "displayName", "cn"],
        paged: { pageSize: 500 },
      }).catch(() => []);

      console.log("[AD] Direct user search base:", usersBase, "count:", users?.length || 0);

      for (const u of users) {
        const usernameRaw = getAttrFirst(u, "sAMAccountName");
        const username = usernameRaw ? String(usernameRaw).toLowerCase() : null;
        if (!username) continue;
        const cn = getAttrFirst(u, "displayName") || getAttrFirst(u, "cn") || username;
        const text = String(cn).trim().toUpperCase();
        byUsername.set(username, { id: username, text });
      }

      // 2) If nothing returned, fallback to expanding groups (slower)
      if (byUsername.size === 0) {
        const groupsBase = process.env.LDAP_GROUPS_BASE_DN || baseDn;
        const groups = await ldapSearch(client, groupsBase, {
          filter: "(objectCategory=group)",
          scope: "sub",
          attributes: ["cn", "member"],
          paged: { pageSize: 500 },
        }).catch(() => []);

        console.log("[AD] Group search base:", groupsBase, "groups:", groups?.length || 0);

        for (const g of groups) {
          const groupName = String(g?.cn || "").trim();
          if (!groupName) continue;
          if (exceptions.has(groupName.toLowerCase())) continue;

          const members = getGroupMemberDns(g);
          for (const memberDn of members) {
            if (!memberDn) continue;

            const userEntries = await ldapSearch(client, String(memberDn), {
              scope: "base",
              attributes: ["sAMAccountName", "displayName", "cn"],
            }).catch(() => []);

            const u = userEntries[0];
            const usernameRaw = getAttrFirst(u, "sAMAccountName");
            const username = usernameRaw ? String(usernameRaw).toLowerCase() : null;
            if (!username) continue;

            const cn = getAttrFirst(u, "displayName") || getAttrFirst(u, "cn") || parseCnFromDn(String(memberDn)) || username;
            const text = String(cn).trim().toUpperCase();
            byUsername.set(username, { id: username, text });
          }
        }
      }

      const data = Array.from(byUsername.values()).sort((a, b) => a.text.localeCompare(b.text));
      if (data.length > 0) {
        adUsersCache.fetchedAt = Date.now();
        adUsersCache.data = data;
      }

      return res.json({ success: true, data });
    } finally {
      client.unbind();
    }
  } catch (error) {
    console.error("Error fetching AD users:", error);
    return res.status(400).json({
      success: false,
      error: "Failed to fetch AD users",
      details: error?.message,
    });
  }
};

//CREATE
export const createUser = async (req, res) => {
  try {
    const body = createUserSchema.parse(req.body);

    const createdByRaw = req.user?.user_id ?? req.user?.sub;
    const createdBy = createdByRaw == null ? null : Number(createdByRaw);
    if (!Number.isFinite(createdBy)) {
      return res.status(400).json({
        success: false,
        error: 'Failed to create user',
        details: 'Invalid user_id in token for created_by',
      });
    }

    const rawCreateTable = process.env.USERS_CREATE_TABLE;
    if (!rawCreateTable || /\bvw_/i.test(rawCreateTable) || /vw_users_access/i.test(rawCreateTable)) {
      return res.status(501).json({
        success: false,
        message:
          "User creation is not configured. Set USERS_CREATE_TABLE to a real table name (not a view like 'vw_users_access').",
      });
    }

    const table = getTableIdentifier(rawCreateTable);

    const usernameCol = getColumnIdentifier(process.env.USERS_USERNAME_COLUMN, "user_name");
    const fullNameCol = getColumnIdentifier(process.env.USERS_FULL_NAME_COLUMN, "full_name");
    const emailCol = getColumnIdentifier(
      process.env.USERS_CREATE_EMAIL_COLUMN || process.env.USERS_EMAIL_COLUMN,
      "email_address",
    );
    const viberCol = getColumnIdentifier(process.env.USERS_CREATE_VIBER_COLUMN, "viber_number");
    const userLevelIdCol = getColumnIdentifier(
      process.env.USERS_CREATE_USER_LEVEL_ID_COLUMN,
      "user_level_id",
    );
    const createdByCol = getColumnIdentifier(process.env.USERS_CREATE_CREATED_BY_COLUMN, "created_by");
    const prefixCol = getColumnIdentifier(
      process.env.USERS_CREATE_PREFIX_COLUMN || process.env.USERS_CREATE_TITLE_COLUMN,
      "prefix",
    );

    const cols = [usernameCol, fullNameCol, emailCol, viberCol, userLevelIdCol, createdByCol, prefixCol];
    const values = [
      "@user_name",
      "@full_name",
      "@email_address",
      "@viber_number",
      "@user_level_id",
      "@created_by",
      "@prefix",
    ];

    const insertSql = `INSERT INTO ${table} (${cols.join(", ")}) VALUES (${values.join(", ")})`;

    await query(insertSql, [
      { name: "user_name", type: sql.NVarChar, value: body.user_name.trim() },
      { name: "full_name", type: sql.NVarChar, value: body.full_name.trim() },
      { name: "email_address", type: sql.NVarChar, value: body.email_address.trim() },
      {
        name: "viber_number",
        type: sql.NVarChar,
        value: body.viber_number ? String(body.viber_number).trim() : null,
      },
      {
        name: "user_level_id",
        type: sql.Int,
        value: body.user_level_id == null ? null : Number(body.user_level_id),
      },
      {
        name: "created_by",
        type: sql.Int,
        value: createdBy,
      },
      {
        name: "prefix",
        type: sql.NVarChar,
        value: body.prefix ? String(body.prefix).trim() : null,
      },
    ]);

    return res.status(201).json({ success: true });
  } catch (error) {
    console.error("Error creating user:", error);
    return res.status(400).json({
      success: false,
      error: "Failed to create user",
      details: error?.errors || error?.message,
    });
  }
};

  //UPDATE
export const updateUser = async (req, res) => {
  try {
    const idRaw = req.params?.id;
    const id = Number(idRaw);
    if (!Number.isFinite(id)) {
      return res.status(400).json({
        success: false,
        error: "Failed to update user",
        details: "Invalid user id",
      });
    }

    const body = updateUserSchema.parse(req.body);

    const rawUpdateTable = process.env.USERS_CREATE_TABLE;
    if (!rawUpdateTable || /\bvw_/i.test(rawUpdateTable) || /vw_users_access/i.test(rawUpdateTable)) {
      return res.status(501).json({
        success: false,
        message:
          "User update is not configured. Set USERS_CREATE_TABLE to a real table name (not a view like 'vw_users_access').",
      });
    }

    const table = getTableIdentifier(rawUpdateTable);

    const idCol = getColumnIdentifier(process.env.USERS_CREATE_ID_COLUMN, "id");
    const emailCol = getColumnIdentifier(
      process.env.USERS_CREATE_EMAIL_COLUMN || process.env.USERS_EMAIL_COLUMN,
      "email_address",
    );
    const viberCol = getColumnIdentifier(process.env.USERS_CREATE_VIBER_COLUMN, "viber_number");
    const userLevelIdCol = getColumnIdentifier(
      process.env.USERS_CREATE_USER_LEVEL_ID_COLUMN,
      "user_level_id",
    );
    const prefixCol = getColumnIdentifier(
      process.env.USERS_CREATE_PREFIX_COLUMN || process.env.USERS_CREATE_TITLE_COLUMN,
      "prefix",
    );

    const updateSql = `UPDATE ${table} SET ${emailCol}=@email_address, ${viberCol}=@viber_number, ${userLevelIdCol}=@user_level_id, ${prefixCol}=@prefix WHERE ${idCol}=@id`;

    await query(updateSql, [
      { name: "id", type: sql.Int, value: id },
      { name: "email_address", type: sql.NVarChar, value: body.email_address.trim() },
      {
        name: "viber_number",
        type: sql.NVarChar,
        value: body.viber_number ? String(body.viber_number).trim() : null,
      },
      {
        name: "user_level_id",
        type: sql.Int,
        value: body.user_level_id == null ? null : Number(body.user_level_id),
      },
      {
        name: "prefix",
        type: sql.NVarChar,
        value: body.prefix ? String(body.prefix).trim() : null,
      },
    ]);

    return res.json({ success: true });
  } catch (error) {
    console.error("Error updating user:", error);
    return res.status(400).json({
      success: false,
      error: "Failed to update user",
      details: error?.errors || error?.message,
    });
  }
};

export default {
  createUser,
  updateUser,
  getUserLevels,
  getAdUsers,
};
