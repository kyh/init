/** Whether a feature is in the project. Throws for a word that isn't one. */
export type IsOn = (feature: string) => boolean;

interface Style {
  readonly close: string;
  readonly open: string;
}

interface Block {
  readonly expression: string;
  readonly on: boolean;
}

const SLASHES = { close: "", open: "// " };
const HASH = { close: "", open: "# " };
const HTML = { close: " -->", open: "<!-- " };
const JSX = { close: " */}", open: "{/* " };

const STYLES = new Map([
  ["css", { close: " */", open: "/* " }],
  ["example", HASH],
  ["gitignore", HASH],
  ["lock", HASH],
  ["md", HTML],
  ["mdx", JSX],
  ["ts", SLASHES],
  ["tsx", SLASHES],
  ["yaml", HASH],
  ["yml", HASH],
]);

const styleOf = (file: string) => STYLES.get(file.slice(file.lastIndexOf(".") + 1));

const JSX_WRAPPED = /^[ \t]*\{\n(?<mark>[ \t]*\/\/ (?:if|else|end): .*\n)[ \t]*\}\n/gmu;

const isTrue = (expression: string, isOn: IsOn) => {
  const sides = expression
    .split(" or ")
    .map((side) => side.split(" and ").map((word) => isOn(word)));

  return sides.some((side) => side.every(Boolean));
};

const escaped = (text: string) => text.replaceAll(/[$()*+./?[\\\]^{|}]/gu, String.raw`\$&`);

const patternsOf = ({ close, open }: Style) => {
  const [from, to] = [escaped(open), escaped(close)];
  const mark = (word: string) => `${from}${word}: (?<${word}>[a-z][a-z -]*)${to}`;

  return {
    alternative: new RegExp(`^(?<indent>\\s*)${from}else: ?(?<text>.*?)${to}$`, "u"),
    begin: new RegExp(`^\\s*${mark("if")}$`, "u"),
    finish: new RegExp(`^\\s*${mark("end")}$`, "u"),
    inline: new RegExp(`${mark("if")}(?<text>.*?)${from}end: \\k<if>${to}`, "gu"),
    trailing: new RegExp(`\\s*${mark("if")}$`, "u"),
  };
};

const plainLine = (
  line: string,
  { inline, trailing }: ReturnType<typeof patternsOf>,
  isOn: IsOn,
) => {
  const plain = line.replaceAll(inline, (_all, expression: string, inner: string) =>
    isTrue(expression, isOn) ? inner : "",
  );

  const mark = trailing.exec(plain);
  const expression = mark?.groups?.if;

  if (mark === null || expression === undefined) {
    return plain;
  }

  return isTrue(expression, isOn) ? plain.slice(0, mark.index) : undefined;
};

const collector = () => {
  const lines: string[] = [];

  let isAfterCut = false;

  return {
    add: (line: string) => {
      if (line !== "" || lines.at(-1) !== "" || !isAfterCut) {
        lines.push(line);
      }

      isAfterCut &&= line === "";
    },
    cut: () => {
      isAfterCut = true;
    },
    lines,
  };
};

/**
 * `text` as a project gets it: without the lines marked for a feature it doesn't have, and without
 * the marks. `references/features.md` says how to write them. Throws when they don't pair up or
 * name no feature.
 */
export const applyMarks = (file: string, text: string, isOn: IsOn) => {
  const style = styleOf(file);

  if (style === undefined || !text.includes(`${style.open}if: `)) {
    return text;
  }

  const patterns = patternsOf(style);
  const open: Block[] = [];
  const { add, cut, lines } = collector();

  const fail = (problem: string) => {
    throw new Error(`${file}: ${problem}`);
  };

  const isKept = (blocks: readonly Block[]) => blocks.every(({ on }) => on);

  const readMark = (line: string) => {
    const started = patterns.begin.exec(line)?.groups?.if;
    const ended = patterns.finish.exec(line)?.groups?.end;
    const other = patterns.alternative.exec(line)?.groups;

    if (started !== undefined) {
      cut();
      open.push({ expression: started, on: isTrue(started, isOn) });

      return true;
    }

    if (ended !== undefined) {
      if (open.pop()?.expression !== ended) {
        fail(`"${line.trim()}" ends a mark that isn't the one open`);
      }

      return true;
    }

    if (other === undefined) {
      return false;
    }

    const block = open.at(-1) ?? fail(`"${line.trim()}" is outside of any mark`);

    if (!block.on && isKept(open.slice(0, -1))) {
      add(`${other.indent ?? ""}${other.text ?? ""}`);
    }

    return true;
  };

  for (const line of text.replaceAll(JSX_WRAPPED, "$<mark>").split("\n")) {
    if (!isKept(open)) {
      cut();
    }

    if (!readMark(line) && isKept(open)) {
      const plain = plainLine(line, patterns, isOn);

      if (plain !== undefined) {
        add(plain);
      }
    }
  }

  if (open.length > 0) {
    fail(`"if: ${open.map(({ expression }) => expression).join(", ")}" never ends`);
  }

  return lines.join("\n");
};
