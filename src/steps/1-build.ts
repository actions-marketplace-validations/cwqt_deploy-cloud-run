import * as core from "@actions/core"
import { InputParams } from "../api/parse-input"
import { CloudBuildClient } from "../gcp/cloud-build-client"
import { ContextHelper } from "../github/context-helper"
import { ImageNameHelper } from "../util/image-name-helper"
import { TagHelper } from "../util/tag-helper"
import { ROOT_FOLDER } from "./0-archive"

export const build = async (
  input: InputParams,
  { authFile, archiveFilename }: { archiveFilename: string; authFile: string }
) => {
  core.startGroup("Step 2: Execute Cloud Build")

  const buildClient = CloudBuildClient({ authFile })
  const contextHelper = ContextHelper()

  const { imageName, getImageName } = ImageNameHelper({
    imageName: input.image.name,
    projectId: input.gcp.projectId,
    artifactRegistry: {
      region: input.gcp.artifactRegistry.region,
      repository: input.gcp.artifactRegistry.repository,
    },
  })

  const tagHelper = TagHelper({ contextHelper })
  const tagInformation = tagHelper.getTags(
    input.image.tags.format,
    input.image.tags.latest,
    input.image.tags.additionalTags
  )

  core.info(
    `Starting Cloud Build of image ${imageName} with the following tags:`
  )
  tagInformation.allTags.forEach((tag) => core.info(`- ${tag}`))

  const buildResult = await buildClient.buildDockerImage({
    source: {
      bucket: input.gcp.cloudStorage.bucket,
      path: archiveFilename,
    },
    build: {
      name: input.image.name,
      image: imageName,
      path: input.image.path,
      rootFolder: ROOT_FOLDER,
      tags: tagInformation.allTags,
    },
    gcp: {
      projectId: input.gcp.projectId,
      cloudBuild: {
        machineType: input.gcp.cloudBuild.machineType,
      },
      artifactRegistry: {
        region: input.gcp.artifactRegistry.region,
        repository: input.gcp.artifactRegistry.repository,
      },
    },
  })

  if ("error" in buildResult) {
    throw new Error(
      "Cloud Build failed.\n" +
        `${"Message: ".padEnd(14, " ")}${buildResult.error.message}\n` +
        `${"Code: ".padEnd(14, " ")}${buildResult.error.code}\n` +
        `${"Build Logs: ".padEnd(14, " ")}${buildResult.logsUrl}`
    )
  }

  core.info("Build was successful!\n")

  if (buildResult.result?.images.length === 0) {
    core.info("No images built.")
  } else {
    core.info("Built the following images:\n")

    const nameToDigest: [string | undefined | null, string | undefined][] = []
    let longestName = 0

    buildResult.result?.images.forEach((image) => {
      const digest = image.digest?.substring(0, 15)
      const { name } = image
      if (name && name.length > longestName) {
        longestName = name.length
      }

      nameToDigest.push([name, digest])
    })

    const nameLength = longestName + 4
    core.info("IMAGE".padEnd(nameLength, " ") + "DIGEST".padEnd(15, " "))
    core.info("=".repeat(nameLength + 15))
    for (const [name, digest] of nameToDigest) {
      core.info(
        (name || "").padEnd(nameLength, " ") + (digest || "").padEnd(15, " ")
      )
    }
  }
  core.info("\n")

  core.setOutput("full-image-name", imageName)
  core.setOutput("image-tags", tagInformation.allTags.join(","))
  core.endGroup()

  return {
    ...getImageName(tagInformation.primary),
    uri: buildResult.result.uri,
  }
}
