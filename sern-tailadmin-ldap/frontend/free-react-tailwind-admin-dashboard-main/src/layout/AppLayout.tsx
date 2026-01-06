import { SidebarProvider, useSidebar } from "../context/SidebarContext";
import { Outlet } from "react-router";
import { getCurrentUser } from "../auth/token";
import Backdrop from "./Backdrop";
import AppSidebar from "./AppSidebar";

const LayoutContent: React.FC = () => {
  const { isMobileOpen } = useSidebar();
  const user = getCurrentUser();
  const displayName = (user?.full_name || user?.username || "User").toString().trim();
  const roleName = (user?.user_level_name || "").toString().trim();

  return (
    <div className="min-h-screen xl:flex bg-gray-100">
      <div>
        <AppSidebar />
        <Backdrop />
      </div>
      <div
        className={`flex-1 transition-all duration-300 ease-in-out lg:ml-[96px] dark:bg-gray-800 ${isMobileOpen ? "ml-0" : ""}`}
      >
        
        <div className="p-4 md:p-6 dark:bg-gray-800">
            <div className="mb-6 md:mb-8">
              <h2 className="text-xl md:text-2l font-semibold text-gray-800 dark:text-white">{displayName}!</h2>
              {roleName && <p className="text-sm text-gray-400 dark:text-gray-300">{roleName}</p>}
            </div>
          <div className="mx-auto max-w-screen-2xl rounded-3xl bg-white shadow-[0_10px_40px_rgba(0,0,0,0.06)] ring-1 ring-gray-200 min-h-[calc(100vh-8rem)] md:min-h-[calc(100vh-10rem)] p-5 md:p-8 lg:p-10 overflow-hidden dark:bg-gray-800">
            <div className="flex items-start justify-between">
              
            </div>
            <div className="mt-6">
              <Outlet />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

const AppLayout: React.FC = () => {
  return (
    <SidebarProvider>
      <LayoutContent />
    </SidebarProvider>
  );
};

export default AppLayout;
