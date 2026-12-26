import { SitePageView, sitePageMetadata } from "#/components/site-page-view.tsx";

export const metadata = sitePageMetadata("/about");

const AboutPage = () => <SitePageView path="/about" />;

export default AboutPage;
