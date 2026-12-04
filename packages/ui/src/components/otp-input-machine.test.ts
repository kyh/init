import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  initialOtpState,
  isOtpEditable,
  otpCellTone,
  otpReducer,
  sanitizeOtp,
} from "#/components/otp-input-machine.ts";
import type { OtpEvent, OtpState } from "#/components/otp-input-machine.ts";

const run = (state: OtpState, ...events: OtpEvent[]) => {
  let next = state;

  for (const event of events) {
    next = otpReducer(next, event);
  }

  return next;
};

const empty = initialOtpState({ length: 6, value: "" });
const filled = run(empty, { type: "input", value: "123456" });
const verifying = run(filled, { type: "verify", value: "123456" });

describe("sanitizeOtp", () => {
  test("strips non-digits for numeric codes and caps the length", () => {
    assert.equal(sanitizeOtp("12-34 5678", { length: 6, validationType: "numeric" }), "123456");
  });

  test("keeps letters for alphanumeric codes and applies normalize last", () => {
    assert.equal(
      sanitizeOtp("ab-c1", {
        length: 6,
        normalize: (value) => value.toUpperCase(),
        validationType: "alphanumeric",
      }),
      "ABC1",
    );
  });
});

describe("otpReducer", () => {
  test("a complete value is pending verify; a partial one is still idle", () => {
    assert.deepEqual(filled.phase, { status: "pending" });
    assert.deepEqual(run(empty, { type: "input", value: "12" }).phase, { status: "idle" });
  });

  test("a complete default value starts pending", () => {
    assert.deepEqual(initialOtpState({ length: 4, value: "1234" }).phase, { status: "pending" });
  });

  test("editing during the debounce restarts it, or drops back to idle", () => {
    const retyped = run(filled, { type: "input", value: "123457" });

    assert.deepEqual(retyped.phase, { status: "pending" });
    assert.notEqual(retyped.phase, filled.phase);
    assert.deepEqual(run(filled, { type: "input", value: "12345" }).phase, { status: "idle" });
  });

  test("a verify for a value that has since changed is ignored", () => {
    const retyped = run(filled, { type: "input", value: "123457" });

    assert.equal(run(retyped, { type: "verify", value: "123456" }), retyped);
  });

  test("verifying locks the value until verify settles", () => {
    assert.deepEqual(verifying.phase, { status: "verifying" });
    assert.equal(isOtpEditable(verifying), false);
    assert.equal(run(verifying, { type: "input", value: "12345" }), verifying);
  });

  test("success carries the typed value, or the canonical one verify returned", () => {
    assert.deepEqual(run(verifying, { result: true, type: "settle" }).phase, {
      status: "success",
      value: "123456",
    });
    assert.deepEqual(run(verifying, { result: "ABC123", type: "settle" }).phase, {
      status: "success",
      value: "ABC123",
    });
  });

  test("failure shows the error, then clear empties the field back to idle", () => {
    const failed = run(verifying, { result: false, type: "settle" });

    assert.deepEqual(failed.phase, { status: "error" });
    assert.equal(run(failed, { type: "input", value: "1" }), failed);

    const cleared = run(failed, { type: "clear" });

    assert.deepEqual(cleared.phase, { status: "idle" });
    assert.equal(cleared.value, "");
    assert.deepEqual(cleared.selection, { end: 0, start: 0 });
  });

  test("a settle that arrives outside verifying is ignored", () => {
    assert.equal(run(filled, { result: true, type: "settle" }), filled);
  });

  test("success is terminal", () => {
    const succeeded = run(verifying, { result: true, type: "settle" });

    assert.equal(run(succeeded, { type: "clear" }, { type: "input", value: "1" }), succeeded);
  });

  test("unchanged selection and focus return the same state, so React skips the render", () => {
    assert.equal(run(filled, { selection: { end: 0, start: 0 }, type: "select" }), filled);
    assert.equal(run(filled, { type: "blur" }), filled);
  });
});

describe("otpCellTone", () => {
  const focused = run(filled, { type: "focus" });

  test("the caret cell is active while focused and editable", () => {
    const atTwo = run(focused, { selection: { end: 2, start: 2 }, type: "select" });

    assert.equal(otpCellTone(atTwo, 2), "active");
    assert.equal(otpCellTone(atTwo, 1), "idle");
  });

  test("a caret past the last cell stays on the last cell", () => {
    const atEnd = run(focused, { selection: { end: 6, start: 6 }, type: "select" });

    assert.equal(otpCellTone(atEnd, 5), "active");
  });

  test("a range selection marks its cells", () => {
    const range = run(focused, { selection: { end: 3, start: 1 }, type: "select" });

    assert.deepEqual(
      [0, 1, 2, 3].map((index) => otpCellTone(range, index)),
      ["idle", "selected", "selected", "idle"],
    );
  });

  test("no caret while verifying; every cell takes the settled tone", () => {
    const checking = run(focused, { type: "verify", value: "123456" });

    assert.equal(otpCellTone(checking, 5), "idle");
    assert.equal(otpCellTone(run(checking, { result: false, type: "settle" }), 0), "error");
  });
});
