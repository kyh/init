type Notice = { tone: "success" | "error"; text: string } | null;

export type SettingsState =
  | { status: "loading" }
  | { status: "editing"; saved: string | null; draft: string; notice: Notice }
  | { status: "saving"; saved: string | null; draft: string };

export type SettingsEvent =
  | { type: "loaded"; url: string }
  | { type: "loadFailed" }
  | { type: "edit"; draft: string }
  | { type: "save" }
  | { type: "saved"; url: string }
  | { type: "saveFailed"; message: string };

export const initialSettingsState: SettingsState = { status: "loading" };

/** Accepts an http(s) URL and returns its origin; throws with a message the form can show. */
export const parseAppUrl = (value: string) => {
  const url = new URL(value);

  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new Error("Use an http:// or https:// application URL");
  }

  return url.origin;
};

/**
 * The options page: `loading` → `editing` (draft vs the saved URL, with the last notice) ⇄ `saving`.
 * Editing clears a stale notice; edits while saving are dropped, since the save writes back the
 * normalized URL. Events that don't apply to the current status return the state unchanged.
 */
export const settingsReducer: (state: SettingsState, event: SettingsEvent) => SettingsState = (
  state,
  event,
) => {
  switch (event.type) {
    case "loaded": {
      return state.status === "loading"
        ? { draft: event.url, notice: null, saved: event.url, status: "editing" }
        : state;
    }

    case "loadFailed": {
      return state.status === "loading"
        ? {
            draft: "",
            notice: { text: "Failed to load settings", tone: "error" },
            saved: null,
            status: "editing",
          }
        : state;
    }

    case "edit": {
      return state.status === "editing" ? { ...state, draft: event.draft, notice: null } : state;
    }

    case "save": {
      return state.status === "editing"
        ? { draft: state.draft, saved: state.saved, status: "saving" }
        : state;
    }

    case "saved": {
      return state.status === "saving"
        ? {
            draft: event.url,
            notice: { text: "Settings saved successfully", tone: "success" },
            saved: event.url,
            status: "editing",
          }
        : state;
    }

    case "saveFailed": {
      return state.status === "saving"
        ? {
            draft: state.draft,
            notice: { text: event.message, tone: "error" },
            saved: state.saved,
            status: "editing",
          }
        : state;
    }

    default: {
      return event satisfies never;
    }
  }
};
