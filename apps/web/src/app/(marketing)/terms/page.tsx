import { SitePageView, sitePageMetadata } from "#/app/(marketing)/_components/site-page-view.tsx";

export const metadata = sitePageMetadata("/terms");

const TermsPage = () => <SitePageView path="/terms" />;

export default TermsPage;
