import { describe, expect, it } from 'vitest'
import { router } from '@/app/router'
import { permissionForPath } from './route-permissions'

function collectPaths(routes: unknown[], prefix = ''): string[] {
  const out: string[] = []
  for (const r of routes ?? []) {
    const route = r as { path?: string; children?: unknown[] }
    const path = route.path ? (route.path.startsWith('/') ? route.path : `${prefix}/${route.path}`) : prefix
    if (path && path.startsWith('/app') && !path.includes('*')) out.push(path.replace(/\/+/g, '/'))
    if (route.children) out.push(...collectPaths(route.children, path === '/' ? '' : path))
  }
  return out
}

describe('route permissions', () => {
  it('every /app route has an explicit rule', () => {
    const paths = [...new Set(collectPaths((router as { routes?: unknown[] }).routes ?? []))]
    for (const p of paths) {
      const access = permissionForPath(p)
      expect(access.kind, p).not.toBe('deny')
    }
  })
})