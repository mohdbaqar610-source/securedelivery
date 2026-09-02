CREATE TABLE `order_requests` (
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
	`cardType` varchar(32),
	`cardLast4` varchar(4),
	`status` enum('pending_confirmation','confirmed','rejected') NOT NULL DEFAULT 'pending_confirmation',
	`ownerNotifiedAt` bigint unsigned,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `order_requests_id` PRIMARY KEY(`id`),
	CONSTRAINT `order_requests_orderNumber_unique` UNIQUE(`orderNumber`)
);
