"use client";

import type { SubmitEvent } from "react";
import { useState } from "react";
import { Button } from "@repo/ui/components/button";
import { Checkbox } from "@repo/ui/components/checkbox";
import { Input } from "@repo/ui/components/input";
import { cn } from "cn";
import { PencilIcon, Trash2Icon } from "lucide-react";

import { useTodos } from "#/app/(dashboard)/dashboard/[slug]/(home)/_components/use-todos.ts";
import type { Todo } from "#/app/(dashboard)/dashboard/[slug]/(home)/_components/use-todos.ts";

interface TodoListProps {
  slug: string;
}

export const TodoList = ({ slug }: TodoListProps) => {
  const { todos, creating, create, rename, toggle, remove, pending } = useTodos(slug);
  const [editing, setEditing] = useState<Pick<Todo, "id" | "title"> | null>(null);
  const [newTitle, setNewTitle] = useState("");

  const handleCreate = async (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (await create(newTitle)) {
      setNewTitle("");
    }
  };

  const handleSaveEdit = async () => {
    if (editing && (await rename(editing.id, editing.title))) {
      setEditing(null);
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
          {todos.map((todo) => {
            const isEditing = editing?.id === todo.id;
            const rowPending = pending(todo.id);

            return (
              <li key={todo.id} className="border-border bg-background rounded-lg border p-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-start gap-3">
                    <Checkbox
                      checked={todo.completed}
                      onCheckedChange={() => {
                        toggle(todo);
                      }}
                      aria-label={
                        todo.completed ? "Mark todo as incomplete" : "Mark todo as complete"
                      }
                      disabled={rowPending !== null}
                    />
                    {isEditing ? (
                      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                        <Input
                          value={editing.title}
                          onChange={(event) => {
                            setEditing({ id: todo.id, title: event.target.value });
                          }}
                          aria-label="Edit todo title"
                          disabled={rowPending === "update"}
                        />
                        <div className="flex items-center gap-2">
                          <Button
                            type="button"
                            size="sm"
                            onClick={() => {
                              void handleSaveEdit();
                            }}
                            loading={rowPending === "update"}
                          >
                            Save
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setEditing(null);
                            }}
                            disabled={rowPending === "update"}
                          >
                            Cancel
                          </Button>
                        </div>
                      </div>
                    ) : (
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
                    )}
                  </div>
                  {!isEditing && (
                    <div className="flex items-center gap-1">
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        onClick={() => {
                          setEditing({ id: todo.id, title: todo.title });
                        }}
                        disabled={rowPending !== null}
                        aria-label={`Edit ${todo.title}`}
                      >
                        <PencilIcon className="size-4" />
                      </Button>
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        onClick={() => {
                          remove(todo);
                        }}
                        loading={rowPending === "delete"}
                        aria-label={`Delete ${todo.title}`}
                      >
                        <Trash2Icon className="size-4" />
                      </Button>
                    </div>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
};
