import { signAccessToken } from "../lib/jwt.js";
import { authenticateWithLdap } from "../services/ldapAuth.js";
import { assertUserAllowed } from "../services/userAccess.js";

function getRowValueCI(row, key) {
  if (!row || !key) return undefined;
  if (Object.prototype.hasOwnProperty.call(row, key)) return row[key];
  const foundKey = Object.keys(row).find(
    (k) => k.toLowerCase() === String(key).toLowerCase(),
  );
  return foundKey ? row[foundKey] : undefined;
}

export const login = async (req, res) => {
  const { user, pass, system_id, remember_me } = req.body;

  if (!user) return res.status(400).json({ message: "Username is required" });
  if (!pass) return res.status(400).json({ message: "Password is required" });
  if (!system_id) return res.status(400).json({ message: "System ID is required" });

  try {
    console.log(`🔍 [Controller] Authenticating: ${user}`);

    const ldapUser = await authenticateWithLdap({ username: user, password: pass });
    if (!ldapUser) return res.status(400).json({ message: "Invalid Account" });

    const access = await assertUserAllowed({ username: user, systemId: system_id });
    if (!access.allowed) {
      const status = access.reason === "not_found" ? 400 : 403;
      return res.status(status).json({ message: access.message });
    }

    const dbUser = access.userRow;

    const userLevelColumn = process.env.USERS_USER_LEVEL_COLUMN || "user_level_id";
    const userLevelRaw =
      getRowValueCI(dbUser, userLevelColumn) ??
      getRowValueCI(dbUser, "user_level") ??
      getRowValueCI(dbUser, "user_level_id");
    const userLevel = userLevelRaw == null ? undefined : Number(userLevelRaw);

    const payload = {
      is_auth: true,
      username: dbUser.user_name ?? dbUser.username ?? user,
      uusername: dbUser.user_name ?? dbUser.username ?? user,
      sub: dbUser.id != null ? String(dbUser.id) : undefined,
      user_id: dbUser.id,
      system_id: dbUser.system_id ?? system_id,
      full_name: dbUser.full_name,
      user_level: Number.isFinite(userLevel) ? userLevel : undefined,
      user_level_name: dbUser.user_level_name,
      branch: dbUser.branch_name,
      department: dbUser.department,
      department_id: dbUser.department_id,
      is_active: dbUser.is_active,
      branch_id: dbUser.branch_id,
      user_level_id: dbUser.user_level_id,
      team_list: dbUser.team_list,
    };

    const remember =
      remember_me === true ||
      remember_me === "true" ||
      remember_me === 1 ||
      remember_me === "1";

    const expiresIn = remember ? "365d" : "1d";
    const token = signAccessToken(payload, { expiresIn });

    return res.status(200).json({ token });
  } catch (err) {
    console.error("Login error:", err);
    const isProd = process.env.NODE_ENV === "production";
    return res.status(500).json({ message: isProd ? "Internal Server Error" : (err?.message || "Internal Server Error") });
  }
};

export const getCurrentUser = (req, res) => {
  res.json({ user: req.user });
};

export default {
  login,
  getCurrentUser,
};
