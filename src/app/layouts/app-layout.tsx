import { Suspense, useEffect, useState } from 'react'
import { Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '@/lib/auth'
import { permissionForPath, canAccessRoute } from '@/config/route-permissions'
import { cn } from '@/lib/utils'
import { useMediaQuery } from '@/hooks/use-media-query'
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet'
import { Header } from '@/components/layout/header'
import { SidebarContent } from '@/components/layout/sidebar'
import { PageTransition } from '@/components/shared/page-transition'
import { RouteFallback } from '@/components/shared/route-fallback'

const COLLAPSED_KEY = 'aos-sidebar-collapsed'

function readCollapsed() {
  try {
    return localStorage.getItem(COLLAPSED_KEY) === '1'
  } catch {
    return false
  }
}

/** Calm ambient light: two low-opacity washes over the neutral paper. No motion, no clutter. */
function AmbientBackground() {
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-background">
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(1100px 520px at 14% -10%, color-mix(in srgb, var(--primary) 13%, transparent), transparent 70%), radial-gradient(900px 460px at 98% 2%, color-mix(in srgb, var(--chart-2) 8%, transparent), transparent 72%)',
        }}
      />
      <div className="absolute inset-x-0 top-0 h-px bg-white/45 dark:bg-white/5" />
    </div>
  )
}

export function AppLayout() {
  const isDesktop = useMediaQuery('(min-width: 1024px)')
  const [collapsed, setCollapsed] = useState(readCollapsed)
  const [mobileOpen, setMobileOpen] = useState(false)
  const location = useLocation()
  const { user, hasPermission } = useAuth()
  const navigate = useNavigate()
  const access = permissionForPath(location.pathname)
  const canViewRoute = canAccessRoute(access, user?.role, hasPermission)
  const showRail = isDesktop ? collapsed : true

  useEffect(() => {
    if (user?.role === 'client' && location.pathname !== '/app/portal') {
      navigate('/app/portal', { replace: true })
    }
  }, [user, location.pathname, navigate])

  useEffect(() => {
    setMobileOpen(false)
    window.scrollTo({ top: 0 })
  }, [location.pathname])

  const toggleCollapse = () => {
    if (!isDesktop) {
      setMobileOpen(true)
      return
    }
    setCollapsed((current) => {
      const next = !current
      try {
        localStorage.setItem(COLLAPSED_KEY, next ? '1' : '0')
      } catch {
        /* ignore */
      }
      return next
    })
  }

  return (
    <div className="relative flex min-h-dvh">
      <AmbientBackground />
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[70] focus:rounded-xl focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-primary-foreground"
      >
        Skip to main content
      </a>

      <aside
        aria-label="Sidebar"
        className={cn(
          'glass sticky top-0 hidden h-dvh shrink-0 rounded-none border-y-0 border-l-0 transition-[width] duration-200 md:flex md:flex-col',
          isDesktop ? (collapsed ? 'w-[72px]' : 'w-[260px]') : 'w-[72px]',
        )}
      >
        <SidebarContent collapsed={showRail} />
      </aside>

      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent side="left" className="p-0">
          <SheetTitle className="sr-only">Navigation</SheetTitle>
          <SheetDescription className="sr-only">Main navigation for Agency OS</SheetDescription>
          <div className="flex min-h-0 flex-1 flex-col">
            <SidebarContent onNavigate={() => setMobileOpen(false)} />
          </div>
        </SheetContent>
      </Sheet>

      <div className="flex min-w-0 flex-1 flex-col">
        <Header
          isDesktop={isDesktop}
          collapsed={collapsed}
          onToggleCollapse={toggleCollapse}
          onOpenMobileNav={() => setMobileOpen(true)}
        />
        <main
          id="main"
          className="mx-auto w-full min-w-0 max-w-[1480px] flex-1 px-4 py-5 sm:px-6 sm:py-7 lg:px-8 lg:py-8"
        >
          <PageTransition key={location.pathname}>
            <Suspense fallback={<RouteFallback />}>
              {canViewRoute ? (
                <Outlet />
              ) : (
                <div className="surface mx-auto max-w-lg rounded-2xl p-8 text-center">
                  <h1 className="text-xl font-semibold text-foreground">Access denied</h1>
                  <p className="mt-2 text-sm text-muted-foreground">
                    You do not have permission to view this page.
                  </p>
                </div>
              )}
            </Suspense>
          </PageTransition>
        </main>
      </div>
    </div>
  )
}
