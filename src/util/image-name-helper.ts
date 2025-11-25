import { ArtifactRegistryRegion } from "../api/parse-input"

export type ImageNameLength = "large" | "small" | "tiny"

export const ImageNameHelper = (args: {
  artifactRegistry: {
    region: ArtifactRegistryRegion
    repository: string
  }
  projectId: string
  imageName: string
}) => {
  const registry = `${args.artifactRegistry.region}-docker.pkg.dev`

  // The full image name without a tag
  const imageName = `${registry}/${args.projectId}/${args.artifactRegistry.repository}/${args.imageName}`

  const getImageName = (tag: string) => ({
    withRegistry: `${imageName}:${tag}`,
    withoutRegistry: `${args.imageName}:${tag}`,
    onlyTag: tag,
  })

  return { imageName, getImageName }
}
