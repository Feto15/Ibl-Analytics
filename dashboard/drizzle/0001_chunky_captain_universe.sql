CREATE TABLE "player_identities" (
	"identity_key" text PRIMARY KEY NOT NULL,
	"canonical_player_id" bigint NOT NULL,
	"canonical_normalized_name" text NOT NULL,
	"display_name" text NOT NULL,
	"category" text NOT NULL,
	"config_version" integer NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "player_identities_canonical_player_id_unique" UNIQUE("canonical_player_id"),
	CONSTRAINT "player_identities_canonical_normalized_name_unique" UNIQUE("canonical_normalized_name"),
	CONSTRAINT "player_identities_category_check" CHECK ("player_identities"."category" in ('local', 'import'))
);
--> statement-breakpoint
CREATE TABLE "player_identity_aliases" (
	"normalized_name" text PRIMARY KEY NOT NULL,
	"identity_key" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "player_identity_members" (
	"player_id" bigint PRIMARY KEY NOT NULL,
	"identity_key" text NOT NULL
);
--> statement-breakpoint
ALTER TABLE "player_identities" ADD CONSTRAINT "player_identities_canonical_player_id_players_player_id_fk" FOREIGN KEY ("canonical_player_id") REFERENCES "public"."players"("player_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "player_identity_aliases" ADD CONSTRAINT "player_identity_aliases_identity_key_player_identities_identity_key_fk" FOREIGN KEY ("identity_key") REFERENCES "public"."player_identities"("identity_key") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "player_identity_members" ADD CONSTRAINT "player_identity_members_player_id_players_player_id_fk" FOREIGN KEY ("player_id") REFERENCES "public"."players"("player_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "player_identity_members" ADD CONSTRAINT "player_identity_members_identity_key_player_identities_identity_key_fk" FOREIGN KEY ("identity_key") REFERENCES "public"."player_identities"("identity_key") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "player_identity_members_identity_idx" ON "player_identity_members" USING btree ("identity_key");