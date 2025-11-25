import * as core from "@actions/core"
import { normalize } from "../util/util"

export type ActionType = "commit" | "tag" | "pr" | "other"

export const ContextHelper = () => {
  const inferContextFromGithubRef = (
    githubRef: string
  ): {
    refName: string
    actionType: ActionType
  } => {
    if (githubRef.startsWith("refs/pull/")) {
      return {
        refName: process.env.GITHUB_HEAD_REF!,
        actionType: "pr",
      }
    }
    if (githubRef.startsWith("refs/heads/")) {
      return {
        refName: githubRef.substring(11),
        actionType: "commit",
      }
    }
    if (githubRef.startsWith("refs/tags/")) {
      return {
        refName: githubRef.substring(10),
        actionType: "tag",
      }
    }
    core.warning(`WARNING: Unrecognized GITHUB_REF found: ${githubRef}.`)
    return {
      refName: githubRef,
      actionType: "other",
    }
  }

  const {
    // The action type that caused this action to run.
    actionType,
    // The unchanged ref name (tag or branch name usually).
    refName,
  } = inferContextFromGithubRef(process.env.GITHUB_REF!)

  // Returns the normalized ref name (tag or branch name usually).
  const normalizedRefName = normalize(refName)

  return { actionType, normalizedRefName, refName }
}

// eslint-disable-next-line @typescript-eslint/no-redeclare
export type ContextHelper = ReturnType<typeof ContextHelper>
