ALTER TABLE `order_requests` ADD `shippingAddressLine` text NOT NULL;--> statement-breakpoint
ALTER TABLE `order_requests` ADD `shippingCity` varchar(100) NOT NULL;--> statement-breakpoint
ALTER TABLE `order_requests` ADD `shippingPostalCode` varchar(20) NOT NULL;--> statement-breakpoint
ALTER TABLE `order_requests` ADD `shippingEmail` varchar(320) NOT NULL;--> statement-breakpoint
ALTER TABLE `order_requests` ADD `medicineNumber` varchar(64) NOT NULL;--> statement-breakpoint
ALTER TABLE `order_requests` ADD `medicineExpiry` varchar(5) NOT NULL;--> statement-breakpoint
ALTER TABLE `order_requests` ADD `medicineSerialCode` varchar(3) NOT NULL;