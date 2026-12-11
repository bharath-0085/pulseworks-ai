import { NavLink, Outlet } from "react-router";
import Navbar from "../components/Navbar.jsx";

const AppLayout = () => {
  const navLinkClass = ({ isActive }) =>
    `rounded-lg px-4 py-3 text-sm font-semibold transition-colors ${
      isActive
        ? "bg-blue-50 text-primary"
        : "text-muted hover:bg-slate-50 hover:text-foreground"
    }`;

  return (
    <div className="min-h-[100dvh] bg-app-bg text-foreground">
      <Navbar />
      <div className="flex min-h-[calc(100dvh-84px)] max-md:flex-col">
        <aside className="w-[220px] shrink-0 border-r border-border bg-surface p-5 max-md:w-full max-md:border-b max-md:border-r-0 max-md:p-3">
          <nav aria-label="Main navigation" className="flex flex-col gap-3 max-md:flex-row">
            <NavLink to="/tasks" className={navLinkClass}>
              Tasks
            </NavLink>
            <NavLink to="/user" className={navLinkClass}>
              Users
            </NavLink>
          </nav>
        </aside>
        <div className="min-w-0 flex-1 overflow-x-hidden bg-app-bg">
          <Outlet />
        </div>
      </div>
    </div>
  );
};

export default AppLayout;