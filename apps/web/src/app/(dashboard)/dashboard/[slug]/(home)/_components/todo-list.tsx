"use client";

import type { SubmitEvent } from "react";
import { useState } from "react";
import { Button } from "@repo/ui/components/button";
import { Checkbox } from "@repo/ui/components/checkbox";
import { Input } from "@repo/ui/components/input";
import { Skeleton } from "@repo/ui/components/skeleton";
import { cn } from "cn";
import { PencilIcon, Trash2Icon } from "lucide-react";

import {
  useTodos,
  useTodoWrites,
} from "#/app/(dashboard)/dashboard/[slug]/(home)/_components/use-todos.ts";
import type { Todo } from "#/app/(dashboard)/dashboard/[slug]/(home)/_components/use-todos.ts";

interface TodoRowProps {
  todo: Todo;
}

const TodoRow = ({ todo }: TodoRowProps) => {
  const { pending, rename, toggle, remove } = useTodoWrites(todo);
  const [draft, setDraft] = useState<string | null>(null);

  const handleSaveEdit = async (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (draft !== null && (await rename(draft))) {
      setDraft(null);
    }
  };

  return (
    <li className="border-border bg-background rounded-lg border p-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <span className={cn("flex items-center", draft === null ? "h-lh" : "h-9")}>
            <Checkbox
              checked={todo.completed}
              onCheckedChange={toggle}
              aria-label={todo.completed ? "Mark todo as incomplete" : "Mark todo as complete"}
              disabled={pending !== null}
            />
          </span>
          {draft === null ? (
            <div className="flex flex-col gap-1">
              <span
                className={cn(
                  "text-base font-medium",
                  todo.completed && "text-muted-foreground line-through",
                )}
              >
                {todo.title}
              </span>
              <span className="text-muted-foreground text-xs">
                {todo.completed ? "Completed" : "Pending"}
              </span>
            </div>
          ) : (
            <form
              className="flex flex-col gap-2 sm:flex-row sm:items-center"
              onSubmit={(event) => {
                void handleSaveEdit(event);
              }}
            >
              <Input
                value={draft}
                onChange={(event) => {
                  setDraft(event.target.value);
                }}
                aria-label="Edit todo title"
                disabled={pending === "update"}
              />
              <div className="flex items-center gap-2">
                <Button type="submit" size="sm" loading={pending === "update"}>
                  Save
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setDraft(null);
                  }}
                  disabled={pending === "update"}
                >
                  Cancel
                </Button>
              </div>
            </form>
          )}
        </div>
        {draft === null && (
          <div className="flex items-center gap-1">
            <Button
              type="button"
              size="icon"
              variant="ghost"
              onClick={() => {
                setDraft(todo.title);
              }}
              disabled={pending !== null}
              aria-label={`Edit ${todo.title}`}
            >
              <PencilIcon className="size-4" />
            </Button>
            <Button
              type="button"
              size="icon"
              variant="ghost"
              onClick={remove}
              loading={pending === "delete"}
              aria-label={`Delete ${todo.title}`}
            >
              <Trash2Icon className="size-4" />
            </Button>
          </div>
        )}
      </div>
    </li>
  );
};

export const TodoList = () => {
  const { todos, creating, create } = useTodos();
  const [newTitle, setNewTitle] = useState("");

  const handleCreate = async (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (await create(newTitle)) {
      setNewTitle("");
    }
  };

  return (
    <div className="space-y-6">
      <form
        onSubmit={(event) => {
          void handleCreate(event);
        }}
        className="flex flex-col gap-2 sm:flex-row"
      >
        <Input
          value={newTitle}
          onChange={(event) => {
            setNewTitle(event.target.value);
          }}
          placeholder="Add a new todo"
          aria-label="Todo title"
          disabled={creating}
        />
        <Button type="submit" loading={creating} className="sm:w-auto">
          Add
        </Button>
      </form>
      {todos.length === 0 ? (
        <p className="text-muted-foreground text-sm">
          You haven&apos;t created any todos yet. Add your first one above.
        </p>
      ) : (
        <ul className="space-y-3">
          {todos.map((todo) => (
            <TodoRow key={todo.id} todo={todo} />
          ))}
        </ul>
      )}
    </div>
  );
};

/** Three rows, each the height of a `TodoRow` at rest. */
export const TodoListSkeleton = () => (
  <div className="space-y-6">
    <div className="flex flex-col gap-2 sm:flex-row">
      <Skeleton className="h-9 w-full" />
      <Skeleton className="h-9 shrink-0 sm:w-12" />
    </div>
    <ul className="space-y-3">
      {["a", "b", "c"].map((key) => (
        <li key={key} className="border-border rounded-lg border p-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <span className="flex h-lh items-center">
                <Skeleton className="size-4 rounded" />
              </span>
              <div className="flex flex-col gap-1">
                <Skeleton className="h-6 w-40" />
                <Skeleton className="h-4 w-14" />
              </div>
            </div>
            <div className="flex items-center gap-1">
              {["edit", "delete"].map((action) => (
                <div key={action} className="grid size-9 place-items-center">
                  <Skeleton className="size-4" />
                </div>
              ))}
            </div>
          </div>
        </li>
      ))}
    </ul>
  </div>
);
