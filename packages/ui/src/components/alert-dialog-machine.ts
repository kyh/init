export type AlertDialogChoice = "action" | "cancel";

export interface AlertDialogMachine<Content> {
  open: boolean;
  pending: AlertDialogChoice | null;
  content: Content;
}

export type AlertDialogEvent<Content> =
  | { type: "open"; content: Content }
  | { type: "start"; choice: AlertDialogChoice }
  | { type: "finish"; ok: boolean }
  | { type: "close" };

/**
 * The global alert dialog: `closed` → `open` → `start` (one choice in flight, the other locked) →
 * `finish` closes on success or stays open for another try on failure. `open` replaces the content and
 * drops any choice still in flight, so its late `finish` cannot close the new dialog. Content stays
 * after closing so the exit animation keeps its text.
 */
export const alertDialogReducer = <Content>(
  state: AlertDialogMachine<Content>,
  event: AlertDialogEvent<Content>,
) => {
  switch (event.type) {
    case "open": {
      return { content: event.content, open: true, pending: null };
    }

    case "start": {
      return state.open && state.pending === null ? { ...state, pending: event.choice } : state;
    }

    case "finish": {
      if (state.pending === null) {
        return state;
      }

      return { ...state, open: state.open && !event.ok, pending: null };
    }

    case "close": {
      return state.open || state.pending !== null
        ? { ...state, open: false, pending: null }
        : state;
    }

    default: {
      return event satisfies never;
    }
  }
};
