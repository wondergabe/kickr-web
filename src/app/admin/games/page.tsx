import { randomUUID } from "node:crypto";
import { notFound } from "next/navigation";
import { Card } from "@/components/ui/Card";
import { Container } from "@/components/ui/Container";
import { isOperator } from "@/lib/db/claims";
import {
  listApprovedHosts,
  listOpenGameSlots,
  listUpcomingAssignedGames,
  type UpcomingAssignedGame,
} from "@/lib/db/games";
import { createClient } from "@/lib/supabase/server";
import { CreateGameForm } from "./CreateGameForm";

export const metadata = { title: "Game operations" };

export default async function GameOperationsPage() {
  const supabase = await createClient();

  // Game assignment is a kickr-operator capability, not a facility-manager or
  // content-CMS capability. The RPCs repeat this check at the database boundary.
  if (!(await isOperator(supabase))) {
    notFound();
  }

  const [slots, hosts, upcomingGames] = await Promise.all([
    listOpenGameSlots(supabase),
    listApprovedHosts(supabase),
    listUpcomingAssignedGames(supabase),
  ]);
  const requestKeys = Object.fromEntries(
    slots.map((slot) => [slot.id, randomUUID()]),
  );

  return (
    <Container className="py-10 sm:py-14">
      <div className="max-w-3xl">
        <p className="text-sm font-semibold uppercase tracking-wide text-brand-600">
          Operator tools
        </p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight">
          Create and assign a game
        </h1>
        <p className="mt-2 text-muted">
          Publish a game for a facility and put an approved host in charge. Slot
          claiming, host eligibility, pricing, and the host reservation are
          applied together.
        </p>
      </div>

      <Card className="mt-8 p-6 sm:p-8">
        <CreateGameForm
          key={slots.map((slot) => slot.id).join(":")}
          slots={slots}
          hosts={hosts}
          requestKeys={requestKeys}
        />
      </Card>

      <div className="mt-12">
        <h2 className="text-xl font-semibold tracking-tight">
          Upcoming assigned games
        </h2>
        <p className="mt-1 text-sm text-muted">
          The newest operational schedule, including the server-set player
          price.
        </p>
      </div>

      {upcomingGames.length === 0 ? (
        <Card className="mt-4 max-w-xl p-6">
          <h3 className="font-semibold">No upcoming assigned games</h3>
          <p className="mt-1 text-sm text-muted">
            Games created here will appear in this list.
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

function UpcomingGameRow({ game }: { game: UpcomingAssignedGame }) {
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
        <GameFact label="Status" value={game.status} />
      </dl>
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

function formatGameTime(game: UpcomingAssignedGame): string {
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
