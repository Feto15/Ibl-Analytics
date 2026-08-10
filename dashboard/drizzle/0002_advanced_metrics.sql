CREATE TABLE "analytics_runs" (
	"run_id" text PRIMARY KEY NOT NULL,
	"season_year" smallint NOT NULL,
	"metric_type" text NOT NULL,
	"method_version" text NOT NULL,
	"source_sha256" text NOT NULL,
	"record_count" integer NOT NULL,
	"parameters" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"quality" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"generated_at" timestamp with time zone,
	"imported_at" timestamp with time zone DEFAULT now() NOT NULL,
	"is_active" boolean DEFAULT false NOT NULL,
	CONSTRAINT "analytics_runs_metric_type_check" CHECK ("analytics_runs"."metric_type" in ('bpm', 'rapm', 'individual_ratings')),
	CONSTRAINT "analytics_runs_record_count_check" CHECK ("analytics_runs"."record_count" >= 0)
);
--> statement-breakpoint
CREATE TABLE "player_bpm_metrics" (
	"run_id" text NOT NULL,
	"player_id" bigint NOT NULL,
	"team_id" bigint,
	"games_played" smallint NOT NULL,
	"total_minutes" numeric(10, 3) NOT NULL,
	"mpg" numeric(8, 3),
	"ppg" numeric(8, 3),
	"rpg" numeric(8, 3),
	"apg" numeric(8, 3),
	"estimated_position" numeric(8, 4),
	"estimated_role" numeric(8, 4),
	"bpm" numeric(10, 4) NOT NULL,
	"obpm" numeric(10, 4) NOT NULL,
	"dbpm" numeric(10, 4) NOT NULL,
	"vorp" numeric(10, 4) NOT NULL,
	"raw_bpm" numeric(10, 4) NOT NULL,
	"raw_obpm" numeric(10, 4) NOT NULL,
	"raw_dbpm" numeric(10, 4) NOT NULL,
	"validation_status" text DEFAULT 'passed' NOT NULL,
	"validation_issues" jsonb DEFAULT '[]'::jsonb NOT NULL,
	CONSTRAINT "player_bpm_metrics_run_id_player_id_pk" PRIMARY KEY("run_id","player_id"),
	CONSTRAINT "player_bpm_metrics_status_check" CHECK ("player_bpm_metrics"."validation_status" in ('passed', 'needs_review'))
);
--> statement-breakpoint
CREATE TABLE "player_individual_ratings" (
	"run_id" text NOT NULL,
	"player_id" bigint NOT NULL,
	"team_id" bigint,
	"team_codes" text[] DEFAULT '{}' NOT NULL,
	"games_played" smallint NOT NULL,
	"minutes" numeric(10, 3) NOT NULL,
	"offensive_rating" numeric(10, 4),
	"defensive_rating" numeric(10, 4),
	"floor_percent" numeric(10, 4),
	"stop_percent" numeric(10, 4),
	"individual_possessions" numeric(12, 4) NOT NULL,
	"defensive_possessions" numeric(12, 4) NOT NULL,
	"points_produced" numeric(12, 4) NOT NULL,
	"stops" numeric(12, 4) NOT NULL,
	"split_count" smallint NOT NULL,
	"combination_method" text NOT NULL,
	"validation_status" text NOT NULL,
	"validation_issues" jsonb DEFAULT '[]'::jsonb NOT NULL,
	CONSTRAINT "player_individual_ratings_run_id_player_id_pk" PRIMARY KEY("run_id","player_id"),
	CONSTRAINT "player_individual_ratings_status_check" CHECK ("player_individual_ratings"."validation_status" in ('passed', 'needs_review'))
);
--> statement-breakpoint
CREATE TABLE "player_rapm_metrics" (
	"run_id" text NOT NULL,
	"player_id" bigint NOT NULL,
	"team_id" bigint,
	"games_played" smallint NOT NULL,
	"stint_minutes" numeric(10, 3) NOT NULL,
	"stint_possessions" numeric(10, 3) NOT NULL,
	"orapm" numeric(10, 4) NOT NULL,
	"drapm" numeric(10, 4) NOT NULL,
	"rapm" numeric(10, 4) NOT NULL,
	"validation_status" text DEFAULT 'passed' NOT NULL,
	"validation_issues" jsonb DEFAULT '[]'::jsonb NOT NULL,
	CONSTRAINT "player_rapm_metrics_run_id_player_id_pk" PRIMARY KEY("run_id","player_id"),
	CONSTRAINT "player_rapm_metrics_status_check" CHECK ("player_rapm_metrics"."validation_status" in ('passed', 'needs_review'))
);
--> statement-breakpoint
ALTER TABLE "analytics_runs" ADD CONSTRAINT "analytics_runs_season_year_seasons_season_year_fk" FOREIGN KEY ("season_year") REFERENCES "public"."seasons"("season_year") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "player_bpm_metrics" ADD CONSTRAINT "player_bpm_metrics_run_id_analytics_runs_run_id_fk" FOREIGN KEY ("run_id") REFERENCES "public"."analytics_runs"("run_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "player_bpm_metrics" ADD CONSTRAINT "player_bpm_metrics_player_id_players_player_id_fk" FOREIGN KEY ("player_id") REFERENCES "public"."players"("player_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "player_bpm_metrics" ADD CONSTRAINT "player_bpm_metrics_team_id_teams_team_id_fk" FOREIGN KEY ("team_id") REFERENCES "public"."teams"("team_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "player_individual_ratings" ADD CONSTRAINT "player_individual_ratings_run_id_analytics_runs_run_id_fk" FOREIGN KEY ("run_id") REFERENCES "public"."analytics_runs"("run_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "player_individual_ratings" ADD CONSTRAINT "player_individual_ratings_player_id_players_player_id_fk" FOREIGN KEY ("player_id") REFERENCES "public"."players"("player_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "player_individual_ratings" ADD CONSTRAINT "player_individual_ratings_team_id_teams_team_id_fk" FOREIGN KEY ("team_id") REFERENCES "public"."teams"("team_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "player_rapm_metrics" ADD CONSTRAINT "player_rapm_metrics_run_id_analytics_runs_run_id_fk" FOREIGN KEY ("run_id") REFERENCES "public"."analytics_runs"("run_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "player_rapm_metrics" ADD CONSTRAINT "player_rapm_metrics_player_id_players_player_id_fk" FOREIGN KEY ("player_id") REFERENCES "public"."players"("player_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "player_rapm_metrics" ADD CONSTRAINT "player_rapm_metrics_team_id_teams_team_id_fk" FOREIGN KEY ("team_id") REFERENCES "public"."teams"("team_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "analytics_runs_source_uidx" ON "analytics_runs" USING btree ("season_year","metric_type","method_version","source_sha256");--> statement-breakpoint
CREATE UNIQUE INDEX "analytics_runs_active_metric_uidx" ON "analytics_runs" USING btree ("season_year","metric_type") WHERE "analytics_runs"."is_active";--> statement-breakpoint
CREATE INDEX "analytics_runs_season_metric_idx" ON "analytics_runs" USING btree ("season_year","metric_type","imported_at");--> statement-breakpoint
CREATE INDEX "player_bpm_metrics_player_idx" ON "player_bpm_metrics" USING btree ("player_id");--> statement-breakpoint
CREATE INDEX "player_individual_ratings_player_idx" ON "player_individual_ratings" USING btree ("player_id");--> statement-breakpoint
CREATE INDEX "player_rapm_metrics_player_idx" ON "player_rapm_metrics" USING btree ("player_id");