import { BrowserRouter as Router, useRoutes } from "react-router-dom";
import SignIn from "./pages/AuthPages/SignIn";
import SignUp from "./pages/AuthPages/SignUp";
import NotFound from "./pages/OtherPage/NotFound";
import { ScrollToTop } from "./components/common/ScrollToTop";
import { routes } from "./routes";

const AppRoutes = () => {
  const element = useRoutes([
    // Auth Routes
    { path: "/signin", element: <SignIn /> },
    { path: "/signup", element: <SignUp /> },
    // Main Application Routes
    ...routes,
    // Fallback Route
    { path: "*", element: <NotFound /> },
  ]);

  return element;
};

export default function App() {
  return (
    <Router>
      <ScrollToTop />
      <AppRoutes />
    </Router>
  );
}