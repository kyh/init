import { SitePageView, sitePageMetadata } from "#/components/site-page-view.tsx";

export const metadata = sitePageMetadata("/terms");

const TermsPage = () => <SitePageView path="/terms" />;

export default TermsPage;
