import { useState } from "react";
import { Text, View } from "react-native";

import { Button, IconButton } from "#/components/button.tsx";
import { Checkbox } from "#/components/checkbox.tsx";
import { ConfirmDialog } from "#/components/confirm-dialog.tsx";
import { PencilIcon, Trash2Icon } from "#/components/icon.ts";
import { Input } from "#/components/input.tsx";
import { useTodos, useTodoWrites } from "#/components/use-todos.ts";
import type { Scope } from "#/components/use-scope.ts";
import type { Todo } from "#/components/use-todos.ts";

export const TodoListSkeleton = () => (
  <View className="gap-3">
    <View className="bg-muted h-9 rounded-md" />
    {["a", "b", "c", "d"].map((key) => (
      <View key={key} className="bg-muted h-12 rounded-md" />
    ))}
  </View>
);

const Problem = ({ error }: { readonly error: Error | null }) =>
  error === null ? null : (
    <Text accessibilityRole="alert" className="text-destructive text-sm">
      {error.message}
    </Text>
  );

interface TodoCardProps {
  readonly scope: Scope;
  readonly todo: Todo;
}

const TodoCard = ({ scope, todo }: TodoCardProps) => {
  const { busy, error, remove, update } = useTodoWrites(scope);
  const [deleting, setDeleting] = useState(false);
  const [draft, setDraft] = useState<string | null>(null);

  const stopEditing = () => {
    setDraft(null);
  };

  return (
    <View className="border-border bg-background gap-3 rounded-lg border p-4">
      <View className="flex-row items-start gap-3">
        <Checkbox
          checked={todo.completed}
          disabled={busy}
          label={`Mark ${todo.title} as ${todo.completed ? "incomplete" : "complete"}`}
          onPress={() => {
            update.mutate({ completed: !todo.completed, ...scope, id: todo.id });
          }}
        />
        {draft === null ? (
          <View className="flex-1 gap-1">
            <Text
              className={`text-base font-medium ${todo.completed ? "text-muted-foreground line-through" : "text-foreground"}`}
            >
              {todo.title}
            </Text>
            <Text className="text-muted-foreground text-xs">
              {todo.completed ? "Completed" : "Pending"}
            </Text>
          </View>
        ) : (
          <View className="flex-1 gap-2">
            <Input
              autoFocus
              editable={!busy}
              label="Edit todo title"
              onChangeText={setDraft}
              value={draft}
            />
            <View className="flex-row gap-2">
              <Button
                size="sm"
                disabled={draft.trim() === ""}
                loading={busy}
                onPress={() => {
                  update.mutate(
                    { ...scope, id: todo.id, title: draft.trim() },
                    { onSuccess: stopEditing },
                  );
                }}
              >
                Save
              </Button>
              <Button size="sm" variant="outline" disabled={busy} onPress={stopEditing}>
                Cancel
              </Button>
            </View>
          </View>
        )}
      </View>
      {draft === null ? (
        <View className="flex-row gap-1">
          <IconButton
            disabled={busy}
            label={`Edit ${todo.title}`}
            onPress={() => {
              setDraft(todo.title);
            }}
          >
            <PencilIcon size={16} className="text-foreground" />
          </IconButton>
          <IconButton
            disabled={busy}
            label={`Delete ${todo.title}`}
            onPress={() => {
              setDeleting(true);
            }}
          >
            <Trash2Icon size={16} className="text-foreground" />
          </IconButton>
        </View>
      ) : null}
      <Problem error={error} />
      {deleting ? (
        <ConfirmDialog
          confirmLabel="Delete"
          description="This action cannot be undone."
          onCancel={() => {
            setDeleting(false);
          }}
          onConfirm={() => {
            setDeleting(false);
            remove.mutate({ ...scope, id: todo.id });
          }}
          title={`Delete "${todo.title}"?`}
        />
      ) : null}
    </View>
  );
};

export const TodoList = ({ scope }: { readonly scope: Scope }) => {
  const { create, list } = useTodos(scope);
  const [title, setTitle] = useState("");

  if (list.isPending) {
    return <TodoListSkeleton />;
  }

  if (list.isError) {
    return <Text className="text-destructive text-sm">{list.error.message}</Text>;
  }

  const add = () => {
    const trimmed = title.trim();

    if (trimmed !== "" && !create.isPending) {
      create.mutate(
        { ...scope, title: trimmed },
        {
          onSuccess: () => {
            setTitle("");
          },
        },
      );
    }
  };

  return (
    <View className="gap-6">
      <View className="gap-2">
        <Input
          editable={!create.isPending}
          label="Todo title"
          onChangeText={setTitle}
          onSubmitEditing={add}
          placeholder="Add a new todo"
          returnKeyType="done"
          value={title}
        />
        <Button loading={create.isPending} onPress={add}>
          Add
        </Button>
        <Problem error={create.error} />
      </View>
      {list.data.todos.length === 0 ? (
        <Text className="text-muted-foreground text-sm">
          You haven&apos;t created any todos yet. Add your first one above.
        </Text>
      ) : (
        <View className="gap-3">
          {list.data.todos.map((todo) => (
            <TodoCard key={todo.id} scope={scope} todo={todo} />
          ))}
        </View>
      )}
    </View>
  );
};
