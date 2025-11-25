import * as core from "@actions/core"
import { Buffer } from "buffer"
import { unlinkSync, writeFileSync } from "fs"
import { resolve } from "path"
import { v4 } from "uuid"

export const CloudAuthenticationHelper = (args: {
  serviceAccountKey: string
}) => {
  // Returns the path to the created authentication file.
  const authFile = resolve(`./auth-${v4()}.json`)

  core.info(`Exporting authentication information to ${authFile}`)
  writeFileSync(authFile, Buffer.from(args.serviceAccountKey, "base64"))

  /**
   * Deletes the created authentication file.
   */
  const cleanup = () => {
    core.info("Removing exported authentication information")
    unlinkSync(authFile)
  }

  return { authFile, cleanup }
}

// eslint-disable-next-line @typescript-eslint/no-redeclare
export type CloudAuthenticationHelper = ReturnType<
  typeof CloudAuthenticationHelper
>
