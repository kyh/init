import { SitePageView, sitePageMetadata } from "#/app/(marketing)/_components/site-page-view.tsx";

export const metadata = sitePageMetadata("/privacy");

const PrivacyPage = () => <SitePageView path="/privacy" />;

export default PrivacyPage;
