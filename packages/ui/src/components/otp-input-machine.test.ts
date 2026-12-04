import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  initialOtpState,
  isReadyToVerify,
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

const filled = run(initialOtpState(""), { type: "input", value: "123456" });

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
  test("a full idle value is ready to verify; a partial one is not", () => {
    assert.equal(isReadyToVerify(filled, 6), true);
    assert.equal(
      isReadyToVerify(run(initialOtpState(""), { type: "input", value: "12" }), 6),
      false,
    );
  });

  test("verifying locks the value until verify settles", () => {
    const verifying = run(filled, { type: "verify", value: "123456" });

    assert.deepEqual(verifying.phase, { status: "verifying" });
    assert.equal(isReadyToVerify(verifying, 6), false);
    assert.equal(run(verifying, { type: "input", value: "12345" }), verifying);
  });

  test("success carries the typed value, or the canonical one verify returned", () => {
    const verifying = run(filled, { type: "verify", value: "123456" });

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
    const failed = run(
      filled,
      { type: "verify", value: "123456" },
      { result: false, type: "settle" },
    );

    assert.deepEqual(failed.phase, { status: "error" });
    assert.equal(run(failed, { type: "input", value: "1" }), failed);

    const cleared = run(failed, { type: "clear" });

    assert.deepEqual(cleared.phase, { status: "idle" });
    assert.equal(cleared.value, "");
    assert.deepEqual(cleared.selection, { end: 0, start: 0 });
  });

  test("a verify for a value that has since changed is ignored", () => {
    const edited = run(filled, { type: "input", value: "123457" });

    assert.equal(run(edited, { type: "verify", value: "123456" }), edited);
  });

  test("a settle that arrives outside verifying is ignored", () => {
    assert.equal(run(filled, { result: true, type: "settle" }), filled);
  });

  test("success is terminal", () => {
    const succeeded = run(
      filled,
      { type: "verify", value: "123456" },
      { result: true, type: "settle" },
    );

    assert.equal(run(succeeded, { type: "clear" }, { type: "verify", value: "123456" }), succeeded);
  });

  test("unchanged selection and focus return the same state, so React skips the render", () => {
    assert.equal(run(filled, { selection: { end: 0, start: 0 }, type: "select" }), filled);
    assert.equal(run(filled, { type: "blur" }), filled);
  });
});

describe("otpCellTone", () => {
  const focused = run(filled, { type: "focus" });

  test("the caret cell is active while focused and idle", () => {
    const atTwo = run(focused, { selection: { end: 2, start: 2 }, type: "select" });

    assert.equal(otpCellTone(atTwo, 2, 6), "active");
    assert.equal(otpCellTone(atTwo, 1, 6), "idle");
  });

  test("a caret past the last cell stays on the last cell", () => {
    const atEnd = run(focused, { selection: { end: 6, start: 6 }, type: "select" });

    assert.equal(otpCellTone(atEnd, 5, 6), "active");
  });

  test("a range selection marks its cells", () => {
    const range = run(focused, { selection: { end: 3, start: 1 }, type: "select" });

    assert.deepEqual(
      [0, 1, 2, 3].map((index) => otpCellTone(range, index, 6)),
      ["idle", "selected", "selected", "idle"],
    );
  });

  test("no caret while verifying; every cell takes the settled tone", () => {
    const verifying = run(focused, { type: "verify", value: "123456" });

    assert.equal(otpCellTone(verifying, 5, 6), "idle");
    assert.equal(otpCellTone(run(verifying, { result: false, type: "settle" }), 0, 6), "error");
  });
});
