export type OtpValidationType = "numeric" | "alphanumeric";

export type OtpPhase =
  | { status: "idle" }
  | { status: "pending" }
  | { status: "verifying" }
  | { status: "error" }
  | { status: "success"; value: string };

interface OtpSelection {
  start: number;
  end: number;
}

export interface OtpState {
  length: number;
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

const typing = (value: string, length: number) =>
  value.length === length ? { status: "pending" as const } : { status: "idle" as const };

export const initialOtpState = ({ length, value }: { length: number; value: string }) =>
  ({
    focused: false,
    length,
    phase: typing(value, length),
    selection: EMPTY_SELECTION,
    value,
  }) satisfies OtpState;

/** Whether the field takes input: while typing (`idle`) and during the debounce (`pending`). */
export const isOtpEditable = (state: OtpState) =>
  state.phase.status === "idle" || state.phase.status === "pending";

/**
 * The OTP field's lifecycle. Typing is `idle`; a complete value is `pending` (the debounce, still
 * editable, restarted by each edit) → `verify` → `verifying` (read-only while `verify` runs) →
 * `success` (terminal; carries the value handed to `onSuccess`) or `error` → `clear` → empty `idle`.
 * Events that don't apply to the current phase return the state unchanged.
 */
export const otpReducer: (state: OtpState, event: OtpEvent) => OtpState = (state, event) => {
  switch (event.type) {
    case "input": {
      return isOtpEditable(state) && event.value !== state.value
        ? { ...state, phase: typing(event.value, state.length), value: event.value }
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
      return state.phase.status === "pending" && event.value === state.value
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

/** How cell `index` looks: the settled tone after `verify`, else caret and selection while editable. */
export const otpCellTone = (state: OtpState, index: number) => {
  const { phase, selection, focused, length } = state;

  if (phase.status === "error" || phase.status === "success") {
    return phase.status;
  }

  if (!focused || !isOtpEditable(state)) {
    return "idle";
  }

  if (selection.start === selection.end) {
    return Math.min(selection.start, length - 1) === index ? "active" : "idle";
  }

  return index >= selection.start && index < selection.end ? "selected" : "idle";
};
