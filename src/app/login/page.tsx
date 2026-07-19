import { LoginForm } from "./LoginForm";
import { safeReturnTo } from "@/lib/auth/adminGuard";

export const metadata = { title: "Sign in" };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ returnTo?: string }>;
}) {
  const { returnTo } = await searchParams;
  const dest = safeReturnTo(returnTo);

  return (
    <section className="mx-auto max-w-md px-6 py-24">
      <h1 className="text-2xl font-semibold tracking-tight">
        Sign in to kickr admin
      </h1>
      <p className="mt-3 text-base opacity-70">
        Facility managers sign in here to manage their venue.
      </p>
      <div className="mt-8">
        <LoginForm returnTo={dest} />
      </div>
    </section>
  );
}
