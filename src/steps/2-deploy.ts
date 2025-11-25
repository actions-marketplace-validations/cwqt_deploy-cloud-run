import * as core from "@actions/core"
import { InputParams } from "../api/parse-input"
import { CloudRunClient } from "../gcp/cloud-run-client"

export const deploy = async (
  input: InputParams,
  { image, authFile }: { image: string; authFile: string }
) => {
  core.startGroup("Step 3: Deploying image onto Cloud Run")

  const cloudRun = CloudRunClient({ authFile })

  const createService = async () => {
    core.info(`Creating service ${input.gcp.cloudRun.name} with image ${image}`)

    return cloudRun.createService({
      serviceName: input.gcp.cloudRun.name,
      region: input.gcp.cloudRun.region,
      projectId: input.gcp.projectId,
      container: {
        image,
        secrets: input.gcp.secrets,
        scaling: input.gcp.cloudRun.scaling,
        port: input.gcp.cloudRun.port,
        resources: input.gcp.cloudRun.resources,
        maxConcurrency: input.gcp.cloudRun.maxConcurrency,
      },
      vpcConnectorName: input.gcp.vpcConnectorName,
    })
  }

  const updateService = async () => {
    core.info(`Updating service ${input.gcp.cloudRun.name} with image ${image}`)

    return cloudRun.updateService({
      projectId: input.gcp.projectId,
      serviceName: input.gcp.cloudRun.name,
      region: input.gcp.cloudRun.region,
      container: {
        image,
        secrets: input.gcp.secrets,
        scaling: input.gcp.cloudRun.scaling,
        port: input.gcp.cloudRun.port,
        resources: input.gcp.cloudRun.resources,
        maxConcurrency: input.gcp.cloudRun.maxConcurrency,
      },
      vpcConnectorName: input.gcp.vpcConnectorName,
    })
  }

  // Check if the service already exists, update or create based on existence
  const service = await cloudRun.getService({
    projectId: input.gcp.projectId,
    serviceName: input.gcp.cloudRun.name,
    region: input.gcp.cloudRun.region,
  })

  const result = await (service ? updateService() : createService())

  if ("error" in result) {
    throw new Error(
      `Failed to deploy service: ${result.error.code} - ${result.error.message}`
    )
  }

  core.setOutput("cloud-run-uri", result.uri)
  core.info(
    `Service ${input.gcp.cloudRun.name} has image ${result.image} deployed live at ${result.uri}`
  )
  core.endGroup()

  const revisionsUrl = `https://console.cloud.google.com/run/detail/${input.gcp.cloudRun.region}/${input.gcp.cloudRun.name}/revisions?project=${input.gcp.projectId}`

  return { url: result.uri, revisionsUrl }
}
