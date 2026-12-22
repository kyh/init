import type { RouterOutputs } from "@repo/contract";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { orpc } from "#/utils/api.ts";

export type Todo = RouterOutputs["todo"]["list"]["todos"][number];

/** An organization's todos and every write to it; `busy(id)` is true while that row is saving. */
export const useTodos = (slug: string) => {
  const queryClient = useQueryClient();
  const list = useQuery(orpc.todo.list.queryOptions({ input: { slug } }));

  const onSuccess = async () => {
    await queryClient.invalidateQueries({ queryKey: orpc.todo.list.key({ input: { slug } }) });
  };

  const create = useMutation(orpc.todo.create.mutationOptions({ onSuccess }));
  const update = useMutation(orpc.todo.update.mutationOptions({ onSuccess }));
  const remove = useMutation(orpc.todo.delete.mutationOptions({ onSuccess }));

  return {
    busy: (id: string) =>
      (update.isPending && update.variables.id === id) ||
      (remove.isPending && remove.variables.id === id),
    create,
    error: create.error ?? update.error ?? remove.error,
    list,
    remove,
    update,
  };
};
