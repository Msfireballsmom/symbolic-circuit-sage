import { Link, useLocation } from "react-router-dom";
import { useEffect } from "react";
import PublicPage from "@/components/PublicPage";
import { SOLVER_PATH } from "@/lib/site-config";

const NotFound = () => {
  const location = useLocation();

  useEffect(() => {
    console.error("404 Error: User attempted to access non-existent route:", location.pathname);
  }, [location.pathname]);

  return (
    <PublicPage title="Page not found">
      <p>The page you requested does not exist. Open the <Link to={SOLVER_PATH} className="text-primary hover:underline">solvers</Link>, try the <Link to="/tools" className="text-primary hover:underline">free tools</Link>, or read a <Link to="/guides" className="text-primary hover:underline">guide</Link>.</p>
    </PublicPage>
  );
};

export default NotFound;
