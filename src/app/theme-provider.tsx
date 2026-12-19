import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'

export type ThemeMode = 'light' | 'dark' | 'system'
export type Accent = 'indigo' | 'violet' | 'teal' | 'rose'

const KEYS = {
  theme: 'aos-theme',
  accent: 'aos-accent',
  frost: 'aos-frost',
  reduce: 'aos-reduce-transparency',
} as const

export const DEFAULT_FROST = 18
export const MAX_FROST = 32

function read(key: string): string | null {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

function write(key: string, value: string | null) {
  try {
    if (value === null) localStorage.removeItem(key)
    else localStorage.setItem(key, value)
  } catch {
    /* storage is optional */
  }
}

function systemPrefersDark() {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches
}

function initialTheme(): ThemeMode {
  const value = read(KEYS.theme)
  return value === 'light' || value === 'dark' || value === 'system' ? value : 'light'
}

function initialAccent(): Accent {
  const value = read(KEYS.accent)
  return value === 'indigo' || value === 'violet' || value === 'teal' || value === 'rose'
    ? value
    : 'indigo'
}

function initialFrost(): number {
  const raw = read(KEYS.frost)
  const value = Number(raw)
  if (raw === null || !Number.isFinite(value)) return DEFAULT_FROST
  return Math.min(MAX_FROST, Math.max(0, value))
}

interface ThemeContextValue {
  theme: ThemeMode
  setTheme: (theme: ThemeMode) => void
  resolvedTheme: 'light' | 'dark'
  accent: Accent
  setAccent: (accent: Accent) => void
  frost: number
  setFrost: (frost: number) => void
  reduceTransparency: boolean
  setReduceTransparency: (value: boolean) => void
  resetAppearance: () => void
}

const ThemeContext = createContext<ThemeContextValue | null>(null)

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<ThemeMode>(initialTheme)
  const [accent, setAccentState] = useState<Accent>(initialAccent)
  const [frost, setFrostState] = useState<number>(initialFrost)
  const [reduceTransparency, setReduceState] = useState<boolean>(
    () => read(KEYS.reduce) === '1',
  )
  const [systemDark, setSystemDark] = useState<boolean>(systemPrefersDark)

  useEffect(() => {
    const query = window.matchMedia('(prefers-color-scheme: dark)')
    const listener = (event: MediaQueryListEvent) => setSystemDark(event.matches)
    query.addEventListener('change', listener)
    return () => query.removeEventListener('change', listener)
  }, [])

  const resolvedTheme: 'light' | 'dark' =
    theme === 'system' ? (systemDark ? 'dark' : 'light') : theme

  useEffect(() => {
    document.documentElement.classList.toggle('dark', resolvedTheme === 'dark')
  }, [resolvedTheme])

  useEffect(() => {
    document.documentElement.dataset.accent = accent
  }, [accent])

  useEffect(() => {
    document.documentElement.style.setProperty('--glass-blur', `${frost}px`)
  }, [frost])

  useEffect(() => {
    if (reduceTransparency) document.documentElement.dataset.reducedTransparency = 'true'
    else delete document.documentElement.dataset.reducedTransparency
  }, [reduceTransparency])

  const setTheme = useCallback((value: ThemeMode) => {
    setThemeState(value)
    write(KEYS.theme, value)
  }, [])

  const setAccent = useCallback((value: Accent) => {
    setAccentState(value)
    write(KEYS.accent, value)
  }, [])

  const setFrost = useCallback((value: number) => {
    const next = Math.min(MAX_FROST, Math.max(0, Math.round(value)))
    setFrostState(next)
    write(KEYS.frost, String(next))
  }, [])

  const setReduceTransparency = useCallback((value: boolean) => {
    setReduceState(value)
    write(KEYS.reduce, value ? '1' : null)
  }, [])

  const resetAppearance = useCallback(() => {
    setTheme('light')
    setAccent('indigo')
    setFrost(DEFAULT_FROST)
    setReduceTransparency(false)
  }, [setAccent, setFrost, setReduceTransparency, setTheme])

  const value = useMemo<ThemeContextValue>(
    () => ({
      theme,
      setTheme,
      resolvedTheme,
      accent,
      setAccent,
      frost,
      setFrost,
      reduceTransparency,
      setReduceTransparency,
      resetAppearance,
    }),
    [
      theme,
      setTheme,
      resolvedTheme,
      accent,
      setAccent,
      frost,
      setFrost,
      reduceTransparency,
      setReduceTransparency,
      resetAppearance,
    ],
  )

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}

export function useTheme() {
  const context = useContext(ThemeContext)
  if (!context) throw new Error('useTheme must be used inside ThemeProvider')
  return context
}
