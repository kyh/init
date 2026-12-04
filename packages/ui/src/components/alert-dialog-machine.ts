export interface ConfirmDialogState<Content> {
  open: boolean;
  confirming: boolean;
  /** `null` until the first `open`. */
  content: Content | null;
}

export type ConfirmDialogEvent<Content> =
  | { type: "open"; content: Content }
  | { type: "confirm" }
  | { type: "settle"; ok: boolean }
  | { type: "dismiss" };

/**
 * The global confirm dialog: `open` → `confirm` (runs once; locks both buttons) → `settle` closes on
 * success or stays open for another try. `dismiss` (Cancel, Escape, backdrop) closes unless a
 * confirm is running. `open` replaces the content and drops a running confirm, so its late `settle`
 * cannot close the new dialog. Content stays after closing so the exit animation keeps its text.
 */
export const confirmDialogReducer = <Content>(
  state: ConfirmDialogState<Content>,
  event: ConfirmDialogEvent<Content>,
) => {
  switch (event.type) {
    case "open": {
      return { confirming: false, content: event.content, open: true };
    }

    case "confirm": {
      return state.open && !state.confirming ? { ...state, confirming: true } : state;
    }

    case "settle": {
      return state.confirming ? { ...state, confirming: false, open: !event.ok } : state;
    }

    case "dismiss": {
      return state.open && !state.confirming ? { ...state, open: false } : state;
    }

    default: {
      return event satisfies never;
    }
  }
};
