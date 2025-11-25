import * as core from "@actions/core"
import { context } from "@actions/github"
import { parseInput } from "./api/parse-input"
import { CloudAuthenticationHelper } from "./gcp/cloud-authentication-helper"
import { Slack } from "./slack"
import { archive } from "./steps/0-archive"
import { build } from "./steps/1-build"
import { deploy } from "./steps/2-deploy"
import { cleanup } from "./steps/3-cleanup"

const main = async (): Promise<void> => {
  const app = process.env.APPLICATION
  if (!app) return core.setFailed("no APPLICATION provided")

  const environment = process.env.ENVIRONMENT
  if (!environment) return core.setFailed("no ENVIRONMENT provided")

  const slackBotToken = process.env.SLACK_BOT_TOKEN
  if (!slackBotToken) return core.setFailed("no SLACK_BOT_TOKEN provided")

  const slackChannel = process.env.SLACK_DEPLOYMENTS_CHANNEL
  if (!slackChannel) return core.setFailed("no SLACK_CHANNEL provided")

  const slack = Slack({ token: slackBotToken, channel: slackChannel! })
  const githubActionUrl = `https://github.com/${context.repo.owner}/${context.repo.repo}/actions/runs/${context.runId}`
  await slack.post(
    `*[${environment!.toUpperCase()}] ${app} is being deployed :ship:*`,
    `You can follow the status of the deployment on <${githubActionUrl}|Github Actions>`
  )

  const cleanups = cleanup()
  try {
    const input = parseInput()
    const authentication = CloudAuthenticationHelper({
      serviceAccountKey: input.gcp.serviceAccountKey,
    })
    cleanups.add("Authentication", authentication.cleanup)

    const archival = await archive(input, { authFile: authentication.authFile })
    cleanups.add("Archival", archival.cleanup)

    const image = await build(input, {
      archiveFilename: archival.filename,
      authFile: authentication.authFile,
    })

    const deployment = await deploy(input, {
      image: image.withRegistry,
      authFile: authentication.authFile,
    })

    await slack.post(
      `*[${environment.toUpperCase()}] ${app} has been successfully deployed* :rocket: \n` +
        `<${image.uri}|${image.withoutRegistry}> - <${deployment.revisionsUrl}>`
    )
  } catch (e) {
    core.setFailed(e)

    await slack.post(`[${environment?.toUpperCase()}] ${app} failed to deploy`)
  } finally {
    await cleanups.run()
  }
}

main()
