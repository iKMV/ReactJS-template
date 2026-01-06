import { RouteObject } from "react-router-dom";
import AppLayout from "../layout/AppLayout";
import RequireAuth from "../auth/RequireAuth";
import { userAccessRoutes } from "./userAccessRoutes.tsx";
import { requestRoutes } from "./requestRoutes.tsx";

// Combine all routes
export const routes: RouteObject[] = [
  {
    element: (
      <RequireAuth>
        <AppLayout />
      </RequireAuth>
    ),
    children: [
      ...requestRoutes,
      ...userAccessRoutes,
      // Add more route groups here as needed
    ],
  },
];
