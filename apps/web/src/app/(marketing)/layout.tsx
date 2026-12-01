import { Footer } from "./_components/footer.tsx";
import { Header } from "./_components/header.tsx";

const Layout = (props: LayoutProps<"/">) => (
  <>
    <Header />
    <main>{props.children}</main>
    <Footer />
  </>
);

export default Layout;
