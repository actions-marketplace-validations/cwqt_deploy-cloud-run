import { v2 } from "@google-cloud/run"
import { CloudRunClient } from "./gcp/cloud-run-client"

function makeid(length: number) {
  let result = ""
  const characters = "abcdefghijklmnopqrstuvwxyz0123456789"
  const charactersLength = characters.length
  let counter = 0
  while (counter < length) {
    result += characters.charAt(Math.floor(Math.random() * charactersLength))
    counter += 1
  }
  return result
}

export const updateIamTest = async () => {
  const runClient = new v2.ServicesClient({
    keyFile:
      "/Users/cass/code/ja/just-about/.github/actions/deploy-cloud-run/key.json",
  })

  const [policyUpdate] = await runClient.setIamPolicy({
    resource: `projects/staging-just-about-b6587c00/locations/europe-west2/services/jarb`,
    policy: {
      bindings: [{ members: ["allUsers"], role: "roles/run.invoker" }],
    },
  })

  console.log(policyUpdate)
}

export const createTest = async () => {
  const cloudRun = CloudRunClient({
    authFile:
      "/Users/cass/code/ja/just-about/.github/actions/deploy-cloud-run/key.json",
  })
  const result = await cloudRun.createService({
    serviceName: `jarb-test-${makeid(5)}`,
    region: "europe-west2",
    projectId: "staging-just-about-b6587c00",
    container: {
      resources: { cpu: "1", memory: "512Mi", cpuIdle: true },
      secrets: [{ id: "doppler-token", key: "DOPPLER_TOKEN" }],
      image:
        "europe-west2-docker.pkg.dev/staging-just-about-b6587c00/jarb/jarb:latest",
      scaling: { min: 1, max: 1 },
      port: 2337,
      maxConcurrency: 20,
    },
    vpcConnectorName: undefined,
  })

  console.log(result)
}

export const updateTest = async () => {
  const cloudRun = CloudRunClient({
    authFile:
      "/Users/cass/code/ja/just-about/.github/actions/deploy-cloud-run/key.json",
  })

  const result = await cloudRun.updateService({
    serviceName: `jarb`,
    region: "europe-west2",
    projectId: "staging-just-about-b6587c00",
    container: {
      resources: { cpu: "1", memory: "512Mi", cpuIdle: true },
      secrets: [{ id: "doppler-token", key: "DOPPLER_TOKEN" }],
      image:
        "europe-west2-docker.pkg.dev/staging-just-about-b6587c00/jarb/jarb:feat-jarb-in-gcp-latest",
      scaling: { min: 1, max: 1 },
      port: 2337,
      maxConcurrency: 20,
    },
    vpcConnectorName: undefined,
  })

  console.log(result)
}
