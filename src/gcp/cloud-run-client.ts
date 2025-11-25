import { v2 } from "@google-cloud/run"
import * as core from "@actions/core"
import { context } from "@actions/github"

import { google } from "@google-cloud/run/build/protos/protos"
import { CPUValue, CloudRunRegion, MemoryValue } from "../api/parse-input"
import IService = google.cloud.run.v2.IService
import IRevisionTemplate = google.cloud.run.v2.IRevisionTemplate
import { delay } from "../util/util"

export type CloudRunCreateServiceResult =
  | {
      error: {
        message: string
        code: number
      }
    }
  | { uri: string; image: string }

export const CloudRunClient = ({ authFile }: { authFile: string }) => {
  core.info(`Initializing CloudRunClient with auth file ${authFile}`)
  const runClient = new v2.ServicesClient({ keyFile: authFile })

  const getService = async (args: {
    projectId: string
    serviceName: string
    region: CloudRunRegion
  }) => {
    try {
      const [service] = await runClient.getService({
        name: `projects/${args.projectId}/locations/${args.region}/services/${args.serviceName}`,
      })

      return service ? { uri: service.uri } : null
    } catch (error) {
      core.warning(
        `Failed to fetch Cloud Run service: ${
          error instanceof Error ? error.message : String(error)
        }`
      )

      return null
    }
  }

  const generateCloudRunTemplate = (args: {
    image: string
    secrets: Array<{ key: string; id: string }>
    scaling: { min: number; max: number }
    port: number
    resources: { memory: MemoryValue; cpu: CPUValue; cpuIdle: boolean }
    serviceName: string
    maxConcurrency: number
    vpcConnectorName: string | undefined
  }): IRevisionTemplate => {
    return {
      containers: [
        {
          image: args.image,
          resources: {
            limits: {
              cpu: args.resources.cpu,
              memory: args.resources.memory,
            },
            cpuIdle: args.resources.cpuIdle,
            startupCpuBoost: true,
          },
          ports: [{ containerPort: args.port }],
          startupProbe: {
            tcpSocket: {
              port: args.port,
            },
            initialDelaySeconds: 2,
            timeoutSeconds: 2,
            periodSeconds: 2,
            failureThreshold: 5,
          },
          env: [
            { name: "CLOUD_RUN_IMAGE", value: args.image },
            ...args.secrets.map((secret) => ({
              name: secret.key,
              valueSource: {
                secretKeyRef: { secret: secret.id, version: "latest" },
              },
            })),
          ],
        },
      ],
      maxInstanceRequestConcurrency: args.maxConcurrency ?? undefined,
      vpcAccess: args.vpcConnectorName
        ? {
            connector: args.vpcConnectorName,
            egress: "PRIVATE_RANGES_ONLY",
          }
        : undefined,
      revision: `${args.serviceName}-${context.sha.slice(0, 10)}`,
      scaling: {
        minInstanceCount: args.scaling.min || 0,
        maxInstanceCount: args.scaling.max || 1,
      },
    }
  }

  const updateService = async (args: {
    projectId: string
    serviceName: string
    region: CloudRunRegion
    container: {
      image: string
      secrets: Array<{ key: string; id: string }>
      scaling: { min: number; max: number }
      port: number
      resources: { memory: MemoryValue; cpu: CPUValue; cpuIdle: boolean }
      maxConcurrency: number
    }
    vpcConnectorName: string | undefined
  }) => {
    const [lro] = await runClient.updateService({
      service: {
        name: `projects/${args.projectId}/locations/${args.region}/services/${args.serviceName}`,
        template: generateCloudRunTemplate({
          ...args.container,
          serviceName: args.serviceName,
          vpcConnectorName: args.vpcConnectorName,
        }),
      },
    })

    let result: IService | undefined
    let error: Error | undefined
    lro
      .promise()
      .then(([service]) => (result = service))
      .catch((e) => (error = e))

    while (!error && !result) {
      core.info(`Cloud Run is updating the service...`)
      await delay(1000)
    }

    if (lro.latestResponse.error) {
      // Broken types
      // eslint-disable-next-line @typescript-eslint/ban-ts-comment
      // @ts-ignore
      const message = lro.latestResponse.error.message || ""
      const code = lro.latestResponse.error.code || -1

      return {
        error: {
          code,
          message,
        },
      }
    }

    return {
      uri: result?.uri || "Not Found",
      image: result?.template?.containers?.[0]?.image || "Not Found",
    }
  }

  const createService = async (args: {
    projectId: string
    serviceName: string
    region: CloudRunRegion
    container: {
      image: string
      secrets: Array<{ key: string; id: string }>
      scaling: { min: number; max: number }
      port: number
      resources: { memory: MemoryValue; cpu: CPUValue; cpuIdle: boolean }
      maxConcurrency: number
    }
    vpcConnectorName: string | undefined
  }): Promise<CloudRunCreateServiceResult> => {
    const [lro] = await runClient.createService({
      parent: `projects/${args.projectId}/locations/${args.region}`,
      serviceId: args.serviceName,
      service: {
        template: generateCloudRunTemplate({
          ...args.container,
          serviceName: args.serviceName,
          vpcConnectorName: args.vpcConnectorName,
        }),
      },
    })

    core.info(
      // Broken types
      // eslint-disable-next-line @typescript-eslint/ban-ts-comment
      // @ts-ignore
      `Requested Cloud Run service creation ${lro.metadata?.uid}`
    )

    let result: IService | undefined
    let error: Error | undefined

    // Non-blocking, the `while` loop below checks on the state
    lro
      .promise()
      .then(([service]) => (result = service))
      .catch((e) => (error = e))

    while (!error && !result) {
      core.info(`Cloud Run is setting up the service...`)
      await delay(1000)
    }

    if (lro.latestResponse.error) {
      // Broken types
      // eslint-disable-next-line @typescript-eslint/ban-ts-comment
      // @ts-ignore
      const message = lro.latestResponse.error.message || ""
      const code = lro.latestResponse.error.code || -1

      return {
        error: {
          code,
          message,
        },
      }
    }

    try {
      core.info(
        `Setting policy on new service to allow unauthenticated traffic...`
      )
      const [policyUpdate] = await runClient.setIamPolicy({
        resource: `projects/${args.projectId}/locations/${args.region}/services/${args.serviceName}`,
        policy: {
          bindings: [{ members: ["allUsers"], role: "roles/run.invoker" }],
        },
      })
      core.info(`Set IAM policy: ${JSON.stringify(policyUpdate)}`)
    } catch (e) {
      return {
        error: {
          code: -1,
          message:
            e instanceof Error
              ? e.message
              : "An error occured whilst setting IAM policy on new service",
        },
      }
    }

    return {
      uri: result?.uri || "Not Found",
      image: result?.template?.containers?.[0].image || "Not Found",
    }
  }

  return { createService, getService, updateService }
}

// eslint-disable-next-line @typescript-eslint/no-redeclare
export type CloudRunClient = ReturnType<typeof CloudRunClient>
