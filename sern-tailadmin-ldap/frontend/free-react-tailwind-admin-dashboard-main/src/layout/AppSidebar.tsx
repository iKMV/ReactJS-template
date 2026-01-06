import React, { useCallback, useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { 
  faMoneyCheckAlt,
  faFileInvoiceDollar,
  faDonate,
  faWallet,
  faUsers,
  faHistory,
  faCheckCircle,
  faCircle,
  faMoneyBillWave,
  faRightFromBracket
} from "@fortawesome/free-solid-svg-icons";
import { useSidebar } from "../context/SidebarContext";
import { apiFetch } from "../api/client";
import { clearToken, getCurrentUser } from "../auth/token";
import { ThemeToggleButton } from "../components/common/ThemeToggleButton";
import "../config/fontawesome";

type NavItem = {
  name: string;
  icon: React.ReactNode;
  path?: string;
  subItems?: { name: string; path: string; pro?: boolean; new?: boolean }[];
};

function normalizePath(path: unknown): string | null {
  if (typeof path !== "string") return null;
  const trimmed = path.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) return trimmed;
  return trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
}

// Get appropriate icon based on menu name or use default
const getMenuIcon = (menuItem: any): React.ReactNode => {
  if (React.isValidElement(menuItem.icon)) {
    return menuItem.icon;
  }
  if (typeof menuItem.icon === 'string') {
    const iconParts = menuItem.icon.trim().toLowerCase().split(/\s+/);
    const iconName = iconParts.find((part: string) => part.startsWith('fa-'))?.replace('fa-', '') || '';
    
    const iconMap: Record<string, React.ReactNode> = {
      'money-check': <FontAwesomeIcon icon={faMoneyCheckAlt} className="fa-fw" />,
      'file-invoice-dollar': <FontAwesomeIcon icon={faFileInvoiceDollar} className="fa-fw" />,
      'donate': <FontAwesomeIcon icon={faDonate} className="fa-fw" />,
      'wallet': <FontAwesomeIcon icon={faWallet} className="fa-fw" />,
      'users': <FontAwesomeIcon icon={faUsers} className="fa-fw" />,
      'history': <FontAwesomeIcon icon={faHistory} className="fa-fw" />,
      'check-circle': <FontAwesomeIcon icon={faCheckCircle} className="fa-fw" />,
      'home': <FontAwesomeIcon icon={faMoneyBillWave} className="fa-fw" />,
      'circle': <FontAwesomeIcon icon={faCircle} className="fa-fw" />
    };
    return iconMap[iconName] || <FontAwesomeIcon icon={faCircle} className="fa-fw" />;
  }
  const name = String(menuItem.menu_name || '').toLowerCase().trim();
  const menuIconMap: Record<string, React.ReactNode> = {
    'fund request': <FontAwesomeIcon icon={faMoneyCheckAlt} className="fa-fw" />,
    'manual override': <FontAwesomeIcon icon={faFileInvoiceDollar} className="fa-fw" />,
    'replenishment': <FontAwesomeIcon icon={faDonate} className="fa-fw" />,
    'fund management': <FontAwesomeIcon icon={faWallet} className="fa-fw" />,
    'user setup': <FontAwesomeIcon icon={faUsers} className="fa-fw" />,
    'transactions': <FontAwesomeIcon icon={faHistory} className="fa-fw" />,
    'validation': <FontAwesomeIcon icon={faCheckCircle} className="fa-fw" />,
    'home': <FontAwesomeIcon icon={faMoneyCheckAlt} className="fa-fw" />
  };
  return menuIconMap[name] || <FontAwesomeIcon icon={faCircle} className="fa-fw" />;
};


function toMenuNavItems(rows: any[]): NavItem[] {
  const byMenuId = new Map<string, any[]>();
  
  // Sort rows by menu_id first to ensure consistent ordering
  const sortedRows = [...(rows || [])].sort((a, b) => (a.menu_id || 0) - (b.menu_id || 0));
  
  for (const r of sortedRows) {
    const menuId = String(r.menu_id);
    if (!byMenuId.has(menuId)) {
      byMenuId.set(menuId, []);
    }
    byMenuId.get(menuId)?.push(r);
  }

  const items: NavItem[] = [];
  for (const [, group] of byMenuId) {
    const first = group[0] || {};
    const name = String(first.menu_name || "").trim();
    if (!name) continue;

    const subItems = group
      .filter(r => r.sub_menu_name)  // Only include rows with submenu data
      .map((r) => {
        const subName = String(r.sub_menu_name || "").trim();
        const subPath = normalizePath(r.sub_menu_routes);
        if (!subName || !subPath) return null;
        return { 
          name: subName, 
          path: subPath,
          pro: r.sub_menu_is_enabled === 1,
          new: r.sub_menu_is_deleted === 0
        };
      })
      .filter(Boolean) as { name: string; path: string; pro?: boolean; new?: boolean }[];

    const path = normalizePath(first.routes);
    
    // If there are no sub-items and we have a valid path, add as a top-level item
    if (subItems.length === 0 && path) {
      items.push({ 
        name, 
        icon: getMenuIcon(first),
        path 
      });
    } 
    // If there are sub-items, add as a parent item with submenu
    else if (subItems.length > 0) {
      items.push({ 
        name, 
        icon: getMenuIcon(first),
        subItems 
      });
    }
  }

  return items;
}

