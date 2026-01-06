import { RouteObject } from "react-router-dom";
import UserAccess from "@/pages/Modules/UserAccess/vUserAccess";

export const userAccessRoutes: RouteObject[] = [
  {
    path: "/user-access",
    element: <UserAccess />,
  },
  // Add more user access related routes here
];
