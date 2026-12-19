import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'

/**
 * Opens a create dialog when the URL has ?new=1, then removes the param.
 * Used by header quick actions and "Create" buttons that link to a page.
 */
export function useNewParam() {
  const [params, setParams] = useSearchParams()
  const [open, setOpen] = useState(() => params.get('new') === '1')

  useEffect(() => {
    if (params.get('new') === '1') {
      setOpen(true)
      const next = new URLSearchParams(params)
      next.delete('new')
      setParams(next, { replace: true })
    }
  }, [params, setParams])

  return [open, setOpen] as const
}
