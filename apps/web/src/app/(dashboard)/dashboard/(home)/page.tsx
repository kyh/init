import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getSession } from "#/lib/auth-server.ts";

import { PageHeader } from "#/components/header.tsx";
import { HydrateClient, orpc, prefetch } from "#/orpc/server.tsx";
import { TodoList, TodoListSkeleton } from "./_components/todo-list.tsx";

const Todos = async () => {
  const session = await getSession();

  if (!session) {
    return redirect("/auth/login?nextPath=/dashboard");
  }

  prefetch(orpc.todo.list.queryOptions());

  return (
    <HydrateClient>
      <TodoList />
    </HydrateClient>
  );
};

const Page = () => (
  <main className="flex flex-1 flex-col px-5 pb-5">
    <PageHeader>Todos</PageHeader>
    <section className="max-w-4xl space-y-8">
      <Suspense fallback={<TodoListSkeleton />}>
        <Todos />
      </Suspense>
    </section>
  </main>
);

export default Page;
