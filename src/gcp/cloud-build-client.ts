import * as core from "@actions/core"
import { CloudBuildClient as BuildClient } from "@google-cloud/cloudbuild"
import { google } from "@google-cloud/cloudbuild/build/protos/protos"
import path from "path"
import {
  ArtifactRegistryRegion,
  CloudBuildMachineType,
} from "../api/parse-input"
import { delay, nonNullable } from "../util/util"
import Status = google.devtools.cloudbuild.v1.Build.Status
import IBuild = google.devtools.cloudbuild.v1.IBuild
import IBuildOperationMetadata = google.devtools.cloudbuild.v1.IBuildOperationMetadata
import Operation = google.longrunning.Operation

export const CloudBuildClient = ({ authFile }: { authFile: string }) => {
  core.info(`Initializing CloudBuildClient with auth file ${authFile}`)
  const buildClient = new BuildClient({ keyFile: authFile })
  // const artifactRegistry = ArtifactRegistryClient({ authFile })

  const mapBuildStatus = (status: Status): string => {
    const mapping: Record<Status, string> = {
      [Status.STATUS_UNKNOWN]: "Build is currently in an unknown status...",
      [Status.QUEUED]: "Build is currently queued...",
      [Status.WORKING]: "Build is currently working...",
      [Status.SUCCESS]: "Build was successful!",
      [Status.FAILURE]: "Build has failed!",
      [Status.INTERNAL_ERROR]: "Build has failed with an internal error!",
      [Status.TIMEOUT]: "Build has timed out!",
      [Status.CANCELLED]: "Build was cancelled!",
      [Status.EXPIRED]: "Build has expired!",
      [Status.PENDING]: "Build is pending...",
    }

    return mapping[status]
  }

  const buildDockerImage = async (args: {
    source: {
      bucket: string
      path: string
    }
    build: {
      name: string
      image: string
      path: string | undefined
      tags: string[]
      rootFolder: string
    }
    gcp: {
      projectId: string
      cloudBuild: {
        machineType: CloudBuildMachineType
      }
      artifactRegistry: {
        region: ArtifactRegistryRegion
        repository: string
      }
    }
  }): Promise<
    {
      logsUrl: string
    } & (
      | {
          error: {
            message: string
            code: number
          }
        }
      | {
          result: {
            uri: string
            images: {
              name: string
              digest: string
            }[]
          }
        }
    )
  > => {
    const imageNames = args.build.tags.map(
      (tag) => `${args.build.image}:${tag}`
    )

    // FIXME: --cache-from doesn't seem to work with Artifact Registry... only Container Registry
    // which has/is being killed off on the 15th May, this is a known issue apparently:
    // https://www.googlecloudcommunity.com/gc/Developer-Tools/Unexpected-cache-miss-during-docker-build-step-in-Cloud-Build/td-p/697350

    // // We can make use of layer caching to improve build performance, if a latest image for this tag exists
    // const latestImage = imageNames.find((n) => n.endsWith("latest"))
    //
    // debug(`Trying to use previous image: ${latestImage || "No previous image"}`)
    //
    // // Verify the latest image actually exists in the registry...
    // const doesLatestImageExist = latestImage
    //   ? await this.artifactRegistry.exists({
    //       projectId: options.gcp.projectId,
    //       region: options.gcp.artifactRegistry.region,
    //       repository: options.gcp.artifactRegistry.repository,
    //       imageName: options.build.name,
    //       tag: latestImage.split(":").pop()!,
    //     })
    //   : false
    //
    // debug(
    //   doesLatestImageExist
    //     ? `Latest image exists, adding to build stages...`
    //     : `Latest image does not exist, skipping...`
    // )

    const buildOptions: google.devtools.cloudbuild.v1.ICreateBuildRequest = {
      build: {
        source: {
          storageSource: {
            bucket: args.source.bucket,
            object: args.source.path,
          },
        },
        steps: [
          // doesLatestImageExist
          //   ? {
          //       id: "Pull previous latest image for layer caching",
          //       name: "gcr.io/cloud-builders/docker",
          //       entrypoint: "bash",
          //       args: ["-c", `"docker pull ${latestImage} || exit 0"`],
          //     }
          //   : null,
          {
            id: "Build",
            name: "gcr.io/cloud-builders/docker",
            args: [
              "build",
              // // Try use the previously built image layers as a cache
              // doesLatestImageExist ? `--cache-from ${latestImage}` : null,
              // Specify custom Dockerfile
              args.build.path
                ? `--file=${path.join(args.build.rootFolder, args.build.path)}`
                : null,
              // Image tags
              ...imageNames.flatMap((name) => ["--tag", name]),
              // Extracted .gz path
              args.build.rootFolder,
            ].filter(nonNullable),
          },
        ].filter(nonNullable),
        options: {
          machineType: args.gcp.cloudBuild.machineType,
        },
        images: imageNames,
        projectId: args.gcp.projectId,
      },
      projectId: args.gcp.projectId,
    }

    try {
      const [lro] = await buildClient.createBuild(buildOptions)

      // Broken types
      // eslint-disable-next-line @typescript-eslint/ban-ts-comment
      // @ts-ignore
      const buildId = lro?.metadata?.build?.id
      core.info(`Requested build with id ${buildId}`)
      core.info(
        `Build logs are available here: ${`https://console.cloud.google.com/cloud-build/builds;region=global/${buildId}?hl=en&project=${args.gcp.projectId}`}`
      )

      let result: IBuild | undefined
      let error: Error | undefined

      // Non-blocking, the `while` loop below checks on the state
      lro
        .promise()
        .then(
          ([a]: [IBuild, IBuildOperationMetadata, Operation]) => (result = a)
        )
        .catch((e) => (error = e))

      let currentStatus = Status.STATUS_UNKNOWN
      let lastPrintedAt = -1
      while (!error && !result) {
        // Print current status every five seconds or as soon as a change is detected and
        // check every 100ms (this is gRPC, so no request will be performed).
        // Broken types
        // eslint-disable-next-line @typescript-eslint/ban-ts-comment
        // @ts-ignore
        const newStatus = lro?.metadata?.build?.status
        if (
          newStatus !== currentStatus ||
          lastPrintedAt < new Date().getTime() - 5_000
        ) {
          currentStatus = newStatus
          lastPrintedAt = new Date().getTime()
          core.info(mapBuildStatus(currentStatus))
        }

        if (currentStatus === Status.CANCELLED) {
          return {
            // Broken types
            // eslint-disable-next-line @typescript-eslint/ban-ts-comment
            // @ts-ignore
            logsUrl: lro.metadata.build?.logUrl,
            error: {
              message: "Build was cancelled",
              code: Status.CANCELLED,
            },
          }
        }

        await delay(100)
      }

      if (lro.latestResponse.error) {
        // Broken types
        // eslint-disable-next-line @typescript-eslint/ban-ts-comment
        // @ts-ignore
        const errorLogs = lro.metadata.build?.logUrl
        const message = lro.latestResponse.error.message || ""
        const code = lro.latestResponse.error.code || -1

        return {
          logsUrl: errorLogs,
          error: {
            code,
            message,
          },
        }
      }

      const uri = `https://console.cloud.google.com/artifacts/docker/${args.gcp.projectId}/${args.gcp.artifactRegistry.region}/${args.gcp.artifactRegistry.repository}/${args.build.name}/${result?.results?.images?.[0].digest}`

      return {
        logsUrl: result?.logUrl || "Not Found",
        result: {
          uri,
          images:
            result?.results?.images?.map((image) => ({
              name: image.name || "Unknown",
              digest: image.digest || "Unknown",
            })) || [],
        },
      }
    } catch (e) {
      return {
        logsUrl: "Not Found",
        error: {
          code: -1,
          message: e.message,
        },
      }
    }
  }

  return { buildDockerImage }
}
