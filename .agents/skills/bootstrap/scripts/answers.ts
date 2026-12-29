import { z } from "zod";

const APPS = ["mobile", "desktop", "extension", "cli"] as const;

const yesNo = z
  .enum(["yes", "y", "no", "n"], "Answer yes or no")
  .transform((answer) => answer.startsWith("y"));

const listOf = (text: string) =>
  text === "none"
    ? []
    : text
        .split(",")
        .map((item) => item.trim())
        .filter((item) => item !== "");

const FIELDS = {
  about: z.string().min(1, "Say what it does, in one sentence"),
  apps: z
    .string()
    .transform(listOf)
    .pipe(z.array(z.enum(APPS, `Pick from ${APPS.join(", ")}, or none`))),
  billing: yesNo,
  docs: z.enum(["yes", "no", "init"], "Answer yes, no or init"),
  github: z
    .string()
    .regex(/^(?:none|[a-z\d][\w-]*\/[\w.-]+)$/iu, "Write it as owner/name, or answer none")
    .transform((repo) => (repo === "none" ? undefined : repo)),
  legal: yesNo,
  marketing: yesNo,
  mcp: yesNo,
  name: z
    .string()
    .regex(
      /^[a-z][a-z\d]*(?:-[a-z\d]+)*$/u,
      "Use lowercase letters, digits and single dashes, starting with a letter",
    )
    .refine((name) => name !== "init", "init is the name of the boilerplate"),
  tenancy: z.enum(["single", "multi"], "Answer single or multi"),
  visibility: z.enum(["private", "public"], "Answer private or public"),
};

const answersSchema = z.object(FIELDS);

export type Answers = z.infer<typeof answersSchema>;

type Flag = keyof typeof FIELDS;

/** The answers as typed, by flag: what a rerun reads back. */
export type Given = Readonly<Partial<Record<Flag, string>>>;

export const givenSchema = z.partialRecord(z.enum(Object.keys(FIELDS)), z.string());

export interface Question {
  readonly flag: Flag;
  /** What the answer decides, for the prompt and for --help. */
  readonly ask: string;
  /** What Enter means at the prompt. */
  readonly suggest?: string;
  /** Taken without asking when the flag is left out. */
  readonly otherwise?: string;
}

export const QUESTIONS: readonly Question[] = [
  { ask: "Name, as in my-app", flag: "name" },
  { ask: "What does it do, and for whom? One sentence", flag: "about" },
  {
    ask: "Tenancy: single (each person has their own data) or multi (people share it in organizations). Going from single to multi later is a rewrite",
    flag: "tenancy",
    suggest: "single",
  },
  {
    ask: `Apps besides web: ${APPS.join(", ")}, comma-separated, or none`,
    flag: "apps",
    suggest: "none",
  },
  {
    ask: "Billing: Stripe subscriptions, with a plan page. yes or no",
    flag: "billing",
    suggest: "no",
  },
  {
    ask: "Marketing site: home page, waitlist, about, contact. yes or no",
    flag: "marketing",
    suggest: "yes",
  },
  {
    ask: "MCP server: Claude, ChatGPT and other AI apps can sign a person in and use the app for them. yes or no",
    flag: "mcp",
    suggest: "yes",
  },
  {
    ask: "Docs site at /docs: yes (one empty page to start from), init (init's own pages as a base, multi only) or no",
    flag: "docs",
    suggest: "yes",
  },
  {
    ask: "Legal pages: terms and a privacy policy to rewrite as yours, linked from sign-in. yes or no",
    flag: "legal",
    suggest: "yes",
  },
  {
    ask: "GitHub repository to create, as owner/name, or none. Private, unless --visibility says public",
    flag: "github",
  },
  { ask: "Repository visibility: private or public", flag: "visibility", otherwise: "private" },
];

/** Why `text` can't answer `flag`, or undefined when it can. */
export const problemWith = (flag: Flag, text: string) => {
  const result = FIELDS[flag].safeParse(text);

  return result.success ? undefined : (result.error.issues[0]?.message ?? "Not a valid answer");
};

/** The questions `given` leaves open: those with no answer to fall back on. */
export const openQuestions = (given: Given) =>
  QUESTIONS.filter(({ flag, otherwise }) => given[flag] === undefined && otherwise === undefined);

/** Every answer, parsed. Call it once no question is open and none has a problem. */
export const answersFrom = (given: Given) => {
  const fallbacks = QUESTIONS.flatMap(({ flag, otherwise }) =>
    otherwise === undefined ? [] : [[flag, otherwise] as const],
  );

  return answersSchema.parse({ ...Object.fromEntries(fallbacks), ...given });
};

/** The words for trim.ts: everything init has that `answers` turned down. */
export const unwanted = ({ apps, billing, docs, legal, marketing, mcp }: Answers) => [
  ...APPS.filter((app) => !apps.includes(app)),
  ...(billing ? [] : ["billing"]),
  ...(marketing ? [] : ["marketing"]),
  ...(mcp ? [] : ["mcp"]),
  ...(legal ? [] : ["legal"]),
  ...(docs === "init" ? [] : ["docs"]),
  ...(docs === "no" ? ["docs-site"] : []),
];
