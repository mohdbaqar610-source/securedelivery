CREATE TABLE IF NOT EXISTS `delivery_profiles` (
  `id` int AUTO_INCREMENT NOT NULL,
  `userId` int NOT NULL,
  `fullName` varchar(160) NOT NULL,
  `email` varchar(320) NOT NULL,
  `phone` varchar(40) NOT NULL,
  `addressLine` text NOT NULL,
  `city` varchar(100) NOT NULL,
  `postalCode` varchar(20) NOT NULL,
  `createdAt` timestamp NOT NULL DEFAULT (now()),
  `updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT `delivery_profiles_id` PRIMARY KEY(`id`),
  CONSTRAINT `delivery_profiles_userId_unique` UNIQUE(`userId`)
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `orders` (
  `id` int AUTO_INCREMENT NOT NULL,
  `userId` int NOT NULL,
  `orderNumber` varchar(40) NOT NULL,
  `totalAmount` int NOT NULL,
  `status` enum('placed','processing','shipped','delivered','cancelled') NOT NULL DEFAULT 'placed',
  `placedAt` bigint unsigned NOT NULL,
  `lastUpdatedAt` bigint unsigned,
  `trackingNumber` varchar(120),
  `trackingUrl` varchar(500),
  `statusTimeline` json,
  `lineItems` json NOT NULL,
  CONSTRAINT `orders_id` PRIMARY KEY(`id`),
  CONSTRAINT `orders_orderNumber_unique` UNIQUE(`orderNumber`)
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `order_requests` (
  `id` int AUTO_INCREMENT NOT NULL,
  `orderNumber` varchar(40) NOT NULL,
  `customerName` varchar(160) NOT NULL,
  `customerEmail` varchar(320) NOT NULL,
  `customerPhone` varchar(40) NOT NULL,
  `addressLine` text NOT NULL,
  `city` varchar(100) NOT NULL,
  `postalCode` varchar(20) NOT NULL,
  `totalAmount` int NOT NULL,
  `lineItems` json NOT NULL,
  `status` enum('pending_confirmation','confirmed','rejected') NOT NULL DEFAULT 'pending_confirmation',
  `ownerNotifiedAt` bigint unsigned,
  `createdAt` timestamp NOT NULL DEFAULT (now()),
  CONSTRAINT `order_requests_id` PRIMARY KEY(`id`),
  CONSTRAINT `order_requests_orderNumber_unique` UNIQUE(`orderNumber`)
);
