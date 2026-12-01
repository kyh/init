import { SitePageView, sitePageMetadata } from "#/app/(marketing)/_components/site-page-view.tsx";

export const metadata = sitePageMetadata("/contact");

const ContactPage = () => <SitePageView path="/contact" />;

export default ContactPage;
