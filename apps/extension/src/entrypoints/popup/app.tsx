import { useEffect, useState } from "react";
import { Button } from "@repo/ui/components/button";
import { Logo } from "@repo/ui/components/logo";
import { Spinner } from "@repo/ui/components/spinner";
import { ExternalLink, Settings } from "lucide-react";

import { apiBaseUrlItem } from "#/lib/storage.ts";

const openOptions = () => {
  void browser.runtime.openOptionsPage();
};

const TAGLINE = "Your AI-native starter kit for building, launching, and scaling applications.";

const App = () => {
  const [appUrl, setAppUrl] = useState<string | null>(null);

  useEffect(() => {
    const load = async () => {
      setAppUrl(await apiBaseUrlItem.getValue());
    };

    void load();

    return apiBaseUrlItem.watch(setAppUrl);
  }, []);

  const openApp = () => {
    if (appUrl === null) {
      return;
    }

    void browser.tabs.create({ url: appUrl });
    window.close();
  };

  if (appUrl === null) {
    return (
      <div className="bg-background flex h-57 w-80 items-center justify-center">
        <Spinner className="text-muted-foreground size-5" />
      </div>
    );
  }

  return (
    <div className="bg-background flex h-57 w-80 flex-col justify-between p-4">
      <div className="flex items-start justify-between">
        <Logo className="size-7" />
        <Button variant="ghost" size="icon-sm" onClick={openOptions} title="Settings">
          <Settings />
        </Button>
      </div>

      <div className="space-y-1">
        <h1 className="font-medium">Init</h1>
        <p className="text-muted-foreground line-clamp-3 text-sm text-pretty">{TAGLINE}</p>
      </div>

      <div className="space-y-2">
        <Button className="w-full" onClick={openApp}>
          <ExternalLink />
          Open Init
        </Button>
        <p className="text-muted-foreground truncate text-center text-xs">{appUrl}</p>
      </div>
    </div>
  );
};

export default App;
