import { NavLink, Outlet } from "react-router-dom";
import NavBar from "./Navbar";  

const HomeLayout=()=>{
    return (
        <div className="min-h-screen bg-app-bg text-foreground">
            <NavBar/>
            <div className="mx-auto flex min-h-[calc(100vh-64px)] max-w-[1600px] max-md:flex-col">
                <aside className="w-56 shrink-0 border-r border-border bg-surface p-5 max-md:w-full max-md:border-b max-md:border-r-0 max-md:p-3">
                    <nav className="flex flex-col gap-2 max-md:flex-row" aria-label="Workspace navigation">
                        <NavLink to="/workspaces" className={({ isActive }) => `rounded-lg px-4 py-3 text-sm font-semibold transition-colors duration-200 max-md:flex-1 ${isActive ? "bg-blue-50 text-primary" : "text-muted hover:bg-slate-50 hover:text-foreground"}`}>Workspaces</NavLink>
                        <NavLink to="/tasks" className={({ isActive }) => `rounded-lg px-4 py-3 text-sm font-semibold transition-colors duration-200 max-md:flex-1 ${isActive ? "bg-blue-50 text-primary" : "text-muted hover:bg-slate-50 hover:text-foreground"}`}>Tasks</NavLink>
                        <NavLink to="/user" className={({ isActive }) => `rounded-lg px-4 py-3 text-sm font-semibold transition-colors duration-200 max-md:flex-1 ${isActive ? "bg-blue-50 text-primary" : "text-muted hover:bg-slate-50 hover:text-foreground"}`}>Users</NavLink>
                    </nav>
                </aside>
                <div className="min-w-0 flex-1 bg-app-bg">
                    <Outlet/>
                </div>
            </div>
        </div>
    ) 

}

export default HomeLayout;