import { ActivityIndicator, Pressable, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { skipToken, useMutation, useQuery } from "@tanstack/react-query";
import { Stack } from "expo-router";
import { authFailureOf } from "@repo/permissions/auth-failure";

import { authClient } from "#/utils/auth.ts";
import { orpc } from "#/utils/api.ts";

const Todos = () => {
  const { data: organizations } = authClient.useListOrganizations();
  const slug = organizations?.[0]?.slug;

  const todos = useQuery(
    orpc.todo.list.queryOptions({ input: slug === undefined ? skipToken : { slug } }),
  );

  if (slug === undefined || todos.isPending) {
    return <ActivityIndicator className="pt-4" />;
  }

  if (todos.error) {
    return <Text className="text-destructive pt-4 text-center">{todos.error.message}</Text>;
  }

  return (
    <View className="pt-4">
      {todos.data.todos.length === 0 ? (
        <Text className="text-muted-foreground text-center">No todos yet</Text>
      ) : (
        todos.data.todos.map((todo) => (
          <Text key={todo.id} className="text-foreground py-1">
            {todo.completed ? "☑" : "☐"} {todo.title}
          </Text>
        ))
      )}
    </View>
  );
};

const useAuthToggle = (signedIn: boolean) =>
  useMutation({
    mutationFn: async () =>
      signedIn
        ? await authClient.signOut()
        : await authClient.signIn.social({ callbackURL: "/", provider: "github" }),
  });

const MobileAuth = () => {
  const { data: session } = authClient.useSession();
  const toggle = useAuthToggle(session !== null);

  return (
    <>
      <Text className="text-foreground pb-2 text-center text-xl font-semibold">
        {session?.user.name === undefined || session.user.name === ""
          ? "Not logged in"
          : `Hello, ${session.user.name}`}
      </Text>
      <Pressable
        onPress={() => {
          toggle.mutate();
        }}
        disabled={toggle.isPending}
        className="bg-primary flex items-center rounded-sm p-2"
      >
        <Text className="text-primary-foreground">
          {session ? "Sign Out" : "Sign In With Github"}
        </Text>
      </Pressable>
      {toggle.isError ? (
        <Text className="text-destructive pt-2 text-center">
          {authFailureOf(toggle.error).message}
        </Text>
      ) : null}

      {session ? <Todos /> : null}
    </>
  );
};

const Index = () => (
  <SafeAreaView className="bg-background">
    <Stack.Screen options={{ title: "Home Page" }} />
    <View className="bg-background h-full w-full p-4">
      <Text className="text-foreground pb-2 text-center text-5xl font-bold">
        <Text className="text-primary">Init</Text>
      </Text>
      <MobileAuth />
    </View>
  </SafeAreaView>
);

export default Index;
