import { z } from "zod";

const packageSchema = z.object({ name: z.string() });

const setupSchema = z.strictObject({
  byHand: z
    .array(z.strictObject({ name: z.string(), remove: z.string(), url: z.url() }))
    .default([]),
  github: z
    .string()
    .regex(/^[\w.-]+\/[\w.-]+$/u)
    .optional(),
});

const stackListSchema = z.object({
  stacks: z.array(
    z.object({ branch_context: z.string().nullish(), id: z.string(), project_root: z.string() }),
  ),
});

/** What bootstrapping made: package.json's name, and what setup.json records outside this folder. */
export const readSetup = (packageJson: string, setupJson: string | undefined) => ({
  ...packageSchema.parse(JSON.parse(packageJson)),
  ...setupSchema.parse(JSON.parse(setupJson ?? "{}")),
});

/** Whether GitHub's answer, headers included, shows a login that may not delete repositories. */
export const lacksDeleteScope = (response: string) => {
  const scopes = /^x-oauth-scopes:(?<scopes>.*)$/imu.exec(response)?.groups?.scopes?.trim() ?? "";

  return scopes !== "" && !scopes.split(/,\s*/u).includes("delete_repo");
};

type Setup = ReturnType<typeof readSetup>;

/** The local databases of the checkout at `folder`, from `supabase stack list`: one per branch. */
export const stacksIn = (list: string, folder: string) =>
  stackListSchema
    .parse(JSON.parse(list))
    .stacks.filter(({ project_root }) => project_root === folder)
    .map(({ branch_context, id }) => ({
      branch: branch_context?.replace("refs/heads/", "") ?? "no branch",
      id,
    }));

/** Everything the project is made of outside its code, and what removes each part. */
export const listed = (
  { byHand, github, name }: Setup,
  stacks: ReturnType<typeof stacksIn>,
  folder: string,
) => {
  const deleted = [
    ...(github === undefined
      ? []
      : [
          `  GitHub repository  https://github.com/${github}`,
          "    with its issues and pull requests; GitHub can restore it for 90 days",
        ]),
    ...stacks.map(({ branch }) => `  Local database     ${branch}`),
  ];

  const left = [
    ...byHand.map((item) => `  ${item.name}\n    ${item.url}\n    ${item.remove}`),
    `  This folder, once you no longer need the code\n    rm -rf '${folder}'`,
  ];

  return [
    `\n${name}\n`,
    "This command deletes:",
    ...(deleted.length === 0
      ? ["  nothing: no repository in setup.json, no local database"]
      : deleted),
    "\nOnly you can remove:",
    ...left,
    "",
  ].join("\n");
};
