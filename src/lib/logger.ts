export function logError(error: unknown, context?: string) {
  const message = error instanceof Error ? error.message : String(error)
  if (import.meta.env.DEV) {
    console.error(context ? `[${context}]` : '[error]', message)
  } else {
    console.error(context ? `[${context}]` : '[error]', message)
  }
  // A monitoring SDK can be wired here using VITE_ERROR_DSN.
}