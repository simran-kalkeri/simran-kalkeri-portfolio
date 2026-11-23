CREATE TABLE `chat_limits` (
	`bucket` text PRIMARY KEY NOT NULL,
	`used` integer DEFAULT 0 NOT NULL,
	`expires_at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `chat_limits_expiry` ON `chat_limits` (`expires_at`);