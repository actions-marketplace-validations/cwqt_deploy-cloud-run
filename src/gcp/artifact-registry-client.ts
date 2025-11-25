import * as core from "@actions/core"
import { ArtifactRegistryClient as ArtifactRegistry } from "@google-cloud/artifact-registry"

export const ArtifactRegistryClient = (args: { authFile: string }) => {
  core.info(
    `Initializing ArtifactRegistryClient with auth file ${args.authFile}`
  )
  const client = new ArtifactRegistry({ keyFile: args.authFile })

  const exists = async ({
    projectId,
    region,
    repository,
    imageName,
    tag,
  }: {
    projectId: string
    region: string
    repository: string
    imageName: string
    tag: string
  }) => {
    const images = client.listDockerImagesAsync({
      parent: `projects/${projectId}/locations/${region}/repositories/${repository}`,
    })

    for await (const image of images) {
      const [
        // eslint-disable-next-line
        _,
        imageProjectId,
        // eslint-disable-next-line
        __,
        imageRegion,
        // eslint-disable-next-line
        ___,
        imageRepository,
        // eslint-disable-next-line
        ____,
        nameIncludingSha,
      ] = image.name?.split("/") || []
      const [name] = nameIncludingSha.split("@")

      if (
        projectId === imageProjectId &&
        region === imageRegion &&
        repository === imageRepository &&
        name === imageName &&
        (image.tags || []).includes(tag)
      )
        return true
    }

    return false
  }

  return { exists }
}

// eslint-disable-next-line @typescript-eslint/no-redeclare
export type ArtifactRegistryClient = ReturnType<typeof ArtifactRegistryClient>
