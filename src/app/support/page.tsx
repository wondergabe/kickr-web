import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage } from "@/components/site/LegalPage";
import { applyPageMetaOverride } from "@/lib/seo/pageMeta";

const baseMetadata: Metadata = {
  title: "Support",
  description:
    "Get help with kickr — bookings, refunds, facilities, and account questions.",
  openGraph: { title: "kickr — Support", url: "https://getkickr.com/support" },
};

export async function generateMetadata(): Promise<Metadata> {
  return applyPageMetaOverride("/support", baseMetadata);
}

export default function SupportPage() {
  return (
    <LegalPage
      title="Support"
      intro="Need a hand? We’re happy to help — most questions get a same-day reply on weekdays."
    >
      <h2>Get in touch</h2>
      <p>
        Email us at <a href="mailto:hello@getkickr.com">hello@getkickr.com</a> and
        we’ll get back to you. If it’s about a specific game or booking, include the
        game name and date so we can find it quickly.
      </p>

      <h2>Common topics</h2>
      <ul>
        <li>
          <strong>Refunds and cancellations.</strong> Every game shows its
          cancellation policy before you book. If a game doesn’t reach its minimum
          to run, it’s cancelled and eligible players are refunded automatically.
        </li>
        <li>
          <strong>Payments.</strong> You pay when you reserve a spot, via Apple Pay.
          Refunds go back to your original payment method.
        </li>
        <li>
          <strong>Account help.</strong> Trouble signing in or want your data
          removed? Email us and we’ll sort it out.
        </li>
        <li>
          <strong>Running a facility.</strong> Want to list open field time? See{" "}
          <Link href="/facilities">kickr for facilities</Link> or email{" "}
          <a href="mailto:hello@getkickr.com">hello@getkickr.com</a>.
        </li>
      </ul>

      <h2>Privacy and terms</h2>
      <p>
        Read our <Link href="/privacy">Privacy Policy</Link> and{" "}
        <Link href="/terms">Terms of Service</Link> for how kickr works and how we handle
        your information.
      </p>
    </LegalPage>
  );
}
