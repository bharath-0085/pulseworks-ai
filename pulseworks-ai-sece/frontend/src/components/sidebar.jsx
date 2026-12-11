import { NavLink } from 'react-router-dom'

const Sidebar = () => {
  const links = [
    { name: 'My tasks', path: '/tasks', icon: '◫' },
    { name: 'Create task', path: '/tasks/new', icon: '+' },
    { name: 'Analytics', path: '/analytics', icon: '⌁' },
    { name: 'Settings', path: '/settings', icon: '⚙' },
    { name: 'Admin panel', path: '/admin', icon: '◆' }
  ]

  return (
    <aside className="hidden w-[220px] shrink-0 border-r border-border bg-surface px-4 py-6 md:block">
      <div className="flex flex-col gap-1.5">
        {links.map(link => (
          <NavLink
            key={link.path}
            to={link.path}
            end={link.path === '/tasks'}
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-semibold transition-colors duration-200 ${
                isActive
                  ? 'bg-blue-50 text-primary'
                  : 'text-muted hover:bg-slate-50 hover:text-foreground'
              }`
            }
          >
            <span className="grid h-7 w-7 place-items-center rounded-lg bg-slate-100 text-base text-muted">{link.icon}</span>
            {link.name}
          </NavLink>
        ))}
      </div>
    </aside>
  )
}

export default Sidebar