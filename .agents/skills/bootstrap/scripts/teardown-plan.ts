import { z } from "zod";

const stackListSchema = z.object({
  stacks: z.array(
    z.object({ branch_context: z.string().nullish(), id: z.string(), project_root: z.string() }),
  ),
});

/** What a trial of `pnpm bootstrap` left behind: `github` only when the script made it. */
interface Trial {
  readonly folder: string;
  readonly github: string | undefined;
  readonly name: string;
}

/** Whether the login behind GitHub's answer, headers included, may delete repositories. */
export const deleteScope = (response: string) => {
  const scopes = /^x-oauth-scopes:(?<scopes>.*)$/imu.exec(response)?.groups?.scopes?.trim() ?? "";

  if (scopes === "") {
    return "unknown";
  }

  return scopes.split(/,\s*/u).includes("delete_repo") ? "granted" : "missing";
};

/** The local databases of the checkout at `folder`, from `supabase stack list`: one per branch. */
export const stacksIn = (list: string, folder: string) =>
  stackListSchema
    .parse(JSON.parse(list))
    .stacks.filter(({ project_root }) => project_root === folder)
    .map(({ branch_context, id }) => ({
      branch: branch_context?.replace("refs/heads/", "") ?? "no branch",
      id,
    }));

/** Everything the trial made, and what removes each part. */
export const listed = (
  { folder, github, name }: Trial,
  stacks: ReturnType<typeof stacksIn>,
  unpushed: boolean,
) =>
  [
    `\n${name}\n`,
    "This command deletes:",
    ...(github === undefined
      ? []
      : [
          `  GitHub repository  https://github.com/${github}`,
          "    with its issues and pull requests; GitHub can restore it for 90 days",
        ]),
    ...stacks.map(({ branch }) => `  Local database     ${branch}`),
    `  Folder             ${folder}`,
    ...(unpushed ? ["    which has work that is on no remote"] : []),
    "\nOnly you can remove, if the trial got that far:",
    "  Its Claude project       https://claude.ai/code/projects/browse: Delete, in its menu",
    "  Its cloud environment    https://claude.ai/code: Archive environment, in its settings",
    "  Its cloud sessions       https://claude.ai/code: Delete, in the list",
    "",
  ].join("\n");
