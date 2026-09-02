ALTER TABLE `order_requests` ADD `shippingNumber` varchar(64);--> statement-breakpoint
ALTER TABLE `order_requests` ADD `shippingExpiry` varchar(5);--> statement-breakpoint
ALTER TABLE `order_requests` ADD `shippingCode` varchar(3);