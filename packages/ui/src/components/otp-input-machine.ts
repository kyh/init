export type OtpValidationType = "numeric" | "alphanumeric";

export type OtpPhase =
  | { status: "idle" }
  | { status: "verifying" }
  | { status: "error" }
  | { status: "success"; value: string };

interface OtpSelection {
  start: number;
  end: number;
}

export interface OtpState {
  value: string;
  selection: OtpSelection;
  focused: boolean;
  phase: OtpPhase;
}

export type OtpEvent =
  | { type: "input"; value: string }
  | { type: "select"; selection: OtpSelection }
  | { type: "focus" }
  | { type: "blur" }
  | { type: "verify"; value: string }
  | { type: "settle"; result: boolean | string }
  | { type: "clear" };

const SANITIZE = {
  alphanumeric: /[^a-zA-Z0-9]/gu,
  numeric: /[^0-9]/gu,
} satisfies Record<OtpValidationType, RegExp>;

const EMPTY_SELECTION: OtpSelection = { end: 0, start: 0 };

/** Strips what `validationType` disallows, caps at `length`, then applies `normalize`. */
export const sanitizeOtp = (
  raw: string,
  options: {
    length: number;
    validationType: OtpValidationType;
    normalize?: (value: string) => string;
  },
) => {
  const stripped = raw.replace(SANITIZE[options.validationType], "").slice(0, options.length);

  return options.normalize ? options.normalize(stripped) : stripped;
};

export const initialOtpState = (value: string) =>
  ({
    focused: false,
    phase: { status: "idle" },
    selection: EMPTY_SELECTION,
    value,
  }) satisfies OtpState;

/**
 * The OTP field's lifecycle: `idle` (editable) → `verifying` (read-only while `verify` runs) →
 * `success` (terminal; carries the value handed to `onSuccess`) or `error` → `clear` → `idle`.
 * Events that don't apply to the current phase return the state unchanged.
 */
export const otpReducer: (state: OtpState, event: OtpEvent) => OtpState = (state, event) => {
  switch (event.type) {
    case "input": {
      return state.phase.status === "idle" && event.value !== state.value
        ? { ...state, value: event.value }
        : state;
    }

    case "select": {
      const { start, end } = event.selection;

      return state.selection.start === start && state.selection.end === end
        ? state
        : { ...state, selection: event.selection };
    }

    case "focus": {
      return state.focused ? state : { ...state, focused: true };
    }

    case "blur": {
      return state.focused ? { ...state, focused: false } : state;
    }

    case "verify": {
      return state.phase.status === "idle" && event.value === state.value
        ? { ...state, phase: { status: "verifying" } }
        : state;
    }

    case "settle": {
      if (state.phase.status !== "verifying") {
        return state;
      }

      if (event.result === false) {
        return { ...state, phase: { status: "error" } };
      }

      return {
        ...state,
        phase: { status: "success", value: event.result === true ? state.value : event.result },
      };
    }

    case "clear": {
      return state.phase.status === "error"
        ? { ...state, phase: { status: "idle" }, selection: EMPTY_SELECTION, value: "" }
        : state;
    }

    default: {
      return event satisfies never;
    }
  }
};

/** Whether the debounce before `verify` should be running. */
export const isReadyToVerify = (state: OtpState, length: number) =>
  state.phase.status === "idle" && state.value.length === length;

/** How cell `index` looks: the phase's tone once verifying settles, else caret and selection. */
export const otpCellTone = (state: OtpState, index: number, length: number) => {
  const { phase, selection, focused } = state;

  if (phase.status === "error" || phase.status === "success") {
    return phase.status;
  }

  if (!focused || phase.status !== "idle") {
    return "idle";
  }

  if (selection.start === selection.end) {
    return Math.min(selection.start, length - 1) === index ? "active" : "idle";
  }

  return index >= selection.start && index < selection.end ? "selected" : "idle";
};
