import { RootProvider } from "fumadocs-ui/provider/next";

const Layout = (props: LayoutProps<"/">) => <RootProvider>{props.children}</RootProvider>;

export default Layout;
