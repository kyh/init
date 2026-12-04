"use client";

import { useEffect, useEffectEvent, useReducer, useRef } from "react";
import { motion, MotionConfig, useReducedMotion } from "motion/react";

import { cn } from "cn";

import {
  initialOtpState,
  isReadyToVerify,
  otpCellTone,
  otpReducer,
  sanitizeOtp,
} from "#/components/otp-input-machine.ts";
import type { OtpPhase, OtpValidationType } from "#/components/otp-input-machine.ts";

const EASE_OUT = [0.22, 1, 0.36, 1] as const;

const SHAKE_KEYFRAMES = { x: [0, 6, -6, 4, 0] };

const SHAKE_TRANSITION = {
  duration: 0.28,
  ease: EASE_OUT,
  times: [0, 0.2857, 0.5714, 0.7857, 1],
};

const DROP_S = 0.24;
const STAGGER_S = 0.045;
const FILL_S = 0.055;
const VERIFY_DELAY_MS = 320;
const CHAR_IN_S = 0.14;
const CHAR_IN_Y = 16;
const BOUNCE_S = 0.65;

const OTP_VARS: React.CSSProperties & Record<`--${string}`, string> = {
  "--otp-cell-h": "3rem",
  "--otp-cell-w": "2.5rem",
  "--otp-gap": "0.5rem",
};

type VisualPhase = "idle" | "error" | "success";

const LIVE_MESSAGE: Record<OtpPhase["status"], string> = {
  error: "Wrong code, the field will clear. Try again.",
  idle: "",
  success: "Code verified.",
  verifying: "Checking code.",
};

const visualPhase = (phase: OtpPhase) =>
  phase.status === "error" || phase.status === "success" ? phase.status : "idle";

const CELL_TONE = {
  active: "border-ring bg-input/40 text-foreground ring-3 ring-ring/50",
  error: "border-destructive/50 bg-input/40 text-destructive",
  idle: "border-input bg-input/40 text-foreground",
  selected: "border-input bg-primary/25 text-foreground",
  success: "border-emerald-500/60 bg-emerald-500/10 text-emerald-500",
} satisfies Record<"idle" | "active" | "selected" | VisualPhase, string>;

const glyphMotion = (state: VisualPhase, index: number) =>
  state === "error"
    ? {
        animate: { filter: "blur(2px)", opacity: 0, y: "0.5rem" },
        transition: {
          delay: SHAKE_TRANSITION.duration + index * STAGGER_S,
          duration: DROP_S,
          ease: "easeOut" as const,
        },
      }
    : {
        animate: { filter: "blur(0px)", opacity: 1, y: 0 },
        initial: { opacity: 0.2, y: CHAR_IN_Y },
        transition: { duration: CHAR_IN_S, ease: EASE_OUT },
      };

const rowMotion = (state: VisualPhase) => {
  if (state === "error") {
    return { animate: { ...SHAKE_KEYFRAMES, y: 0 }, transition: SHAKE_TRANSITION };
  }

  if (state === "success") {
    return {
      animate: { x: 0, y: [0, -10, 3, -4, 0] },
      transition: { duration: BOUNCE_S, ease: EASE_OUT, times: [0, 0.25, 0.5, 0.72, 1] },
    };
  }

  return { animate: { x: 0, y: 0 }, transition: SHAKE_TRANSITION };
};

