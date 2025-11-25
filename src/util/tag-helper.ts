import { ContextHelper } from "../github/context-helper"

export interface TagInformation {
  allTags: string[]
  primary: string
}

export const TagHelper = (dependencies: { contextHelper: ContextHelper }) => {
  /**
   * Creates the primary branch tag.
   *
   * @param tagFormat The format to use
   */
  const formatTag = (tagFormat: string): string => {
    const githubSha = process.env.GITHUB_SHA!
    const now = new Date()

    /* eslint-disable newline-per-chained-call */
    return tagFormat
      .split("$BRANCH")
      .join(dependencies.contextHelper.normalizedRefName)
      .split("$SHA")
      .join(githubSha.substring(0, 7))
      .split("$YYYY")
      .join(now.getFullYear().toString())
      .split("$MM")
      .join((now.getMonth() + 1).toString().padStart(2, "0"))
      .split("$DD")
      .join(now.getDate().toString().padStart(2, "0"))
      .split("$HH")
      .join(now.getHours().toString().padStart(2, "0"))
      .split("$mm")
      .join(now.getMinutes().toString().padStart(2, "0"))
      .split("$SS")
      .join(now.getSeconds().toString().padStart(2, "0"))
    /* eslint-enable newline-per-chained-call */
  }

  /**
   * Generates a list of tags to use for the image.
   *
   * @param tagFormat The format of the primary branch tag
   * @param includeLatest Whether to append the 'latest' tag
   * @param additionalTags Additional tags to include
   */
  const getTags = (
    tagFormat: string,
    includeLatest: boolean,
    additionalTags: string[]
  ): TagInformation => {
    const tags: string[] = []
    const { normalizedRefName } = dependencies.contextHelper

    switch (dependencies.contextHelper.actionType) {
      case "pr":
      case "commit":
        tags.push(formatTag(tagFormat) + (includeLatest ? `-latest` : ""))
        break
      // Fall-Through
      case "tag":
      case "other":
      default:
        tags.push(normalizedRefName)
        break
    }

    tags.push(...additionalTags.map((t) => formatTag(t)))

    return {
      allTags: tags,
      primary: tags[0],
    }
  }

  return { getTags }
}
