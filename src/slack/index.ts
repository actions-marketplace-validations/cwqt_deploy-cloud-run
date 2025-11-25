import * as core from "@actions/core"
import { Block, KnownBlock } from "@slack/web-api"
import { WebClient } from "@slack/web-api/dist/WebClient"

export const Slack = (args: { token: string; channel: string }) => {
  const web = new WebClient(args.token)

  const post = async (...messages: string[]) => {
    for (const message of messages) {
      core.info(message)
    }

    await web.chat
      .postMessage({
        channel: args.channel!,
        text: messages.join(" "),
        unfurl_links: false,
        blocks: messages.map(
          (message) =>
            ({
              type: "section",
              text: {
                type: "mrkdwn",
                text: message,
              },
            } satisfies KnownBlock | Block)
        ),
      })
      /* failing to post to slack should not cause the action to fail */
      .catch()
  }

  return { post }
}

// eslint-disable-next-line @typescript-eslint/no-redeclare
export type Slack = ReturnType<typeof Slack>
