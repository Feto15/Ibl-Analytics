import "server-only";
import { sql, type SQL } from "drizzle-orm";
import { run } from "./client";
import { int } from "./queries/helpers";

export type PlayerCategory = "import" | "local";

// Raw player IDs remain in source tables. This correlated lookup resolves them
// through Neon so every server query uses the same canonical identity mapping.
export function canonicalPlayerIdExpression(column: SQL): SQL {
  return sql`
    coalesce(
      (
        select pi.canonical_player_id
        from player_identity_members pim
        join player_identities pi on pi.identity_key = pim.identity_key
        where pim.player_id = ${column}
      ),
      ${column}
    )
  `;
}

export function playerCategoryExpression(column: SQL): SQL {
  return sql`
    coalesce(
      (
        select pi.category
        from player_identity_members pim
        join player_identities pi on pi.identity_key = pim.identity_key
        where pim.player_id = ${column}
      ),
      'local'
    )
  `;
}

export function playerIdMatches(column: SQL, playerId: number): SQL {
  return sql`${canonicalPlayerIdExpression(column)} = ${playerId}`;
}

export function playerCategoryCondition(
  column: SQL,
  category: "all" | PlayerCategory
): SQL {
  if (category === "all") return sql`true`;
  return sql`${playerCategoryExpression(column)} = ${category}`;
}

export async function resolveCanonicalPlayerId(playerId: number): Promise<number> {
  const rows = await run<{ canonical_player_id: unknown }[]>(
    sql`
      select coalesce(pi.canonical_player_id, input.player_id)::int as canonical_player_id
      from (select ${playerId}::bigint as player_id) input
      left join player_identity_members pim on pim.player_id = input.player_id
      left join player_identities pi on pi.identity_key = pim.identity_key
    `
  );
  return int(rows[0]?.canonical_player_id) ?? playerId;
}
