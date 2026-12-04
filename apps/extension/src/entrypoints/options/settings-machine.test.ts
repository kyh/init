import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { initialSettingsState, parseAppUrl, settingsReducer } from "./settings-machine.ts";
import type { SettingsEvent, SettingsState } from "./settings-machine.ts";

const run = (state: SettingsState, ...events: SettingsEvent[]) => {
  let next = state;

  for (const event of events) {
    next = settingsReducer(next, event);
  }

  return next;
};

const loaded = run(initialSettingsState, { type: "loaded", url: "http://localhost:3000" });

describe("parseAppUrl", () => {
  test("keeps only the origin of an http(s) URL", () => {
    assert.equal(parseAppUrl("https://app.example.com/dashboard?x=1"), "https://app.example.com");
  });

  test("rejects other protocols and non-URLs", () => {
    assert.throws(() => parseAppUrl("ftp://example.com"), /http:\/\/ or https:\/\//u);
    assert.throws(() => parseAppUrl("not a url"));
  });
});

describe("settingsReducer", () => {
  test("loading settles into editing the saved URL", () => {
    assert.deepEqual(loaded, {
      draft: "http://localhost:3000",
      notice: null,
      saved: "http://localhost:3000",
      status: "editing",
    });
  });

  test("a failed load still lets the user enter a URL, with nothing saved to open", () => {
    const failed = run(initialSettingsState, { type: "loadFailed" });

    assert.equal(failed.status, "editing");
    assert.equal(failed.status === "editing" && failed.saved, null);
  });

  test("a late second load does not overwrite the draft", () => {
    const edited = run(loaded, { draft: "https://a.dev", type: "edit" });

    assert.equal(run(edited, { type: "loaded", url: "http://localhost:3000" }), edited);
  });

  test("saving writes back the normalized URL and reports success", () => {
    const saved = run(
      loaded,
      { draft: "https://a.dev/path", type: "edit" },
      { type: "save" },
      { type: "saved", url: "https://a.dev" },
    );

    assert.deepEqual(saved, {
      draft: "https://a.dev",
      notice: { text: "Settings saved successfully", tone: "success" },
      saved: "https://a.dev",
      status: "editing",
    });
  });

  test("edits while saving are dropped", () => {
    const saving = run(loaded, { type: "save" });

    assert.equal(run(saving, { draft: "x", type: "edit" }), saving);
  });

  test("a failed save keeps the draft and the previous saved URL", () => {
    const failed = run(
      loaded,
      { draft: "ftp://a.dev", type: "edit" },
      { type: "save" },
      { message: "Use an http:// or https:// application URL", type: "saveFailed" },
    );

    assert.deepEqual(failed, {
      draft: "ftp://a.dev",
      notice: { text: "Use an http:// or https:// application URL", tone: "error" },
      saved: "http://localhost:3000",
      status: "editing",
    });
  });

  test("editing clears a stale notice", () => {
    const saved = run(loaded, { type: "save" }, { type: "saved", url: "https://a.dev" });
    const edited = run(saved, { draft: "https://b.dev", type: "edit" });

    assert.equal(edited.status === "editing" && edited.notice, null);
  });
});
