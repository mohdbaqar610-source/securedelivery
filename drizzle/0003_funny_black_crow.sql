ALTER TABLE `orders` ADD `lastUpdatedAt` bigint unsigned;--> statement-breakpoint
ALTER TABLE `orders` ADD `trackingNumber` varchar(120);--> statement-breakpoint
ALTER TABLE `orders` ADD `trackingUrl` varchar(500);--> statement-breakpoint
ALTER TABLE `orders` ADD `statusTimeline` json;