import type { Metadata } from "next";
import { LegalPage } from "@/components/site/LegalPage";
import { applyPageMetaOverride } from "@/lib/seo/pageMeta";

const baseMetadata: Metadata = {
  title: "Terms of Service",
  description: "The terms that govern your use of the kickr app and website.",
  openGraph: { title: "kickr — Terms of Service", url: "https://getkickr.com/terms" },
};

export async function generateMetadata(): Promise<Metadata> {
  return applyPageMetaOverride("/terms", baseMetadata);
}

// NOTE (pre-launch): Starting terms tailored to kickr — NOT legal advice. Have
// counsel review and fill every [bracketed] value before publishing.
export default function TermsPage() {
  return (
    <LegalPage
      title="Terms of Service"
      updated="July 21, 2026"
      intro="These terms are an agreement between you and kickr. Please read them before using the app or website."
    >
      <p>
        kickr is operated by <strong>[Legal Entity Name]</strong>. By creating an
        account or using kickr, you agree to these Terms. If you don’t agree, don’t
        use kickr.
      </p>

      <h2>The service</h2>
      <p>
        kickr helps players find and book pickup soccer games and helps facilities
        publish open field time. kickr facilitates discovery, bookings, rosters,
        and payments between players and the facilities or hosts running each game.
      </p>

      <h2>Eligibility and accounts</h2>
      <p>
        You must be at least <strong>[18]</strong> years old (or the age of
        majority where you live) to book or pay for a game. You’re responsible for
        the accuracy of your account information and for activity under your
        account.
      </p>

      <h2>Bookings, payments, and refunds</h2>
      <ul>
        <li>
          Prices are shown before you book. When you reserve a spot you authorize
          the charge to your selected payment method.
        </li>
        <li>
          Games have a minimum number of players to run. If a game doesn’t reach
          its minimum, it is cancelled and eligible players are refunded
          automatically.
        </li>
        <li>
          Cancellations and refunds follow the cancellation policy shown on each
          game (for example, full refund within a set window, partial refund
          before a cutoff, and no refund after). That policy governs your booking.
        </li>
        <li>
          Payments are processed by Apple Pay and{" "}
          <strong>[Stripe / payment processor]</strong>; their terms also apply.
        </li>
      </ul>

      <h2>For facilities and hosts</h2>
      <p>
        Facilities and hosts set their pricing and availability and are responsible
        for the safety, condition, and lawful operation of their venue and games.
        Payouts are made on the agreed rate on a regular schedule.
        Additional facility terms may apply and will be provided at onboarding.
      </p>

      <h2>Acceptable use</h2>
      <p>
        Don’t misuse kickr: no unlawful, fraudulent, harassing, or unsafe conduct;
        don’t interfere with the service or attempt to access it in unauthorized
        ways. We may suspend or terminate accounts that violate these Terms.
      </p>

      <h2>Play at your own risk</h2>
      <p>
        Soccer is a physical activity with inherent risks. You participate
        voluntarily and are responsible for your own health and safety. kickr is
        not a party to any game and does not supervise play.
      </p>

      <h2>Intellectual property</h2>
      <p>
        kickr, our logo, and the app and site are owned by us and protected by law.
        These Terms don’t grant you any rights to our brand or content except to use
        the service as intended.
      </p>

      <h2>Disclaimers and limitation of liability</h2>
      <p>
        kickr is provided “as is” without warranties of any kind to the fullest
        extent permitted by law. To the maximum extent permitted by law, kickr and
        its operators are not liable for indirect or consequential damages, and our
        total liability is limited as set out here. <strong>[Confirm the specific
        disclaimer and liability-cap language with counsel.]</strong>
      </p>

      <h2>Governing law</h2>
      <p>
        These Terms are governed by the laws of{" "}
        <strong>[State/Country, e.g. Colorado, USA]</strong>, without regard to
        conflict-of-laws rules.
      </p>

      <h2>Changes</h2>
      <p>
        We may update these Terms; we’ll update the date above and, for material
        changes, give notice. Continued use means you accept the updated Terms.
      </p>

      <h2>Contact</h2>
      <p>
        Questions? Email{" "}
        <a href="mailto:hello@getkickr.com">hello@getkickr.com</a>.
      </p>
    </LegalPage>
  );
}
