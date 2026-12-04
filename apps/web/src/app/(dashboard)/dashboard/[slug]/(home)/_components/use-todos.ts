import { alertDialog } from "@repo/ui/components/alert-dialog";
import { toast } from "@repo/ui/components/sonner";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";

import type { RouterOutputs } from "@repo/contract";
import { orpc } from "#/orpc/browser.ts";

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

/**
 * An organization's todo list and every write to it. Each write validates, toasts its outcome and
 * refreshes the list; `create` and `rename` resolve `true` once saved so the caller can reset its
 * draft. `pending(id)` names the write in flight on that row, so one row's request never locks
 * the others.
 */
export const useTodos = (slug: string) => {
  const queryClient = useQueryClient();
  const { data } = useSuspenseQuery(orpc.todo.list.queryOptions({ input: { slug } }));

  const onSuccess = async () => {
    await queryClient.invalidateQueries({ queryKey: orpc.todo.list.key({ input: { slug } }) });
  };

  const createTodo = useMutation(orpc.todo.create.mutationOptions({ onError, onSuccess }));
  const updateTodo = useMutation(orpc.todo.update.mutationOptions({ onError, onSuccess }));
  const deleteTodo = useMutation(orpc.todo.delete.mutationOptions({ onError, onSuccess }));

  const create = async (title: string) => {
    const trimmed = titleOrToast(title, "Please enter a title before adding a todo.");

    if (trimmed === "" || createTodo.isPending) {
      return false;
    }

    try {
      await createTodo.mutateAsync({ slug, title: trimmed });
    } catch {
      return false;
    }

    toast.success("Todo created");

    return true;
  };

  const rename = async (id: string, title: string) => {
    const trimmed = titleOrToast(title, "Title is required");

    if (trimmed === "") {
      return false;
    }

    try {
      await updateTodo.mutateAsync({ id, slug, title: trimmed });
    } catch {
      return false;
    }

    toast.success("Todo updated");

    return true;
  };

  const toggle = (todo: Todo) => {
    updateTodo.mutate({ completed: !todo.completed, id: todo.id, slug });
  };

  const remove = (todo: Todo) => {
    alertDialog.confirm({
      confirmLabel: "Delete",
      description: "This action cannot be undone.",
      onConfirm: async () => {
        await deleteTodo.mutateAsync({ id: todo.id, slug });
        toast.success("Todo deleted");
      },
      title: `Delete "${todo.title}"?`,
    });
  };

  const pending = (id: string) => {
    if (deleteTodo.isPending && deleteTodo.variables.id === id) {
      return "delete";
    }

    return updateTodo.isPending && updateTodo.variables.id === id ? "update" : null;
  };

  return {
    create,
    creating: createTodo.isPending,
    pending,
    remove,
    rename,
    todos: data.todos,
    toggle,
  };
};
