// OWNER: B
import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ChevronDown, Plus, RotateCcw } from 'lucide-react'
import { api } from '../lib/api'
import type { DemoTemplate } from '../lib/types'
import { ConfirmDialog } from './ConfirmDialog'

const ORDER_TEMPLATES: { template: DemoTemplate; label: string }[] = [
  { template: 'PRIYA_HERO', label: 'Priya (hero)' },
  { template: 'RAHUL_NDR_HERO', label: 'Rahul (NDR hero)' },
  { template: 'RANDOM', label: 'Random order' },
]

/** Top-bar controls for resetting demo state and spawning sample orders. */
export function DemoControls() {
  const navigate = useNavigate()
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState<{ text: string; isError: boolean } | null>(
    null,
  )

  const menuContainerRef = useRef<HTMLDivElement>(null)
  const menuButtonRef = useRef<HTMLButtonElement>(null)
  const itemRefs = useRef<(HTMLButtonElement | null)[]>([])

  useEffect(() => {
    if (!menuOpen) return

    const handlePointerDown = (e: MouseEvent) => {
      if (
        menuContainerRef.current &&
        !menuContainerRef.current.contains(e.target as Node)
      ) {
        setMenuOpen(false)
      }
    }
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        setMenuOpen(false)
        menuButtonRef.current?.focus()
      }
    }

    document.addEventListener('mousedown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [menuOpen])

  const openMenuAt = (index: number) => {
    setMenuOpen(true)
    window.requestAnimationFrame(() => {
      itemRefs.current[index]?.focus()
    })
  }

  const handleReset = async () => {
    setConfirmOpen(false)
    setBusy(true)
    setStatus(null)
    try {
      const res = await api.resetDemo()
      setStatus({
        text: `Demo reset · ${res.count} ${res.count === 1 ? 'order' : 'orders'}`,
        isError: false,
      })
    } catch (err) {
      setStatus({
        text: `Reset failed: ${err instanceof Error ? err.message : 'Unknown error'}`,
        isError: true,
      })
    } finally {
      setBusy(false)
    }
  }

  const handleCreateOrder = async (template: DemoTemplate, label: string) => {
    setMenuOpen(false)
    setBusy(true)
    setStatus(null)
    try {
      const res = await api.newOrder(template)
      setStatus({ text: `Created ${res.order_id}`, isError: false })
      navigate(`/orders/${res.order_id}`)
    } catch (err) {
      setStatus({
        text: `Couldn't create ${label}: ${err instanceof Error ? err.message : 'Unknown error'}`,
        isError: true,
      })
    } finally {
      setBusy(false)
    }
  }

  const handleMenuButtonKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === 'ArrowDown' || e.key === 'Enter' || e.key === ' ') {
      if (e.key === 'ArrowDown') {
        e.preventDefault()
        openMenuAt(0)
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      openMenuAt(ORDER_TEMPLATES.length - 1)
    }
  }

  const handleMenuItemKeyDown = (
    e: React.KeyboardEvent<HTMLButtonElement>,
    index: number,
  ) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      itemRefs.current[(index + 1) % ORDER_TEMPLATES.length]?.focus()
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      itemRefs.current[
        (index - 1 + ORDER_TEMPLATES.length) % ORDER_TEMPLATES.length
      ]?.focus()
    } else if (e.key === 'Home') {
      e.preventDefault()
      itemRefs.current[0]?.focus()
    } else if (e.key === 'End') {
      e.preventDefault()
      itemRefs.current[ORDER_TEMPLATES.length - 1]?.focus()
    } else if (e.key === 'Tab') {
      setMenuOpen(false)
    }
  }

  return (
    <div className="flex items-center gap-2.5">
      {status && (
        <span
          role="status"
          className={`text-xs font-medium ${
            status.isError ? 'text-amber-800' : 'text-slate-600'
          }`}
        >
          {status.text}
        </span>
      )}

      <button
        type="button"
        disabled={busy}
        onClick={() => setConfirmOpen(true)}
        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
      >
        <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Reset demo</span>
      </button>

      <div ref={menuContainerRef} className="relative">
        <button
          ref={menuButtonRef}
          type="button"
          disabled={busy}
          aria-haspopup="menu"
          aria-expanded={menuOpen}
          onClick={() => (menuOpen ? setMenuOpen(false) : openMenuAt(0))}
          onKeyDown={handleMenuButtonKeyDown}
          className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3 py-1.5 text-sm font-medium text-white hover:bg-teal-800 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 focus-visible:ring-offset-1"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          <span>New order</span>
          <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
        </button>

        {menuOpen && (
          <div
            role="menu"
            aria-label="New order templates"
            className="absolute right-0 z-40 mt-1.5 w-48 rounded-lg border border-slate-200 bg-white py-1 shadow-lg"
          >
            {ORDER_TEMPLATES.map(({ template, label }, index) => (
              <button
                key={template}
                ref={(el) => {
                  itemRefs.current[index] = el
                }}
                type="button"
                role="menuitem"
                onClick={() => void handleCreateOrder(template, label)}
                onKeyDown={(e) => handleMenuItemKeyDown(e, index)}
                className="flex w-full items-center px-3.5 py-2 text-left text-sm text-slate-700 hover:bg-slate-100 focus:bg-teal-50 focus:text-teal-900 focus:outline-none"
              >
                {label}
              </button>
            ))}
          </div>
        )}
      </div>

      <ConfirmDialog
        open={confirmOpen}
        title="Reset demo data?"
        body="This clears active orders, timelines, and interactions, then restores the default demo seed data."
        confirmLabel="Reset demo"
        onConfirm={() => void handleReset()}
        onCancel={() => setConfirmOpen(false)}
      />
    </div>
  )
}
