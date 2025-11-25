import * as core from "@actions/core"
import { Storage } from "@google-cloud/storage"

export const CloudStorageClient = (args: { authFile: string }) => {
  core.info(`Initializing CloudStorageClient with auth file ${args.authFile}`)

  const storageClient = new Storage({
    keyFilename: args.authFile,
  })

  /**
   * Uploads a file.
   *
   * @param bucket The target bucket
   * @param fileName The name of the file to upload
   * @param destination The path within the bucket to upload the file to
   */
  const upload = async (
    bucket: string,
    fileName: string,
    destination: string
  ): Promise<void> =>
    storageClient
      .bucket(bucket)
      .upload(fileName, {
        gzip: true,
        destination,
      })
      .then(() => {})
      .catch((error) => {
        throw new Error(
          `Could not upload ${fileName} to ${bucket}/${destination}: ${error.message}`
        )
      })

  /**
   * Removes a file.
   *
   * @param bucket The bucket
   * @param fileName The name and path of the file within the bucket
   */
  const remove = async (bucket: string, fileName: string): Promise<void> =>
    storageClient
      .bucket(bucket)
      .file(fileName)
      .delete()
      .then(() => {})
      .catch((error) => {
        throw new Error(
          `Could not delete file ${bucket}/${fileName}: ${error.message}`
        )
      })

  return { upload, remove }
}
