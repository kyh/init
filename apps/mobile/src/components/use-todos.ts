import type { RouterOutputs } from "@repo/contract";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import type { Scope } from "#/components/use-scope.ts";
import { orpc } from "#/utils/api.ts";

export type Todo = RouterOutputs["todo"]["list"]["todos"][number];

const useRefreshTodos = (scope: Scope) => {
  const queryClient = useQueryClient();

  return async () => {
    await queryClient.invalidateQueries({ queryKey: orpc.todo.list.key({ input: scope }) });
  };
};

/** The todos, and adding one. */
export const useTodos = (scope: Scope) => {
  const onSuccess = useRefreshTodos(scope);

  return {
    create: useMutation(orpc.todo.create.mutationOptions({ onSuccess })),
    list: useQuery(orpc.todo.list.queryOptions({ input: scope })),
  };
};

/** The writes to one todo. Each row holds its own, so rows save side by side. */
export const useTodoWrites = (scope: Scope) => {
  const onSuccess = useRefreshTodos(scope);
  const update = useMutation(orpc.todo.update.mutationOptions({ onSuccess }));
  const remove = useMutation(orpc.todo.delete.mutationOptions({ onSuccess }));

  return {
    busy: update.isPending || remove.isPending,
    error: update.error ?? remove.error,
    remove,
    update,
  };
};