const AppSidebar: React.FC = () => {
  const { isExpanded, isMobileOpen, setIsHovered } = useSidebar();
  const location = useLocation();
  const navigate = useNavigate();

  const [mainItems, setMainItems] = useState<NavItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showLogout, setShowLogout] = useState(false);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  // Dropdown support removed for compact pill design

  const isActive = useCallback(
    (path: string) => location.pathname === path,
    [location.pathname]
  );

  // Load menus with proper error handling and loading states
  useEffect(() => {
    let isMounted = true;

    const loadMenus = async () => {
      try {
        setIsLoading(true);
        setError(null);
        
        const res = await apiFetch<{ menus: any[] }>("/api/menus");
        
        if (!isMounted) return;
        
        const built = toMenuNavItems(res.menus || []);
        setMainItems(built);
        
      } catch (err) {
        if (!isMounted) return;
        console.error('Failed to load menus:', err);
        setError('Failed to load menu items. Please try again later.');
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    };

    loadMenus();

    return () => {
      isMounted = false;
    };
  }, []);

  // Dropdown behavior removed for compact pill sidebar

  useEffect(() => {
    const handleDocClick = (e: MouseEvent) => {
      if (!showLogout) return;
      const el = bottomRef.current;
      if (el && e.target instanceof Node && !el.contains(e.target)) {
        setShowLogout(false);
      }
    };
    document.addEventListener("mousedown", handleDocClick);
    return () => document.removeEventListener("mousedown", handleDocClick);
  }, [showLogout]);

  const user = getCurrentUser();
  const userInitial = (user?.full_name?.trim()?.charAt(0)?.toUpperCase() || user?.username?.charAt(0)?.toUpperCase() || "U");

  const getNavPath = (nav: NavItem): string | null => {
    if (nav.path) return nav.path;
    const first = nav.subItems?.[0]?.path;
    return first ? first : null;
  };

  return (
    <aside
      className={`fixed top-0 left-0 h-screen z-50 transition-all duration-300 ease-in-out 
        ${isMobileOpen ? "translate-x-0" : "-translate-x-full"} lg:translate-x-0 w-[96px]`}
      onMouseEnter={() => !isExpanded && setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      aria-label="Sidebar"
    >
      <div className="h-full pl-3 pr-2 py-3 dark:bg-gray-800">
        <div className="flex h-full w-[72px] flex-col items-center justify-between rounded-3xl bg-white ring-1 ring-gray-200 shadow-lg dark:bg-gray-700">
          {/* Top brand circle */}
          <div className="mt-3">
            <div className="h-12 w-12 rounded-full bg-white shadow ring-1 ring-gray-200 grid place-items-center overflow-hidden">
              <img src="/images/backgrounds/pph-logo.png" alt="Logo" className="h-8 w-8 object-contain" />
            </div>
          </div>

          {/* Middle nav icons */
          }
          <nav className="flex-1 w-full mt-4 mb-4">
            {isLoading ? (
              <div className="text-center text-gray-500 text-xs px-2">Loading…</div>
            ) : error ? (
              <div className="text-center text-red-500 text-xs px-2">{error}</div>
            ) : (
              <ul className="flex flex-col items-center gap-4">
                {mainItems.map((nav, idx) => {
                  const target = getNavPath(nav);
                  if (!target) return null;
                  const active = isActive(target);
                  return (
                    <li key={`pill-${idx}-${nav.name}`} title={nav.name}>
                      <Link
                        to={target}
                        className={`grid place-items-center h-11 w-11 rounded-full transition ${
                          active
                            ? "bg-white ring-2 ring-gray-300 text-gray-900 shadow"
                            : "bg-gray-100 hover:bg-gray-200 text-gray-600"
                        }`}
                      >
                        <span className="text-[18px]">{nav.icon}</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </nav>

          {/* Utility toggles */}
          <div className="mb-2 flex flex-col items-center gap-2">
            <ThemeToggleButton />
          </div>

          {/* Bottom user avatar + logout toggle (popover to the right) */}
          <div
            ref={bottomRef}
            className="mb-3 relative flex flex-col items-center gap-2"
            onMouseEnter={() => setShowLogout(true)}
          >
            <div
              aria-hidden={!showLogout}
              className={`absolute left-full ml-2 top-1/2 -translate-y-1/2 z-10 transition-all duration-200 ease-out transform ${
                showLogout ? "opacity-100 translate-x-0 scale-100 pointer-events-auto" : "opacity-0 -translate-x-2 scale-95 pointer-events-none"
              }`}
            >
              <button
                type="button"
                aria-label="Sign out"
                onClick={() => {
                  clearToken();
                  navigate("/signin", { replace: true });
                }}
                className="flex items-center gap-2 h-11 rounded-full bg-white text-gray-700 ring-1 ring-gray-200 shadow hover:bg-gray-50 pl-3 pr-4 w-40 justify-start"
              >
                <span className="grid place-items-center h-8 w-8 rounded-full bg-gray-100 text-gray-700 border border-gray-200">
                  <FontAwesomeIcon icon={faRightFromBracket} className="text-[16px]" />
                </span>
                <span className="text-sm font-medium">Sign out</span>
              </button>
            </div>
            <button
              type="button"
              aria-label="User menu"
              aria-expanded={showLogout}
              onClick={() => setShowLogout((v) => !v)}
              className="h-10 w-10 rounded-full bg-gray-100 grid place-items-center text-gray-700 font-semibold shadow ring-1 ring-gray-200 hover:bg-gray-200 transition-colors cursor-pointer focus:outline-none focus:ring-2"
              title="Account"
            >
              {userInitial}
            </button>
          </div>
        </div>
      </div>
    </aside>
  );
};

export default AppSidebar;