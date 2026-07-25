import type { Metadata } from "next";
import { LegalPage } from "@/components/site/LegalPage";
import { applyPageMetaOverride } from "@/lib/seo/pageMeta";

const baseMetadata: Metadata = {
  title: "Privacy Policy",
  description:
    "How kickr collects, uses, and protects your information across the kickr app and website.",
  openGraph: { title: "kickr — Privacy Policy", url: "https://getkickr.com/privacy" },
};

export async function generateMetadata(): Promise<Metadata> {
  return applyPageMetaOverride("/privacy", baseMetadata);
}

// NOTE (pre-launch): This is a solid, kickr-specific starting policy — NOT legal
// advice. Have counsel review it, and fill every [bracketed] value, before you
// publish. Brackets are intentionally visible so an incomplete page is obvious.
export default function PrivacyPage() {
  return (
    <LegalPage
      title="Privacy Policy"
      updated="July 25, 2026"
      intro="This policy explains what information kickr collects, why we collect it, and the choices you have. It covers both the kickr app and this website."
    >
      <p>
        kickr (“kickr”, “we”, “us”) is operated by{" "}
        <strong>[Legal Entity Name]</strong>. By using the kickr app or website
        (getkickr.com), you agree to the practices described here.
      </p>

      <h2>Information we collect</h2>
      <ul>
        <li>
          <strong>Information you give us.</strong> When you join a waitlist or
          contact us we collect what you submit — for facilities, that’s your
          facility name, contact name, city, email, phone, and any message; for
          players, your email. In the app, we collect the account details you
          provide (name, email, and profile information).
        </li>
        <li>
          <strong>Game and booking activity.</strong> In the app, the games you
          host or join, rosters, and booking history.
        </li>
        <li>
          <strong>Payment information.</strong> Payments in the app are processed
          by Apple Pay and our payment processor,{" "}
          <strong>[Stripe / payment processor]</strong>. We do not store your full
          card number; we receive limited details such as confirmation and the
          last four digits.
        </li>
        <li>
          <strong>Device and usage data.</strong> Basic technical data (device
          type, app version, and, with permission, approximate location to show
          nearby games). On the website we also collect behavioral usage data
          through analytics and advertising partners, as described in{" "}
          <a href="#analytics-and-advertising">Analytics and advertising</a>{" "}
          below.
        </li>
      </ul>

      <h2>How we use your information</h2>
      <ul>
        <li>Provide and operate kickr — match discovery, bookings, rosters, refunds, and support.</li>
        <li>Respond to waitlist requests and contact you about early access and launch.</li>
        <li>Process payments and issue refunds under the applicable cancellation policy.</li>
        <li>Keep kickr safe, prevent abuse, and meet legal obligations.</li>
      </ul>

      <h2>How we share information</h2>
      <p>
        We do not sell your personal information. We share it only with service
        providers who help us run kickr — for example our hosting and database
        provider (Supabase), payment processors (Apple, Stripe), and email
        delivery — and only as needed to provide the service. Facilities and hosts
        see the limited information necessary to run a game (such as your display
        name on a roster). We may disclose information if required by law.
      </p>

      <h2 id="analytics-and-advertising">Analytics and advertising</h2>
      <p>
        We partner with Microsoft Clarity and Microsoft Advertising to capture
        how you use and interact with our website through behavioral metrics,
        heatmaps, and session replay to improve and market our
        products/services. Website usage data is captured using first and
        third-party cookies and other tracking technologies to determine the
        popularity of products/services and online activity. Additionally, we
        use this information for site optimization, fraud/security purposes, and
        advertising. For more information about how Microsoft collects and uses
        your data, visit the{" "}
        <a
          href="https://www.microsoft.com/privacy/privacystatement"
          target="_blank"
          rel="noopener noreferrer"
        >
          Microsoft Privacy Statement
        </a>
        .
      </p>

      <h2 id="email">Email</h2>
      <p>
        We send email through Resend. When we email you — a waitlist reply, a
        launch update, or an outreach message to a facility — we record whether
        links in that message are clicked, so we can tell which messages are
        useful and follow up appropriately. Those links route through a kickr
        tracking subdomain before redirecting you to the destination. We do not
        use tracking pixels to record whether a message was opened.
      </p>
      <p>
        Mail providers and corporate security filters often fetch links
        automatically to scan them, so this data is approximate and we do not
        treat it as proof that any particular person read a message. Every
        marketing email includes an unsubscribe link, and unsubscribing stops
        further email from us.
      </p>

      <h2>Data retention</h2>
      <p>
        We keep your information for as long as your account or request is active
        and as needed for the purposes above, then delete or de-identify it, unless
        a longer period is required by law.
      </p>

      <h2>Security</h2>
      <p>
        We use industry-standard measures — including access controls and
        row-level security on our database — to protect your information. No system
        is perfectly secure, but we work to keep your data safe.
      </p>

      <h2>Your choices and rights</h2>
      <p>
        You can ask us to access, correct, or delete your information, or to remove
        you from a waitlist, by emailing{" "}
        <a href="mailto:privacy@getkickr.com">privacy@getkickr.com</a>. Depending on
        where you live (for example, under the <strong>[GDPR / CCPA]</strong>), you
        may have additional rights, which we honor where they apply.
      </p>

      <h2>Children</h2>
      <p>
        kickr is not directed to children under <strong>[13/16]</strong>, and we do
        not knowingly collect their information.
      </p>

      <h2>Changes</h2>
      <p>
        We may update this policy from time to time. We’ll change the “last
        updated” date above and, for material changes, provide a more prominent
        notice.
      </p>

      <h2>Contact</h2>
      <p>
        Questions about privacy? Email{" "}
        <a href="mailto:privacy@getkickr.com">privacy@getkickr.com</a>.
      </p>
    </LegalPage>
  );
}
