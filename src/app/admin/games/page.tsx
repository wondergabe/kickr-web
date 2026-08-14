import { randomUUID } from "node:crypto";
import { notFound } from "next/navigation";
import { Card } from "@/components/ui/Card";
import { Container } from "@/components/ui/Container";
import { isOperator } from "@/lib/db/claims";
import {
  listApprovedHosts,
  listBookableFacilities,
  listOpenGameSlots,
  listUpcomingGames,
  type UpcomingGame,
} from "@/lib/db/games";
import { createClient } from "@/lib/supabase/server";
import { AddVenueForm } from "./AddVenueForm";
import { CancelGameButton } from "./CancelGameButton";
import { CreateGameForm } from "./CreateGameForm";
import { PublishGameForm } from "./PublishGameForm";

export const metadata = { title: "Game operations" };

export default async function GameOperationsPage() {
  const supabase = await createClient();

  // Game assignment is a kickr-operator capability, not a facility-manager or
  // content-CMS capability. The RPCs repeat this check at the database boundary.
  if (!(await isOperator(supabase))) {
    notFound();
  }

  const [bookableFacilities, slots, hosts, upcomingGames] = await Promise.all([
    listBookableFacilities(supabase),
    listOpenGameSlots(supabase),
    listApprovedHosts(supabase),
    listUpcomingGames(supabase),
  ]);
  const requestKeys = Object.fromEntries(
    slots.map((slot) => [slot.id, randomUUID()]),
  );
  // A fresh key per render; publishing revalidates this page, so the next
  // submit cannot replay the last one.
  const bookedRequestKey = randomUUID();

  return (
    <Container className="py-10 sm:py-14">
      <div className="max-w-3xl">
        <p className="text-sm font-semibold uppercase tracking-wide text-brand-600">
          Operator tools
        </p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight">Publish a game</h1>
        <p className="mt-2 text-muted">
          For venues kickr books directly: enter the field time you reserved and
          the game goes live. The field record, the slot, the host reservation,
          and the player price are all created together — no facility setup
          required.
        </p>
      </div>

      <Card className="mt-8 p-6 sm:p-8">
        <PublishGameForm
          key={bookedRequestKey}
          facilities={bookableFacilities}
          hosts={hosts}
          requestKey={bookedRequestKey}
          minDate={todayIn("America/Denver")}
        />
      </Card>

      <div className="mt-12 max-w-3xl">
        <h2 className="text-xl font-semibold tracking-tight">Add a venue</h2>
        <p className="mt-1 text-sm text-muted">
          A venue kickr books by hand needs nothing but a name, a city, and its
          local clock. It becomes selectable above right away.
        </p>
      </div>
      <Card className="mt-4 p-6 sm:p-8">
        <AddVenueForm />
      </Card>

      {slots.length > 0 ? (
        <>
          <div className="mt-12 max-w-3xl">
            <h2 className="text-xl font-semibold tracking-tight">
              From facility inventory
            </h2>
            <p className="mt-1 text-sm text-muted">
              Venues that manage their own availability publish open slots.
              Assign a host to one of those instead of entering a time.
            </p>
          </div>
          <Card className="mt-4 p-6 sm:p-8">
            <CreateGameForm
              key={slots.map((slot) => slot.id).join(":")}
              slots={slots}
              hosts={hosts}
              requestKeys={requestKeys}
            />
          </Card>
        </>
      ) : null}

      <div className="mt-12">
        <h2 className="text-xl font-semibold tracking-tight">
          Upcoming games
        </h2>
        <p className="mt-1 text-sm text-muted">
          Every game still to be played, however it was created, with the
          server-set player price. Cancelling refunds each paid player in full
          and releases the field time.
        </p>
      </div>

      {upcomingGames.length === 0 ? (
        <Card className="mt-4 max-w-xl p-6">
          <h3 className="font-semibold">No upcoming games</h3>
          <p className="mt-1 text-sm text-muted">
            Publish one above and it will appear here.
          </p>
        </Card>
      ) : (
        <ul className="mt-4 grid gap-3">
          {upcomingGames.map((game) => (
            <UpcomingGameRow key={game.id} game={game} />
          ))}
        </ul>
      )}
    </Container>
  );
}

function UpcomingGameRow({ game }: { game: UpcomingGame }) {
  return (
    <Card
      as="li"
      className="flex flex-wrap items-center gap-x-8 gap-y-3 px-6 py-4"
    >
      <div className="min-w-56">
        <p className="font-semibold">{game.facilityName}</p>
        <p className="mt-0.5 text-sm text-muted">
          {formatGameTime(game)} · {game.fieldName} · {game.fieldSize}
        </p>
      </div>
      <dl className="grid flex-1 grid-cols-2 gap-x-6 gap-y-2 text-sm sm:grid-cols-4">
        <GameFact label="Host" value={game.hostName || "Unnamed host"} />
        <GameFact
          label="Roster"
          value={`${game.minPlayers} min · ${game.playerCap} cap`}
        />
        <GameFact
          label="Player price"
          value={
            game.pricePerPlayerCents === null
              ? "Pending"
              : formatCents(game.pricePerPlayerCents)
          }
        />
        <GameFact
          label="Joined"
          value={
            game.paidCount > 0
              ? `${game.joinedCount} · ${game.paidCount} paid`
              : String(game.joinedCount)
          }
        />
      </dl>
      <CancelGameButton
        matchId={game.id}
        label={`${game.facilityName}, ${formatGameTime(game)}`}
        confirmedPlayers={game.joinedCount}
      />
    </Card>
  );
}

function GameFact({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs uppercase tracking-wide text-secondary">{label}</dt>
      <dd className="mt-0.5 font-medium capitalize">{value}</dd>
    </div>
  );
}

/** Today's calendar date in a timezone, as `YYYY-MM-DD` for a date input's min. */
function todayIn(timeZone: string): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone }).format(new Date());
}

function formatGameTime(game: UpcomingGame): string {
  return new Intl.DateTimeFormat("en-US", {
    timeZone: game.facilityTimezone,
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(game.startTime));
}

function formatCents(value: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(value / 100);
}
