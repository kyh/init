import { useState } from "react";
import { Text, View } from "react-native";

import { Button, IconButton } from "#/components/button.tsx";
import { Checkbox } from "#/components/checkbox.tsx";
import { ConfirmDialog } from "#/components/confirm-dialog.tsx";
import { PencilIcon, Trash2Icon } from "#/components/icon.ts";
import { Input } from "#/components/input.tsx";
import { useTodos } from "#/components/use-todos.ts";
import type { Todo } from "#/components/use-todos.ts";

export const TodoListSkeleton = () => (
  <View className="gap-3">
    <View className="bg-muted h-9 rounded-md" />
    {["a", "b", "c", "d"].map((key) => (
      <View key={key} className="bg-muted h-12 rounded-md" />
    ))}
  </View>
);

interface TodoCardProps {
  readonly busy: boolean;
  readonly onDelete: () => void;
  readonly onRename: (title: string, onSaved: () => void) => void;
  readonly onToggle: () => void;
  readonly todo: Todo;
}

const TodoCard = ({ busy, onDelete, onRename, onToggle, todo }: TodoCardProps) => {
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
          onPress={onToggle}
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
                  onRename(draft.trim(), stopEditing);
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
          <IconButton disabled={busy} label={`Delete ${todo.title}`} onPress={onDelete}>
            <Trash2Icon size={16} className="text-foreground" />
          </IconButton>
        </View>
      ) : null}
    </View>
  );
};

export const TodoList = ({ slug }: { readonly slug: string }) => {
  const { busy, create, error, list, remove, update } = useTodos(slug);
  const [title, setTitle] = useState("");
  const [deleting, setDeleting] = useState<Todo | null>(null);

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
        { slug, title: trimmed },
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
        {error === null ? null : (
          <Text accessibilityRole="alert" className="text-destructive text-sm">
            {error.message}
          </Text>
        )}
      </View>
      {list.data.todos.length === 0 ? (
        <Text className="text-muted-foreground text-sm">
          You haven&apos;t created any todos yet. Add your first one above.
        </Text>
      ) : (
        <View className="gap-3">
          {list.data.todos.map((todo) => (
            <TodoCard
              key={todo.id}
              busy={busy(todo.id)}
              onDelete={() => {
                setDeleting(todo);
              }}
              onRename={(renamed, onSaved) => {
                update.mutate({ id: todo.id, slug, title: renamed }, { onSuccess: onSaved });
              }}
              onToggle={() => {
                update.mutate({ completed: !todo.completed, id: todo.id, slug });
              }}
              todo={todo}
            />
          ))}
        </View>
      )}
      {deleting === null ? null : (
        <ConfirmDialog
          confirmLabel="Delete"
          description="This action cannot be undone."
          onCancel={() => {
            setDeleting(null);
          }}
          onConfirm={() => {
            remove.mutate({ id: deleting.id, slug });
            setDeleting(null);
          }}
          title={`Delete "${deleting.title}"?`}
        />
      )}
    </View>
  );
};
