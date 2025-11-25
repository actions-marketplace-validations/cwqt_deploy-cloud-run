/**
 * Delays execution for a specified amount of time.
 *
 * @param ms The time in ms.
 */
export const delay = (ms: number): Promise<void> =>
  new Promise<void>((resolve) => {
    setTimeout(resolve, ms)
  })

/**
 * Replaces all characters that are not allowed in image tags with a dash.
 *
 * @param input The string to normalize
 */
export const normalize = (input: string): string =>
  input.replace(/[^A-Za-z0-9._-]/g, "-")

export const nonNullable = <T>(v: T): v is NonNullable<T> =>
  v !== null && v !== undefined
