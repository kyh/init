import { useQuery } from "@tanstack/react-query";
import { KeyboardAvoidingView, ScrollView, Text, View } from "react-native";

import { AccountMenu } from "#/components/account-menu.tsx";
import { Logo } from "#/components/logo.tsx";
import { TodoList, TodoListSkeleton } from "#/components/todo-list.tsx";
import { orpc } from "#/utils/api.ts";
import { authClient } from "#/utils/auth.ts";

const Index = () => {
  const { data: session } = authClient.useSession();
  const { data } = useQuery(orpc.organization.list.queryOptions());
  const slug = data?.organizations[0]?.slug;

  return (
    <View className="bg-background p-safe flex-1">
      <View className="h-20 flex-row items-center gap-4 px-5">
        <Logo />
        <Text accessibilityRole="header" className="text-foreground flex-1 text-xl font-medium">
          Todos
        </Text>
        {session === null ? null : <AccountMenu email={session.user.email} />}
      </View>
      <KeyboardAvoidingView behavior="padding" className="flex-1">
        <ScrollView contentContainerClassName="px-5 pb-5" keyboardShouldPersistTaps="handled">
          {slug === undefined ? <TodoListSkeleton /> : <TodoList slug={slug} />}
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
};

export default Index;
