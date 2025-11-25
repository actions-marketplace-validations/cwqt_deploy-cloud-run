import * as core from "@actions/core"

const ARTIFACT_REGISTRY_REGIONS = ["europe-west2"] as const
export type ArtifactRegistryRegion = (typeof ARTIFACT_REGISTRY_REGIONS)[number]

const CLOUD_RUN_REGIONS = ARTIFACT_REGISTRY_REGIONS
export type CloudRunRegion = (typeof CLOUD_RUN_REGIONS)[number]

const CLOUD_BUILD_MACHINE_TYPES = [
  "UNSPECIFIED",
  "N1_HIGHCPU_8",
  "N1_HIGHCPU_32",
  "E2_HIGHCPU_8",
  "E2_HIGHCPU_32",
] as const
export type CloudBuildMachineType = (typeof CLOUD_BUILD_MACHINE_TYPES)[number]

const CPU_VALUES = ["1", "2", "4", "6", "8"]
export type CPUValue = (typeof CPU_VALUES)[number]

const MEMORY_VALUES = ["512Mi", "1Gi", "2Gi", "4Gi", "8Gi", "16Gi", "32Gi"]
export type MemoryValue = (typeof MEMORY_VALUES)[number]

export type InputParams = {
  gcp: {
    projectId: string
    serviceAccountKey: string
    secrets: Array<{
      id: string
      key: string
    }>
    cloudStorage: {
      bucket: string
    }
    cloudBuild: {
      machineType: CloudBuildMachineType
    }
    artifactRegistry: {
      region: ArtifactRegistryRegion
      repository: string
    }
    cloudRun: {
      name: string
      region: CloudRunRegion
      scaling: { min: number; max: number }
      port: number
      resources: { cpu: CPUValue; memory: MemoryValue; cpuIdle: boolean }
      maxConcurrency: number
    }
    vpcConnectorName: string | undefined
  }
  image: {
    name: string
    sources: string[]
    path: string | undefined
    tags: {
      format: string
      latest: boolean
      additionalTags: string[]
    }
  }
}

const getRequiredStringParam = (name: string): string =>
  core.getInput(name, { required: true })

const getRequiredNumberParam = (name: string): number => {
  const value = core.getInput(name, { required: true })
  const mapped = Number(value)

  if (Number.isNaN(mapped)) {
    throw new Error(`${name} must be a number, got ${value}`)
  }

  return mapped
}

const getOptionalNumberParam = (name: string, defaultValue: number): number => {
  const value = core.getInput(name, { required: false })
  const mapped = Number(value ?? defaultValue)

  if (Number.isNaN(mapped)) {
    throw new Error(`${name} must be a number, got ${value}`)
  }

  return mapped
}

const getOptionalStringParam = <T extends string>(
  name: string,
  defaultValue: T
): T => (core.getInput(name) as T) || defaultValue

const getOptionalStringArrayParam = (
  name: string,
  defaultValue: string[]
): string[] => {
  const input = core.getInput(name)
  if (input) {
    return input.split(",")
  }
  return defaultValue
}

const getRequiredStringArrayParam = (name: string): string[] => {
  const input = core.getInput(name, { required: true })
  return input.split(",")
}

const getOptionalBooleanParam = (
  name: string,
  defaultValue: boolean
): boolean => {
  const input = core.getInput(name)
  switch (input.toLowerCase()) {
    case "true":
      return true
    case "false":
      return false
    default:
      return defaultValue
  }
}

const invalidEnumArgument = (
  argument: string,
  expected: string[],
  actual: string
): string =>
  `Invalid value passed for argument ${argument}. ` +
  `Expected one of ${expected.join(", ")}, but got ${actual}.`

const throwLoadInputError = (message: string) => {
  throw new Error(`Reading input parameters failed: ${message}`)
}

/**
 * Loads the input arguments passed to this action.
 * Uses default values if no value is passed and the argument is optional.
 * Throws an error if something unexpected happens or a required argument is missing or invalid.
 */
