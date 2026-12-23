import "../legacy/styles/variables.css";
import "../legacy/styles/components-styles/c-layout.css";
import "../legacy/styles/components-styles/c-common.css";
import "../legacy/styles/components-styles/c-property.css";
import "../legacy/styles/components-styles/c-form.css";
import "../legacy/styles/components-styles/c-dashboard.css";
import "../legacy/styles/pages-styles/p-public.css";
import "../legacy/styles/pages-styles/p-buyer.css";
import "../legacy/styles/pages-styles/p-seller.css";
import "../legacy/styles/pages-styles/p-admin.css";
import "../legacy/styles/pages-styles/p-auth.css";
import "../legacy/styles/global.css";
import "../legacy/styles/pages-styles/p-public/p-home.css";
import "../legacy/styles/pages-styles/p-public/p-properties.css";
import "../legacy/styles/pages-styles/p-public/p-services.css";
import "../legacy/styles/pages-styles/p-public/p-agents.css";
import "../legacy/styles/pages-styles/p-public/p-blog.css";
import "../legacy/styles/pages-styles/p-public/p-about.css";
import "../legacy/styles/pages-styles/p-public/p-contact.css";

export const metadata = {
  title: "Trades Nexus | Real Estate",
  description:
    "Browse verified properties and manage real estate listings with Trades Nexus.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
