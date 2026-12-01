import assert from "node:assert/strict";
import { test } from "node:test";

import { orpc } from "./browser.ts";

test("the browser link refuses to run on the server instead of fetching the app over HTTP", async () => {
  await assert.rejects(orpc.todo.list.call({ slug: "acme" }), /prefetch this query in the page/u);
});
