import { alertDialog } from "@repo/ui/components/alert-dialog";
import { toast } from "@repo/ui/components/sonner";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";

import type { RouterOutputs } from "@repo/contract";
import { useScope } from "#/app/(dashboard)/dashboard/[slug]/_components/use-scope.ts";
import { orpc } from "#/orpc/browser.ts";
import { throwPermanentError } from "#/orpc/throw-permanent-error.ts";

export type Todo = RouterOutputs["todo"]["list"]["todos"][number];

const onError = (error: { message: string }) => {
  toast.error(error.message);
};

const titleOrToast = (title: string, emptyMessage: string) => {
  const trimmed = title.trim();

  if (trimmed === "") {
    toast.error(emptyMessage);
  }

  return trimmed;
};

const useRefreshTodos = () => {
  const scope = useScope();
  const queryClient = useQueryClient();

  return async () => {
    await queryClient.invalidateQueries({
      queryKey: orpc.todo.list.key({ input: scope }),
    });
  };
};

/**
 * The todo list, and adding to it. Every write here and in `useTodoWrites` validates,
 * toasts its outcome and refreshes the list; `create` and `rename` resolve `true` once saved so the
 * caller can reset its draft.
 */
export const useTodos = () => {
  const scope = useScope();
  const onSuccess = useRefreshTodos();

  const { data } = throwPermanentError(
    useSuspenseQuery(orpc.todo.list.queryOptions({ input: scope })),
  );

  const createTodo = useMutation(orpc.todo.create.mutationOptions({ onError, onSuccess }));

  const create = async (title: string) => {
    const trimmed = titleOrToast(title, "Please enter a title before adding a todo.");

    if (trimmed === "" || createTodo.isPending) {
      return false;
    }

    try {
      await createTodo.mutateAsync({ ...scope, title: trimmed });
    } catch {
      return false;
    }

    toast.success("Todo created");

    return true;
  };

  return { create, creating: createTodo.isPending, todos: data.todos };
};

/**
 * The writes to one todo. Each row holds its own, so `pending` names the write in flight on that
 * row whatever the others are doing: a mutation shared by the list follows only its latest call.
 */
export const useTodoWrites = (todo: Todo) => {
  const scope = useScope();
  const onSuccess = useRefreshTodos();
  const updateTodo = useMutation(orpc.todo.update.mutationOptions({ onError, onSuccess }));
  const deleteTodo = useMutation(orpc.todo.delete.mutationOptions({ onError, onSuccess }));

  const rename = async (title: string) => {
    const trimmed = titleOrToast(title, "Title is required");

    if (trimmed === "") {
      return false;
    }

    try {
      await updateTodo.mutateAsync({ ...scope, id: todo.id, title: trimmed });
    } catch {
      return false;
    }

    toast.success("Todo updated");

    return true;
  };

  const toggle = () => {
    updateTodo.mutate({ completed: !todo.completed, ...scope, id: todo.id });
  };

  const remove = () => {
    alertDialog.confirm({
      confirmLabel: "Delete",
      description: "This action cannot be undone.",
      onConfirm: async () => {
        await deleteTodo.mutateAsync({ ...scope, id: todo.id });
        toast.success("Todo deleted");
      },
      title: `Delete "${todo.title}"?`,
    });
  };

  const pendingUpdate = updateTodo.isPending ? "update" : null;

  return { pending: deleteTodo.isPending ? "delete" : pendingUpdate, remove, rename, toggle };
};
