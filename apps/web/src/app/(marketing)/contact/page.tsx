import { SitePageView, sitePageMetadata } from "#/components/site-page-view.tsx";

export const metadata = sitePageMetadata("/contact");

const ContactPage = () => <SitePageView path="/contact" />;

export default ContactPage;