export const parseInput = (): InputParams => {
  const gcpProjectId = getRequiredStringParam("gcp-project-id")
  const gcpServiceAccountKey = getRequiredStringParam("gcp-service-account-key")
  const gcpCloudStorageBucket = getOptionalStringParam(
    "gcp-cloud-storage-bucket",
    `${gcpProjectId}_cloudbuild`
  )

  const gcpArtifactRegistryRegion = getOptionalStringParam(
    "gcp-artifact-registry-region",
    "europe-west2"
  )
  const gcpArtifactRegistryRepository = getRequiredStringParam(
    "gcp-artifact-registry-repository"
  )

  const gcpVPCConnectorName = getOptionalStringParam(
    "gcp-vpc-connector-name",
    ""
  )

  const gcpCloudRunName = getRequiredStringParam("gcp-cloud-run-service-name")
  const gcpCloudRunPort = getRequiredNumberParam("gcp-cloud-run-port")
  const gcpCloudRunRegion = getOptionalStringParam(
    "gcp-cloud-run-region",
    "europe-west2"
  )
  const gcpScalingMinMax = getOptionalStringParam(
    "gcp-cloud-run-scaling-min-max",
    "0,1"
  )
  const gcpCloudRunCpuIdle = getOptionalBooleanParam(
    "gcp-cloud-run-cpu-idle",
    true
  )
  const gcpCloudRunMaxConcurrency = getOptionalNumberParam(
    "gcp-cloud-run-max-concurrency",
    80
  )

  const [min, max] = gcpScalingMinMax.split(",").map(Number)
  if (min === undefined)
    throw new Error("Missing min parameter in gcp-cloud-run-scaling-min-max")
  if (Number.isNaN(min))
    throw new Error(
      "min parameter in gcp-cloud-run-scaling-min-max is not a number"
    )

  if (max === undefined)
    throw new Error(
      "Missing max parameter in gcp-cloud-cloud-run-scaling-min-max"
    )
  if (Number.isNaN(max))
    throw new Error(
      "max parameter in gcp-cloud-run-scaling-min-max is not a number"
    )

  const [gcpCloudRunCpu, gcpCloudRunMemory] = getOptionalStringParam(
    "gcp-cloud-run-resources-cpu-mem",
    "1,512Mi"
  ).split(",")

  if (!CPU_VALUES.includes(gcpCloudRunCpu))
    return throwLoadInputError(
      invalidEnumArgument(
        "gcp-cloud-run-resources-cpu-mem",
        Array.from(CPU_VALUES),
        gcpCloudRunCpu
      )
    )

  if (!MEMORY_VALUES.includes(gcpCloudRunMemory))
    return throwLoadInputError(
      invalidEnumArgument(
        "gcp-cloud-run-resources-cpu-mem",
        Array.from(MEMORY_VALUES),
        gcpCloudRunMemory
      )
    )

  if (CLOUD_RUN_REGIONS.indexOf(gcpCloudRunRegion) === -1) {
    return throwLoadInputError(
      invalidEnumArgument(
        "gcp-cloud-run-region",
        Array.from(CLOUD_RUN_REGIONS),
        gcpCloudRunRegion
      )
    )
  }

  const imageName = getRequiredStringParam("image-name")
  const imagePath =
    core.getInput("image-path", { required: false }) || undefined
  const imageSources = getRequiredStringArrayParam("image-sources")
  const imageTagFormat = getOptionalStringParam(
    "image-tag-format",
    "$BRANCH-$SHA-$YYYY.$MM.$DD-$HH.$mm.$SS"
  )
  const imageTagLatest = getOptionalBooleanParam("image-tag-latest", false)
  const imageTagAdditionalTags = getOptionalStringArrayParam(
    "image-tag-additional-tags",
    []
  )

  const gcpSecretsId = getOptionalStringParam(
    "gcp-secrets-manager-secret-id",
    ""
  )
  const gcpSecretKey = getOptionalStringParam(
    "gcp-secrets-manager-secret-env-key",
    ""
  )

  const gcpSecret: InputParams["gcp"]["secrets"][number] | null =
    gcpSecretsId && gcpSecretKey
      ? { key: gcpSecretKey, id: gcpSecretsId }
      : null

  if (ARTIFACT_REGISTRY_REGIONS.indexOf(gcpArtifactRegistryRegion) === -1) {
    return throwLoadInputError(
      invalidEnumArgument(
        "gcp-artifact-registry-region",
        Array.from(ARTIFACT_REGISTRY_REGIONS),
        gcpArtifactRegistryRegion
      )
    )
  }

  const gcpMachineType = getOptionalStringParam(
    "gcp-cloud-build-machine-type",
    "UNSPECIFIED"
  ) as CloudBuildMachineType

  if (CLOUD_BUILD_MACHINE_TYPES.indexOf(gcpMachineType) === -1) {
    return throwLoadInputError(
      invalidEnumArgument(
        "gcp-cloud-build-machine-type",
        Array.from(CLOUD_BUILD_MACHINE_TYPES),
        gcpMachineType
      )
    )
  }

  return {
    gcp: {
      projectId: gcpProjectId,
      serviceAccountKey: gcpServiceAccountKey,
      cloudBuild: {
        machineType: gcpMachineType,
      },
      cloudStorage: {
        bucket: gcpCloudStorageBucket,
      },
      artifactRegistry: {
        region: gcpArtifactRegistryRegion,
        repository: gcpArtifactRegistryRepository,
      },
      secrets: gcpSecret ? [gcpSecret] : [],
      cloudRun: {
        name: gcpCloudRunName,
        region: gcpCloudRunRegion,
        scaling: { min, max },
        port: gcpCloudRunPort,
        resources: {
          cpu: gcpCloudRunCpu,
          memory: gcpCloudRunMemory,
          cpuIdle: gcpCloudRunCpuIdle,
        },
        maxConcurrency: gcpCloudRunMaxConcurrency,
      },
      vpcConnectorName: gcpVPCConnectorName || undefined,
    },
    image: {
      name: imageName,
      sources: imageSources,
      path: imagePath,
      tags: {
        format: imageTagFormat,
        latest: imageTagLatest,
        additionalTags: imageTagAdditionalTags,
      },
    },
  }
}
