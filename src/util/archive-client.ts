import * as core from "@actions/core"
import { create as createGlob } from "@actions/glob"
import { copy, emptyDir, lstatSync, remove } from "fs-extra"
import path from "path"
import { create as createTar } from "tar"

export const ArchiveClient = (args: {
  /*
   * @param basePath The base path in which the client should work. No files outside of this path
   *                 will be included in the archive and everything will be relative to it.
   */
  basePath: string
}) => {
  const workspace = args.basePath.startsWith("/")
    ? args.basePath
    : `${args.basePath}/`

  /**
   * Creates a new archive from a list of file patterns.
   *
   * @param patterns The list of file patterns to add to the archive. Can contain glob wildcards
   *                 like * or **. Can match files and folders.
   * @param fileName The name of the new archive file
   * @param rootFolder The root folder within the archive
   */
  const archive = async (
    patterns: string[],
    fileName: string,
    rootFolder: string
  ): Promise<void> => {
    try {
      const sources: string[] = []

      for (const source of patterns) {
        core.info(
          `Got the following pattern with workspace ${workspace}: ${source}`
        )
        const globber = await createGlob(source, {
          followSymbolicLinks: false,
          implicitDescendants: false,
        })
        const patternMatches = (await globber.glob())
          .filter((entry) => entry.startsWith(workspace))
          .map((entry) => entry.substring(workspace.length))

        core.info(
          `Found the following matching files: \n${patternMatches.join("\n")}`
        )
        sources.push(...patternMatches)
      }

      core.info(`Got the following files: ${sources.join(", ")}`)

      core.info("Copying all files and folders to a common directory...")

      await emptyDir(rootFolder)
      for (const source of sources) {
        const target = path.join(rootFolder, source)
        core.info(`Copying ${source} to ${target}`)

        await copy(source, target, {
          filter: (src) => {
            // Skip filter on files
            if (lstatSync(src).isFile()) return true

            // Return false if path is directory and string contains node_modules
            return !(src.indexOf("node_modules") > -1)
          },
        })
      }

      await createTar({ file: fileName, gzip: true }, [rootFolder])
      await remove(rootFolder)
    } catch (e) {
      throw new Error(`Creating archive ${fileName} failed: ${e.message}`)
    }
  }

  return { archive }
}

// eslint-disable-next-line @typescript-eslint/no-redeclare
export type ArchiveClient = ReturnType<typeof ArchiveClient>
