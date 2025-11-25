import * as core from "@actions/core"

export const cleanup = () => {
  const cleanups: Array<[description: string, fn: () => void]> = []

  const add = (description: string, fn: () => void) =>
    cleanups.push([description, fn])

  const run = async () => {
    core.startGroup("Step 4: Cleanup")

    for await (const [idx, [description, fn]] of Object.entries(cleanups)) {
      core.startGroup(`Step 4.${Number(idx) + 1}: Cleanup ${description}`)

      try {
        fn()
      } catch (error) {
        core.error(`Failed to run cleanup: ${description}\n${String(error)}`)
      }

      core.endGroup()
    }

    core.endGroup()
  }

  return { add, run }
}
