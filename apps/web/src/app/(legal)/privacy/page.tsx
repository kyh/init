import { SitePageView, sitePageMetadata } from "#/components/site-page-view.tsx";

export const metadata = sitePageMetadata("/privacy");

const PrivacyPage = () => <SitePageView path="/privacy" />;

export default PrivacyPage;
