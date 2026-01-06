import { getUserMenus } from "../services/menuAccess.js";

export const getMenus = async (req, res, next) => {
  try {
    // Get user_level from the JWT payload
    const userLevelRaw = req.user?.user_level ?? req.user?.user_level_id;
    const userLevel = Number(userLevelRaw);

    console.log('JWT Payload:', req.user); // Debug log
    console.log('Extracted userLevel:', userLevel); // Debug log
    if (isNaN(userLevel)) {
      console.error('Invalid userLevel in JWT:', {
        user: req.user,
        extractedUserLevel: userLevel
      });
      return res.status(400).json({
        message: "Invalid or missing user_level in token",
        details: {
          error: "The user's access level could not be determined",
          userInfo: {
            userId: req.user?.sub,
            username: req.user?.username,
            availableFields: Object.keys(req.user || {})
          }
        }
      });
    }
    const rows = await getUserMenus({ userLevel });
    res.json({ menus: rows });
  } catch (e) {
    console.error('Error in /menus endpoint:', e);
    return next(e);
  }
};
