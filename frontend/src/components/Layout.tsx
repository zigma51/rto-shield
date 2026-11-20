// OWNER: B
import { useEffect, useState } from 'react'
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
  const [scrolled, setScrolled] = useState(false)

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 0)
    }
    handleScroll()
    window.addEventListener('scroll', handleScroll, { passive: true })
    return () => window.removeEventListener('scroll', handleScroll)
  }, [])

  return (
    <div className="min-h-screen bg-ground text-ink flex">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-white focus:px-3 focus:py-2 focus:text-sm focus:font-medium focus:text-neem"
      >
        Skip to content
      </a>

      <aside className="w-60 shrink-0 bg-neem-deep text-white/90 flex flex-col p-4">
        <div className="flex items-start gap-3 px-2 py-2 mb-4">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/10 text-white">
            <Shield className="h-[18px] w-[18px] text-white" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <div className="text-lg font-semibold leading-tight text-white">
              RTO Shield AI
            </div>
            <div className="mt-0.5 text-sm text-white/70">
              Kesar &amp; Co. Ayurveda (demo)
            </div>
          </div>
        </div>

        <nav aria-label="Primary" className="flex flex-col gap-1">
          {navItems.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `flex items-center gap-2.5 rounded-lg px-3.5 py-2.5 text-[15px] transition-colors duration-150 ${
                  isActive
                    ? 'bg-white text-neem-deep font-semibold'
                    : 'font-medium text-white/90 hover:bg-white/10'
                }`
              }
            >
              <Icon className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>
      </aside>

      <div className="flex-1 min-w-0 flex flex-col">
        <header
          className={`sticky top-0 z-30 h-14 border-b border-slate-200 bg-white px-8 flex items-center justify-end gap-4 ${
            scrolled ? 'shadow-sm' : ''
          }`}
        >
          <div aria-label="Demo controls" className="flex items-center gap-2">
            <DemoControls />
          </div>
        </header>

        <div className="px-8 pt-4">
          <div className="mx-auto max-w-7xl">
            <DemoBanner />
          </div>
        </div>

        <main
          id="main"
          tabIndex={-1}
          className="flex-1 p-8 focus:outline-none"
        >
          <div className="mx-auto max-w-7xl">{children}</div>
        </main>
      </div>
    </div>
  )
}
