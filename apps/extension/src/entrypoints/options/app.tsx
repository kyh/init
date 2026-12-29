import { useEffect, useReducer } from "react";
import { Button } from "@repo/ui/components/button";
import { Input } from "@repo/ui/components/input";
import { Label } from "@repo/ui/components/label";
import { Spinner } from "@repo/ui/components/spinner";
import { cn } from "@repo/ui/lib/utils";
import { Save, ExternalLink } from "lucide-react";

import { apiBaseUrlItem } from "#/lib/storage.ts";
import { initialSettingsState, parseAppUrl, settingsReducer } from "./settings-machine.ts";

const App = () => {
  const [state, dispatch] = useReducer(settingsReducer, initialSettingsState);

  useEffect(() => {
    const loadSettings = async () => {
      try {
        dispatch({ type: "loaded", url: await apiBaseUrlItem.getValue() });
      } catch {
        dispatch({ type: "loadFailed" });
      }
    };

    void loadSettings();
  }, []);

  if (state.status === "loading") {
    return (
      <div className="flex min-h-dvh items-center justify-center">
        <Spinner className="text-muted-foreground size-6" />
      </div>
    );
  }

  const { draft, saved } = state;
  const notice = state.status === "editing" ? state.notice : null;
  const saving = state.status === "saving";

  const handleSave = async () => {
    dispatch({ type: "save" });

    try {
      const normalizedUrl = parseAppUrl(draft);
      await apiBaseUrlItem.setValue(normalizedUrl);
      dispatch({ type: "saved", url: normalizedUrl });
    } catch (error) {
      dispatch({
        message: error instanceof Error ? error.message : "Failed to save settings",
        type: "saveFailed",
      });
    }
  };

  const openWebApp = () => {
    if (saved !== null) {
      void browser.tabs.create({ url: saved });
    }
  };

  return (
    <div className="bg-background min-h-dvh p-8">
      <div className="mx-auto max-w-lg">
        <div className="mb-8">
          <h1 className="text-xl font-medium">Init Extension Settings</h1>
          <p className="text-muted-foreground text-sm">
            Configure the URL of your Init application.
          </p>
        </div>

        <div className="space-y-6">
          <div className="space-y-2">
            <Label htmlFor="apiBaseUrl">Application URL</Label>
            <Input
              id="apiBaseUrl"
              type="url"
              value={draft}
              readOnly={saving}
              onChange={(e) => {
                dispatch({ draft: e.target.value, type: "edit" });
              }}
              placeholder="http://localhost:3000"
            />
            <p className="text-muted-foreground text-xs">
              The URL of your Init application. Use http://localhost:3000 for local development or
              your production URL for deployed apps.
            </p>
          </div>

          {notice && (
            <div
              className={cn(
                "rounded-md p-3 text-sm",
                notice.tone === "success"
                  ? "bg-green-50 text-green-800 dark:bg-green-900/20 dark:text-green-400"
                  : "bg-destructive/10 text-destructive",
              )}
            >
              {notice.text}
            </div>
          )}

          <div className="flex gap-2">
            <Button
              onClick={() => {
                void handleSave();
              }}
              loading={saving}
            >
              <Save className="size-4" />
              Save Settings
            </Button>
            <Button variant="outline" onClick={openWebApp} disabled={saved === null}>
              <ExternalLink className="size-4" />
              Open in Tab
            </Button>
          </div>
        </div>

        <div className="mt-12 rounded-lg border p-4">
          <h2 className="font-medium">How it works</h2>
          <p className="text-muted-foreground mt-1 text-sm">
            The extension popup opens your Init application in a new tab. Make sure your application
            is running at the configured URL — it runs as a normal first-party site, so your
            existing session carries over.
          </p>
        </div>
      </div>
    </div>
  );
};

export default App;