const OTPInput = ({
  length,
  defaultValue = "",
  validationType = "numeric",
  normalizeValue,
  verify,
  onSuccess,
  group = false,
  className,
  ...props
}: Omit<
  React.ComponentProps<"input">,
  | "value"
  | "defaultValue"
  | "onChange"
  | "type"
  | "onFocus"
  | "onBlur"
  | "onSelect"
  | "onMouseDown"
  | "className"
  | "style"
  | "children"
> & {
  length: number;
  defaultValue?: string;
  validationType?: OtpValidationType;
  /** Post-sanitize pass, e.g. uppercasing. Applied to typed, pasted and default values alike. */
  normalizeValue?: (value: string) => string;
  /**
   * Your check — sync or async (hit your API). Return `true` for success,
   * `false` for failure, or a string to pass a canonicalized value to
   * `onSuccess` in place of the typed one.
   */
  verify?: (value: string) => boolean | string | Promise<boolean | string>;
  /** Fires after the success cascade has played. */
  onSuccess?: (value: string) => void;
  /** Split the row in half, like codes read aloud. */
  group?: boolean;
  className?: string;
}) => {
  const sanitize = (raw: string) =>
    sanitizeOtp(raw, { length, normalize: normalizeValue, validationType });

  const [state, dispatch] = useReducer(otpReducer, sanitize(defaultValue), initialOtpState);
  const { value, phase } = state;
  const visual = visualPhase(phase);
  const editable = phase.status === "idle";

  const inputRef = useRef<HTMLInputElement>(null);
  const reducedMotion = useReducedMotion();

  const groupAt = Math.ceil(length / 2);

  const syncSelection = () => {
    const el = inputRef.current;

    if (!el) {
      return;
    }

    dispatch({
      selection: { end: el.selectionEnd ?? 0, start: el.selectionStart ?? 0 },
      type: "select",
    });
  };

  const moveCaretToEnd = () => {
    const el = inputRef.current;
    el?.setSelectionRange(value.length, value.length);
    syncSelection();
  };

  const handleMouseDown = (event: React.MouseEvent) => {
    event.preventDefault();
    inputRef.current?.focus({ preventScroll: true });
    moveCaretToEnd();
  };

  const runVerify = useEffectEvent(async (candidate: string) => {
    try {
      return await Promise.resolve(verify ? verify(candidate) : true);
    } catch {
      return false;
    }
  });

  const errorClearDelay = useEffectEvent(() =>
    reducedMotion === true
      ? 400
      : SHAKE_TRANSITION.duration * 1000 + length * STAGGER_S * 1000 + 260,
  );

  const successDelay = useEffectEvent(() =>
    reducedMotion === true ? 0 : length * FILL_S * 1000 + 500,
  );

  const notifySuccess = useEffectEvent((verified: string) => {
    onSuccess?.(verified);
  });

  const readyToVerify = isReadyToVerify(state, length);

  useEffect(() => {
    const timer = readyToVerify
      ? window.setTimeout(() => {
          dispatch({ type: "verify", value });
        }, VERIFY_DELAY_MS)
      : undefined;

    return () => {
      clearTimeout(timer);
    };
  }, [readyToVerify, value]);

  useEffect(() => {
    let cancelled = false;
    let timer: number | undefined;

    const settle = async (candidate: string) => {
      const result = await runVerify(candidate);

      if (!cancelled) {
        dispatch({ result, type: "settle" });
      }
    };

    if (phase.status === "verifying") {
      void settle(value);
    } else if (phase.status === "error") {
      timer = window.setTimeout(() => {
        dispatch({ type: "clear" });
      }, errorClearDelay());
    } else if (phase.status === "success") {
      const verified = phase.value;
      timer = window.setTimeout(() => {
        notifySuccess(verified);
      }, successDelay());
    }

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [phase, value]);

  return (
    <MotionConfig reducedMotion="user">
      <div
        data-slot="otp-input"
        data-state={phase.status}
        translate="no"
        className={cn("relative flex flex-col items-center", className)}
        style={OTP_VARS}
      >
        <motion.div className="relative flex gap-[var(--otp-gap)]" {...rowMotion(visual)}>
          {Array.from({ length }, (_, index) => {
            const char = value[index];
            const tone = otpCellTone(state, index, length);

            return (
              <div
                key={index}
                className={cn(
                  "flex h-[var(--otp-cell-h)] w-[var(--otp-cell-w)] items-center justify-center overflow-hidden rounded-lg border font-mono text-lg font-medium tabular-nums backdrop-blur-sm",
                  "transition-[border-color,background-color,color,box-shadow] duration-150",
                  group && index === groupAt && "ml-3",
                  CELL_TONE[tone],
                )}
                style={
                  visual === "success"
                    ? { transitionDelay: `${index * FILL_S * 1000}ms` }
                    : undefined
                }
                aria-hidden="true"
              >
                {char !== undefined && char !== "" && (
                  <motion.span key={char} className="inline-block" {...glyphMotion(visual, index)}>
                    {char}
                  </motion.span>
                )}
                {tone === "active" && (char === undefined || char === "") && (
                  <span className="h-5 w-[1.5px] animate-[otp-caret-blink_1.1s_linear_infinite] rounded-[1px] bg-foreground" />
                )}
              </div>
            );
          })}

          <input
            ref={inputRef}
            data-slot="otp-input-control"
            className={cn(
              "absolute inset-0 h-full w-full cursor-text border-0 bg-transparent font-mono text-lg text-transparent outline-none",
              "pl-[calc(var(--otp-cell-w)/2-0.5ch)] [letter-spacing:calc(var(--otp-cell-w)+var(--otp-gap)-1ch)]",
              "selection:bg-transparent [caret-color:transparent]",
            )}
            type="text"
            value={value}
            inputMode={validationType === "numeric" ? "numeric" : "text"}
            autoComplete="one-time-code"
            autoCapitalize={validationType === "alphanumeric" ? "characters" : "off"}
            aria-invalid={phase.status === "error" || undefined}
            aria-busy={phase.status === "verifying" || undefined}
            spellCheck={false}
            autoCorrect="off"
            readOnly={!editable}
            onChange={(event) => {
              dispatch({ type: "input", value: sanitize(event.target.value) });
            }}
            onSelect={syncSelection}
            onMouseDown={handleMouseDown}
            onFocus={() => {
              dispatch({ type: "focus" });
              moveCaretToEnd();
            }}
            onBlur={() => {
              dispatch({ type: "blur" });
            }}
            {...props}
          />
        </motion.div>

        <span className="sr-only" aria-live="polite">
          {LIVE_MESSAGE[phase.status]}
        </span>
      </div>
    </MotionConfig>
  );
};

export { OTPInput };
