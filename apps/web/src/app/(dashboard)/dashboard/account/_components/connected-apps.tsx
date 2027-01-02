"use client";

import { alertDialog } from "@repo/ui/components/alert-dialog";
import { Button } from "@repo/ui/components/button";
import { Skeleton } from "@repo/ui/components/skeleton";
import { toast } from "@repo/ui/components/sonner";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import type { RouterOutputs } from "@repo/contract";

import { formatDateTime } from "#/lib/format.ts";
import { orpc } from "#/orpc/browser.ts";
import { throwPermanentError } from "#/orpc/throw-permanent-error.ts";

type Connection = RouterOutputs["connection"]["list"]["connections"][number];

const useDisconnect = () => {
  const queryClient = useQueryClient();

  return useMutation(
    orpc.connection.revoke.mutationOptions({
      networkMode: "always",
      onError: (error) => toast.error(error.message),
      onSuccess: async () => {
        toast.success("App disconnected");
        await queryClient.invalidateQueries({ queryKey: orpc.connection.key() });
      },
    }),
  );
};

const ConnectedApp = ({ connection }: { connection: Connection }) => {
  const { mutateAsync: disconnect } = useDisconnect();
  const name = connection.name ?? "Unnamed app";

  const connected =
    connection.connectedAt === null ? null : `Connected ${formatDateTime(connection.connectedAt)}`;

  return (
    <li className="flex items-center justify-between gap-4 px-4 py-3">
      <div className="min-w-0">
        <p className="truncate text-sm font-medium">{name}</p>
        {connected === null ? null : <p className="text-muted-foreground text-xs">{connected}</p>}
      </div>
      <Button
        variant="outline"
        size="sm"
        aria-label={`Disconnect ${name}`}
        onClick={() => {
          alertDialog.confirm({
            confirmLabel: "Disconnect",
            description: [
              ...(connected === null ? [] : [`${connected}.`]),
              "It loses access to your account right away. You can connect it again later.",
            ].join(" "),
            onConfirm: async () => {
              await disconnect({ clientId: connection.clientId });
            },
            title: `Disconnect ${name}?`,
          });
        }}
      >
        Disconnect
      </Button>
    </li>
  );
};

export const ConnectedAppsSkeleton = () => <Skeleton className="h-16 w-full" />;

export const ConnectedApps = () => {
  const {
    data: { connections },
  } = throwPermanentError(useSuspenseQuery(orpc.connection.list.queryOptions()));

  if (connections.length === 0) {
    return <p className="text-muted-foreground text-sm/6">No app is connected to your account.</p>;
  }

  return (
    <ul className="divide-border divide-y rounded-md border">
      {connections.map((connection) => (
        <ConnectedApp key={connection.clientId} connection={connection} />
      ))}
    </ul>
  );
};
