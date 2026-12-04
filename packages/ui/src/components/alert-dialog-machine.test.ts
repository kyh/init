import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { alertDialogReducer } from "#/components/alert-dialog-machine.ts";
import type { AlertDialogEvent, AlertDialogMachine } from "#/components/alert-dialog-machine.ts";

const closed: AlertDialogMachine<string> = { content: "", open: false, pending: null };

const run = (state: AlertDialogMachine<string>, ...events: AlertDialogEvent<string>[]) => {
  let next = state;

  for (const event of events) {
    next = alertDialogReducer(next, event);
  }

  return next;
};

const opened = run(closed, { content: "Delete?", type: "open" });

describe("alertDialogReducer", () => {
  test("only one choice runs at a time", () => {
    const acting = run(opened, { choice: "action", type: "start" });

    assert.equal(acting.pending, "action");
    assert.equal(run(acting, { choice: "cancel", type: "start" }), acting);
  });

  test("a closed dialog starts nothing", () => {
    assert.equal(run(closed, { choice: "action", type: "start" }), closed);
  });

  test("a choice that succeeds closes the dialog and keeps its content for the exit animation", () => {
    const done = run(opened, { choice: "action", type: "start" }, { ok: true, type: "finish" });

    assert.deepEqual(done, { content: "Delete?", open: false, pending: null });
  });

  test("a choice that fails leaves the dialog open for another try", () => {
    const failed = run(opened, { choice: "action", type: "start" }, { ok: false, type: "finish" });

    assert.deepEqual(failed, { content: "Delete?", open: true, pending: null });
  });

  test("a new dialog drops the old choice, so its late finish cannot close the new one", () => {
    const replaced = run(
      opened,
      { choice: "action", type: "start" },
      { content: "Remove member?", type: "open" },
    );

    assert.equal(run(replaced, { ok: true, type: "finish" }), replaced);
    assert.equal(replaced.open, true);
  });

  test("close is a no-op when already closed", () => {
    assert.equal(run(closed, { type: "close" }), closed);
  });
});
