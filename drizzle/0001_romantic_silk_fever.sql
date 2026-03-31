CREATE TABLE `admins` (
	`id` int AUTO_INCREMENT NOT NULL,
	`token` varchar(64) NOT NULL,
	`adminId` varchar(64) NOT NULL,
	`role` enum('admin','distributor') NOT NULL DEFAULT 'distributor',
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `admins_id` PRIMARY KEY(`id`),
	CONSTRAINT `admins_token_unique` UNIQUE(`token`)
);
--> statement-breakpoint
CREATE TABLE `idCards` (
	`id` int AUTO_INCREMENT NOT NULL,
	`enrollmentToken` varchar(64) NOT NULL,
	`token` varchar(64) NOT NULL,
	`name` varchar(100) NOT NULL,
	`registration` varchar(20) NOT NULL,
	`address` text NOT NULL,
	`dateCreated` varchar(20) NOT NULL,
	`area` varchar(100) NOT NULL,
	`imgUrl` text NOT NULL,
	`imgKey` text NOT NULL,
	`registeredAt` date NOT NULL,
	`expirationDate` date NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `idCards_id` PRIMARY KEY(`id`),
	CONSTRAINT `idCards_token_unique` UNIQUE(`token`)
);
--> statement-breakpoint
CREATE TABLE `serverConfig` (
	`id` int AUTO_INCREMENT NOT NULL,
	`notice` text NOT NULL DEFAULT (''),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `serverConfig_id` PRIMARY KEY(`id`)
);
