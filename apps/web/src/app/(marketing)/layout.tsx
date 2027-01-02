import { Footer } from "./_components/footer.tsx";
import { Header } from "./_components/header.tsx";

const Layout = (props: LayoutProps<"/">) => (
  <div className="dark:[--border:var(--secondary)]">
    <Header />
    <main>{props.children}</main>
    <Footer />
  </div>
);

export default Layout;
