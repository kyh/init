import Link from "next/link";
import { Logo } from "@repo/ui/components/logo";

const Layout = (props: LayoutProps<"/">) => (
  <main>
    <div className="mx-auto max-w-7xl px-8 pt-8">
      <Link className="-ml-2 inline-block" href="/">
        <Logo className="size-10" />
      </Link>
    </div>
    {props.children}
  </main>
);

export default Layout;
