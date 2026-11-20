// OWNER: B
import type { ReactNode } from 'react'
import { NavLink } from 'react-router-dom'
import {
  BarChart3,
  LayoutDashboard,
  Mic,
  Package,
  Shield,
  SlidersHorizontal,
  Truck,
} from 'lucide-react'
import { DemoBanner } from './DemoBanner'
import { DemoControls } from './DemoControls'

const navItems = [
  { to: '/', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/orders', label: 'Orders', icon: Package },
  { to: '/ndr', label: 'NDR', icon: Truck },
  { to: '/policies', label: 'Policies', icon: SlidersHorizontal },
  { to: '/impact', label: 'Impact', icon: BarChart3 },
  { to: '/voice-lab', label: 'Voice lab', icon: Mic },
]

export function Layout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-3 focus:z-50 focus:rounded-md focus:bg-white focus:px-3 focus:py-2 focus:text-sm focus:font-medium focus:text-teal-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
      >
        Skip to content
      </a>

      <header className="border-b border-slate-200 bg-white px-6 py-3 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-700 text-white">
            <Shield className="h-4 w-4" aria-hidden="true" />
          </div>
          <div className="flex items-baseline gap-2.5">
            <span className="text-base font-semibold tracking-tight text-slate-900">
              RTO Shield AI
            </span>
            <span className="text-sm text-slate-600">
              Kesar &amp; Co. Ayurveda (demo)
            </span>
          </div>
        </div>
        <div aria-label="Demo controls" className="flex items-center gap-2">
          <DemoControls />
        </div>
      </header>

      <DemoBanner />

      <div className="flex flex-1 min-h-0">
        <aside className="w-56 shrink-0 border-r border-slate-200 bg-white p-3">
          <nav aria-label="Primary" className="flex flex-col gap-1">
            {navItems.map(({ to, label, icon: Icon, end }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                className={({ isActive }) =>
                  `flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 focus-visible:ring-offset-1 ${
                    isActive
                      ? 'bg-teal-700 text-white'
                      : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                  }`
                }
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{label}</span>
              </NavLink>
            ))}
          </nav>
        </aside>

        <main
          id="main"
          tabIndex={-1}
          className="flex-1 p-6 focus:outline-none"
        >
          {children}
        </main>
      </div>
    </div>
  )
}
