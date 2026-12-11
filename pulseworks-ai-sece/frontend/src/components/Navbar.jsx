import { NavLink } from "react-router";
import "./Navbar.css";

const links = [
    { to: "/workspaces", label: "Workspaces" },
    { to: "/user", label: "Users" },
    { to: "/tasks", label: "Tasks" },
];

const Navbar = () => {
    return (
        <header className="site-header">
            <div className="site-header__inner">

                <div className="site-header__brand">
                    PulseWorks
                </div>

                <nav aria-label="Main navigation" className="site-nav">
                    {links.map(({ to, label }) => (
                        <NavLink
                            key={to}
                            to={to}
                            className={({ isActive }) =>
                                `site-nav__link${isActive ? " site-nav__link--active" : ""}`
                            }
                        >
                            {label}
                        </NavLink>
                    ))}
                </nav>

            </div>
        </header>
    );
};

export default Navbar;