import * as core from "@actions/core"
import { unlink } from "fs-extra"
import { v4 } from "uuid"
import { InputParams } from "../api/parse-input"
import { CloudStorageClient } from "../gcp/cloud-storage-client"
import { ArchiveClient } from "../util/archive-client"

export const ROOT_FOLDER = "cloud-build-input"

export const archive = async (
  input: InputParams,
  { authFile }: { authFile: string }
) => {
  core.startGroup("Step 1: Archive code in Cloud Storage for Cloud build")
  const storageClient = CloudStorageClient({ authFile })

  const archiveFilename = `build-${v4()}.tgz`
  const workspace = `${process.env.GITHUB_WORKSPACE!}/`

  try {
    core.info(`Creating input file: ${archiveFilename}`)
    core.info(`Build input base path: ${workspace}`)

    const archiveClient = ArchiveClient({ basePath: workspace })
    await archiveClient.archive(input.image.sources, "build.tgz", ROOT_FOLDER)
  } catch (e) {
    core.endGroup()
    throw new Error(`Could not create build input file: ${e.message}`)
  }

  try {
    core.info(
      `Uploading input file to ${input.gcp.cloudStorage.bucket}/${archiveFilename}`
    )

    await storageClient.upload(
      input.gcp.cloudStorage.bucket,
      "build.tgz",
      archiveFilename
    )

    core.info(`Upload complete`)
  } catch (e) {
    core.endGroup()
    throw new Error(`Could not upload build input file: ${e.message}`)
  }

  const cleanup = async () => {
    try {
      core.info("Removing local .tgz")
      await unlink("build.tgz")

      core.info("Removing uploaded input file")
      await storageClient.remove(input.gcp.cloudStorage.bucket, archiveFilename)
    } catch (e) {
      core.endGroup()
      throw new Error(`Removing uploaded input file failed: ${e.message}
            Please remove the file ${input.gcp.cloudStorage.bucket}/${archiveFilename} manually.`)
    }
  }

  core.endGroup()
  return { filename: archiveFilename, cleanup }
}
