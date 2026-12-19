import { describe, expect, it } from 'vitest'
import { router } from '@/app/router'
import { permissionForPath } from './route-permissions'

function collectPaths(routes: any[], prefix = ''): string[] {
  const out: string[] = []
  for (const r of routes ?? []) {
    const path = r.path ? (r.path.startsWith('/') ? r.path : `${prefix}/${r.path}`) : prefix
    if (path && path.startsWith('/app') && !path.includes('*')) out.push(path.replace(/\/+/g, '/'))
    if (r.children) out.push(...collectPaths(r.children, path === '/' ? '' : path))
  }
  return out
}

describe('route permissions', () => {
  it('every /app route has an explicit rule', () => {
    const paths = [...new Set(collectPaths((router as any).routes ?? []))]
    for (const p of paths) {
      const access = permissionForPath(p)
      expect(access.kind, p).not.toBe('deny')
    }
  })
})