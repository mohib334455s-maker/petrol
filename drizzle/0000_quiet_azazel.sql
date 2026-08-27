CREATE TABLE "accounting_voucher_lines" (
	"id" serial PRIMARY KEY NOT NULL,
	"voucher_id" integer NOT NULL,
	"account_code" varchar(40) NOT NULL,
	"account_name" varchar(255),
	"debit" numeric(18, 2) DEFAULT '0' NOT NULL,
	"credit" numeric(18, 2) DEFAULT '0' NOT NULL,
	"currency" varchar(10) DEFAULT 'USD' NOT NULL,
	"memo" text,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "accounting_vouchers" (
	"id" serial PRIMARY KEY NOT NULL,
	"voucher_number" varchar(40) NOT NULL,
	"company_key" varchar(20) NOT NULL,
	"company_id" integer,
	"voucher_date" date NOT NULL,
	"transaction_id" integer,
	"transaction_number" varchar(40),
	"voucher_type" varchar(40) DEFAULT 'auto' NOT NULL,
	"description" text,
	"currency" varchar(10) DEFAULT 'USD' NOT NULL,
	"total_debit" numeric(18, 2) DEFAULT '0' NOT NULL,
	"total_credit" numeric(18, 2) DEFAULT '0' NOT NULL,
	"status" varchar(20) DEFAULT 'posted' NOT NULL,
	"created_by" integer,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "accounting_vouchers_voucher_number_unique" UNIQUE("voucher_number")
);
--> statement-breakpoint
CREATE TABLE "activity_log" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer,
	"action" varchar(255) NOT NULL,
	"entity" varchar(100) NOT NULL,
	"entity_id" integer,
	"description" text,
	"ip_address" varchar(50),
	"user_agent" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "admin_notes" (
	"id" serial PRIMARY KEY NOT NULL,
	"title" varchar(255) NOT NULL,
	"body" text NOT NULL,
	"note_type" varchar(40) DEFAULT 'personal' NOT NULL,
	"related_entity_type" varchar(80),
	"related_entity_id" varchar(80),
	"company_key" varchar(20),
	"pinned" boolean DEFAULT false NOT NULL,
	"reminder_at" timestamp,
	"reminder_sent" boolean DEFAULT false NOT NULL,
	"created_by" varchar(255) NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "approval_requests" (
	"id" serial PRIMARY KEY NOT NULL,
	"kind" varchar(40) NOT NULL,
	"entity_type" varchar(80) NOT NULL,
	"entity_id" varchar(80) NOT NULL,
	"entity_name" varchar(255) NOT NULL,
	"amount" numeric(18, 2),
	"currency" varchar(10),
	"company_key" varchar(20),
	"reference" varchar(120),
	"notes" text,
	"risk_level" varchar(20) DEFAULT 'normal' NOT NULL,
	"risk_warning" text,
	"requested_by" varchar(255) NOT NULL,
	"requested_at" timestamp DEFAULT now() NOT NULL,
	"status" varchar(30) DEFAULT 'pending_approval' NOT NULL,
	"decided_by" varchar(255),
	"decided_at" timestamp,
	"decision_notes" text
);
--> statement-breakpoint
CREATE TABLE "audit_events" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer,
	"user_name" varchar(255),
	"action" varchar(80) NOT NULL,
	"entity_type" varchar(80) NOT NULL,
	"entity_id" integer,
	"entity_name" varchar(255),
	"old_value" jsonb,
	"new_value" jsonb,
	"transaction_id" integer,
	"reason" text,
	"ip_address" varchar(50),
	"user_agent" text,
	"company_key" varchar(20),
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "background_jobs" (
	"id" serial PRIMARY KEY NOT NULL,
	"job_type" varchar(40) NOT NULL,
	"status" varchar(30) DEFAULT 'queued' NOT NULL,
	"payload" jsonb,
	"result" jsonb,
	"error_message" text,
	"created_by" varchar(255),
	"started_at" timestamp,
	"finished_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "backup_records" (
	"id" serial PRIMARY KEY NOT NULL,
	"code" varchar(80) NOT NULL,
	"kind" varchar(20) DEFAULT 'manual' NOT NULL,
	"status" varchar(20) DEFAULT 'success' NOT NULL,
	"storage_provider" varchar(40) DEFAULT 'server' NOT NULL,
	"storage_path" text,
	"size_bytes" integer DEFAULT 0 NOT NULL,
	"created_by" varchar(255),
	"notes" text,
	"preview" jsonb,
	"error_message" text,
	"company_key" varchar(20),
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "backup_records_code_unique" UNIQUE("code")
);
--> statement-breakpoint
CREATE TABLE "backup_schedules" (
	"id" serial PRIMARY KEY NOT NULL,
	"enabled" boolean DEFAULT false NOT NULL,
	"frequency" varchar(20) DEFAULT 'daily' NOT NULL,
	"interval_hours" integer,
	"run_at_time" varchar(8),
	"weekday" integer,
	"storage_provider" varchar(40) DEFAULT 'server' NOT NULL,
	"retention_daily_days" integer DEFAULT 30 NOT NULL,
	"retention_weekly_days" integer DEFAULT 180 NOT NULL,
	"retention_monthly_days" integer DEFAULT 365 NOT NULL,
	"notes" text,
	"updated_by" varchar(255),
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "branches" (
	"id" serial PRIMARY KEY NOT NULL,
	"company_id" integer NOT NULL,
	"name" varchar(255) NOT NULL,
	"location" varchar(255),
	"phone" varchar(50),
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "business_transactions" (
	"id" serial PRIMARY KEY NOT NULL,
	"transaction_number" varchar(40) NOT NULL,
	"company_id" integer NOT NULL,
	"company_key" varchar(20) NOT NULL,
	"transaction_type" varchar(60) NOT NULL,
	"transaction_date" date NOT NULL,
	"status" varchar(30) DEFAULT 'draft' NOT NULL,
	"description" text,
	"currency" varchar(10) DEFAULT 'USD' NOT NULL,
	"amount" numeric(18, 2) DEFAULT '0' NOT NULL,
	"settlement_currency" varchar(10),
	"settlement_amount" numeric(18, 2),
	"exchange_rate" numeric(18, 8),
	"base_currency_amount" numeric(18, 2),
	"exchange_gain_loss" numeric(18, 2),
	"customer_id" integer,
	"supplier_id" integer,
	"contract_id" integer,
	"party_id" integer,
	"warehouse_id" integer,
	"exchange_house_id" integer,
	"sale_order_id" integer,
	"source_module" varchar(60),
	"source_entity_type" varchar(60),
	"source_entity_id" integer,
	"idempotency_key" varchar(120),
	"reversed_transaction_id" integer,
	"created_by" integer,
	"approved_by" integer,
	"posted_at" timestamp,
	"payload" jsonb,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "business_transactions_transaction_number_unique" UNIQUE("transaction_number"),
	CONSTRAINT "business_transactions_idempotency_key_unique" UNIQUE("idempotency_key")
);
--> statement-breakpoint
CREATE TABLE "cash_accounts" (
	"id" serial PRIMARY KEY NOT NULL,
	"code" varchar(50) NOT NULL,
	"name" varchar(255) NOT NULL,
	"name_en" varchar(255),
	"company_key" varchar(20) NOT NULL,
	"company_id" integer,
	"account_type" varchar(20) DEFAULT 'cash' NOT NULL,
	"currency" varchar(10) DEFAULT 'USD' NOT NULL,
	"balance" numeric(18, 2) DEFAULT '0' NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "chart_of_accounts" (
	"id" serial PRIMARY KEY NOT NULL,
	"code" varchar(40) NOT NULL,
	"name" varchar(255) NOT NULL,
	"name_en" varchar(255),
	"type" varchar(30) NOT NULL,
	"parent_code" varchar(40),
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "chart_of_accounts_code_unique" UNIQUE("code")
);
--> statement-breakpoint
CREATE TABLE "companies" (
	"id" serial PRIMARY KEY NOT NULL,
	"key" varchar(20),
	"name" varchar(255) NOT NULL,
	"name_en" varchar(255),
	"tax_id" varchar(100),
	"registration_number" varchar(100),
	"address" text,
	"phone" varchar(50),
	"email" varchar(255),
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "companies_key_unique" UNIQUE("key")
);
--> statement-breakpoint
CREATE TABLE "contracts" (
	"id" serial PRIMARY KEY NOT NULL,
	"contract_number" varchar(100) NOT NULL,
	"company_id" integer NOT NULL,
	"supplier_id" integer NOT NULL,
	"product_id" integer NOT NULL,
	"contract_date" date NOT NULL,
	"location" varchar(255),
	"total_quantity" numeric(18, 3) NOT NULL,
	"price_per_unit" numeric(18, 2) NOT NULL,
	"total_amount" numeric(18, 2) NOT NULL,
	"currency" varchar(10) NOT NULL,
	"number_of_wagons" integer,
	"status" varchar(50) DEFAULT 'active' NOT NULL,
	"notes" text,
	"created_by" integer,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "contracts_contract_number_unique" UNIQUE("contract_number")
);
--> statement-breakpoint
CREATE TABLE "currencies" (
	"id" serial PRIMARY KEY NOT NULL,
	"code" varchar(10) NOT NULL,
	"symbol" varchar(10),
	"name" varchar(100) NOT NULL,
	"name_local" varchar(100),
	"decimal_precision" integer DEFAULT 2 NOT NULL,
	"is_base_currency" boolean DEFAULT false NOT NULL,
	"rate_mode" varchar(20) DEFAULT 'manual' NOT NULL,
	"fixed_rate" numeric(18, 6),
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "currencies_code_unique" UNIQUE("code")
);
--> statement-breakpoint
CREATE TABLE "currency_rate_history" (
	"id" serial PRIMARY KEY NOT NULL,
	"currency_code" varchar(10) NOT NULL,
	"old_rate" numeric(18, 6),
	"new_rate" numeric(18, 6) NOT NULL,
	"changed_by" varchar(255),
	"notes" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "customer_goods_lots" (
	"id" serial PRIMARY KEY NOT NULL,
	"company_id" integer NOT NULL,
	"customer_id" integer NOT NULL,
	"product_id" integer NOT NULL,
	"sales_order_id" integer,
	"qty_original" numeric(18, 3) NOT NULL,
	"qty_remaining" numeric(18, 3) NOT NULL,
	"unit" varchar(50) DEFAULT 'تن' NOT NULL,
	"unit_price" numeric(18, 2) NOT NULL,
	"sold_at" date NOT NULL,
	"notes" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "customer_ledger" (
	"id" serial PRIMARY KEY NOT NULL,
	"transaction_date" date NOT NULL,
	"company_id" integer NOT NULL,
	"customer_id" integer NOT NULL,
	"counterparty" varchar(255),
	"description" text,
	"product_id" integer,
	"quantity" numeric(18, 3),
	"price_per_unit" numeric(18, 2),
	"total_amount" numeric(18, 2),
	"delivery_quantity" numeric(18, 3),
	"goods_balance" numeric(18, 3),
	"cash_balance" numeric(18, 2),
	"warehouse_id" integer,
	"txn_type" varchar(50) DEFAULT 'purchase' NOT NULL,
	"related_customer_id" integer,
	"source_unit_price" numeric(18, 2),
	"notes" text,
	"created_by" integer,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "customers" (
	"id" serial PRIMARY KEY NOT NULL,
	"company_id" integer NOT NULL,
	"code" varchar(100) NOT NULL,
	"name" varchar(255) NOT NULL,
	"name_en" varchar(255),
	"type" varchar(50) DEFAULT 'customer' NOT NULL,
	"tax_id" varchar(100),
	"phone" varchar(50),
	"email" varchar(255),
	"address" text,
	"contact_person" varchar(255),
	"credit_limit" numeric(18, 2),
	"notes" text,
	"status" varchar(30) DEFAULT 'active' NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_by" integer,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "deliveries" (
	"id" serial PRIMARY KEY NOT NULL,
	"delivery_number" varchar(100) NOT NULL,
	"delivery_date" date NOT NULL,
	"sales_order_id" integer,
	"customer_id" integer NOT NULL,
	"product_id" integer NOT NULL,
	"warehouse_id" integer NOT NULL,
	"quantity" numeric(18, 3) NOT NULL,
	"driver_name" varchar(255),
	"vehicle_plate" varchar(100),
	"notes" text,
	"created_by" integer,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "deliveries_delivery_number_unique" UNIQUE("delivery_number")
);
--> statement-breakpoint
CREATE TABLE "document_numbering_settings" (
	"id" serial PRIMARY KEY NOT NULL,
	"doc_type" varchar(40) NOT NULL,
	"prefix" varchar(40) NOT NULL,
	"include_company" boolean DEFAULT true NOT NULL,
	"include_year" boolean DEFAULT true NOT NULL,
	"pad_length" integer DEFAULT 4 NOT NULL,
	"updated_by" varchar(255),
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "document_numbering_settings_doc_type_unique" UNIQUE("doc_type")
);
--> statement-breakpoint
CREATE TABLE "document_sequences" (
	"id" serial PRIMARY KEY NOT NULL,
	"company_key" varchar(20) NOT NULL,
	"prefix" varchar(20) NOT NULL,
	"year" integer NOT NULL,
	"last_value" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "exchange_houses" (
	"id" serial PRIMARY KEY NOT NULL,
	"code" varchar(100) NOT NULL,
	"name" varchar(255) NOT NULL,
	"phone" varchar(50),
	"whatsapp" varchar(50),
	"contact_person" varchar(255),
	"address" text,
	"kind" varchar(30) DEFAULT 'exchanger' NOT NULL,
	"location" varchar(255),
	"is_active" boolean DEFAULT true NOT NULL,
	"notes" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "exchange_houses_code_unique" UNIQUE("code")
);
--> statement-breakpoint
CREATE TABLE "exchange_rates" (
	"id" serial PRIMARY KEY NOT NULL,
	"from_currency" varchar(10) NOT NULL,
	"to_currency" varchar(10) NOT NULL,
	"rate" numeric(18, 6) NOT NULL,
	"date" date NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "exchange_transactions" (
	"id" serial PRIMARY KEY NOT NULL,
	"transaction_number" varchar(100) NOT NULL,
	"transaction_date" date NOT NULL,
	"exchange_house_id" integer NOT NULL,
	"company_id" integer NOT NULL,
	"transfer_number" varchar(100),
	"description" text,
	"counterparty" varchar(255),
	"received" numeric(18, 2),
	"paid" numeric(18, 2),
	"currency" varchar(10) NOT NULL,
	"balance" numeric(18, 2),
	"equivalent_aed" numeric(18, 2),
	"exchange_rate" numeric(18, 6),
	"notes" text,
	"created_by" integer,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "exchange_transactions_transaction_number_unique" UNIQUE("transaction_number")
);
--> statement-breakpoint
CREATE TABLE "expense_accounts" (
	"id" serial PRIMARY KEY NOT NULL,
	"company_id" integer NOT NULL,
	"book_code" varchar(50) DEFAULT 'goods' NOT NULL,
	"code" varchar(100),
	"name" varchar(255) NOT NULL,
	"category" varchar(255),
	"product_id" integer,
	"contract_id" integer,
	"party_id" integer,
	"notes" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "expense_books" (
	"id" serial PRIMARY KEY NOT NULL,
	"code" varchar(50) NOT NULL,
	"name" varchar(255) NOT NULL,
	"name_en" varchar(255),
	"kind" varchar(30) NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	CONSTRAINT "expense_books_code_unique" UNIQUE("code")
);
--> statement-breakpoint
CREATE TABLE "expense_entries" (
	"id" serial PRIMARY KEY NOT NULL,
	"company_id" integer NOT NULL,
	"book_code" varchar(50) NOT NULL,
	"account_id" integer,
	"entry_date" date NOT NULL,
	"counterparty" varchar(255),
	"details" text,
	"product_type" varchar(100),
	"product_name" varchar(255),
	"liters_per_bottle" numeric(18, 3),
	"bottles_per_carton" numeric(18, 3),
	"party_label" varchar(255),
	"party_id" integer,
	"contract_id" integer,
	"expense_type" varchar(100) NOT NULL,
	"taken" numeric(18, 2) DEFAULT '0' NOT NULL,
	"given" numeric(18, 2) DEFAULT '0' NOT NULL,
	"location" varchar(255),
	"status" varchar(50) DEFAULT 'ok' NOT NULL,
	"notes" text,
	"created_by" integer,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "foreign_arrivals" (
	"id" serial PRIMARY KEY NOT NULL,
	"arrival_number" varchar(100) NOT NULL,
	"party_id" integer NOT NULL,
	"contract_id" integer NOT NULL,
	"product_id" integer NOT NULL,
	"number_of_wagons" integer,
	"initial_weight" numeric(18, 3),
	"unloaded_wagons" integer,
	"unloaded_weight" numeric(18, 3),
	"shortage" numeric(18, 3),
	"arrival_location" varchar(255),
	"arrival_date" date,
	"notes" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "foreign_arrivals_arrival_number_unique" UNIQUE("arrival_number")
);
--> statement-breakpoint
CREATE TABLE "goods_arrivals" (
	"id" serial PRIMARY KEY NOT NULL,
	"arrival_number" varchar(100) NOT NULL,
	"arrival_date" date NOT NULL,
	"company_id" integer NOT NULL,
	"supplier_id" integer NOT NULL,
	"contract_id" integer,
	"product_id" integer NOT NULL,
	"warehouse_id" integer NOT NULL,
	"arrival_location" varchar(255),
	"wagon_number" varchar(100),
	"cmr_number" varchar(100),
	"cmr_weight" numeric(18, 3),
	"net_weight" numeric(18, 3) NOT NULL,
	"weight_difference" numeric(18, 3),
	"price_per_unit" numeric(18, 2) NOT NULL,
	"total_price" numeric(18, 2) NOT NULL,
	"currency" varchar(10) NOT NULL,
	"transport_cost" numeric(18, 2),
	"customs_cost" numeric(18, 2),
	"service_cost" numeric(18, 2),
	"unloading_cost" numeric(18, 2),
	"transfer_cost" numeric(18, 2),
	"commission_cost" numeric(18, 2),
	"storage_cost" numeric(18, 2),
	"weighing_cost" numeric(18, 2),
	"extraction_cost" numeric(18, 2),
	"misc_cost" numeric(18, 2),
	"total_expenses" numeric(18, 2),
	"notes" text,
	"created_by" integer,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "goods_arrivals_arrival_number_unique" UNIQUE("arrival_number")
);
--> statement-breakpoint
CREATE TABLE "goods_receipts" (
	"id" serial PRIMARY KEY NOT NULL,
	"number" varchar(100) NOT NULL,
	"purchase_order_id" integer NOT NULL,
	"company_key" varchar(20) NOT NULL,
	"supplier_id" integer NOT NULL,
	"warehouse_id" integer,
	"received_qty" numeric(18, 3) NOT NULL,
	"rejected_qty" numeric(18, 3) DEFAULT '0',
	"receipt_date" date NOT NULL,
	"stock_lot_id" integer,
	"transaction_id" integer,
	"status" varchar(40) DEFAULT 'approved' NOT NULL,
	"notes" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "goods_receipts_number_unique" UNIQUE("number")
);
--> statement-breakpoint
CREATE TABLE "goods_resales" (
	"id" serial PRIMARY KEY NOT NULL,
	"company_id" integer NOT NULL,
	"source_lot_id" integer NOT NULL,
	"source_customer_id" integer NOT NULL,
	"target_customer_id" integer NOT NULL,
	"product_id" integer NOT NULL,
	"quantity" numeric(18, 3) NOT NULL,
	"source_unit_price" numeric(18, 2) NOT NULL,
	"resale_unit_price" numeric(18, 2) NOT NULL,
	"profit_per_unit" numeric(18, 2) NOT NULL,
	"total_profit" numeric(18, 2) NOT NULL,
	"resale_date" date NOT NULL,
	"details" text,
	"notes" text,
	"created_by" integer,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "inventory" (
	"id" serial PRIMARY KEY NOT NULL,
	"warehouse_id" integer NOT NULL,
	"product_id" integer NOT NULL,
	"company_id" integer NOT NULL,
	"quantity" numeric(18, 3) DEFAULT '0' NOT NULL,
	"reserved_quantity" numeric(18, 3) DEFAULT '0' NOT NULL,
	"available_quantity" numeric(18, 3) DEFAULT '0' NOT NULL,
	"last_updated" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "journal_entries" (
	"id" serial PRIMARY KEY NOT NULL,
	"entry_number" varchar(100) NOT NULL,
	"entry_date" date NOT NULL,
	"date_jalali" varchar(32),
	"date_gregorian" varchar(32),
	"weekday" varchar(32),
	"company_id" integer NOT NULL,
	"payer" varchar(255),
	"receiver" varchar(255),
	"description" text NOT NULL,
	"amount" numeric(18, 2) DEFAULT '0' NOT NULL,
	"qty" numeric(18, 3),
	"unit" varchar(30),
	"currency" varchar(10) NOT NULL,
	"type" varchar(50) NOT NULL,
	"balance" numeric(18, 2),
	"customer_id" integer,
	"supplier_id" integer,
	"exchange_house_id" integer,
	"contract_id" integer,
	"warehouse_id" integer,
	"mark_h" boolean DEFAULT false NOT NULL,
	"mark_a" boolean DEFAULT false NOT NULL,
	"mark_n" boolean DEFAULT false NOT NULL,
	"mark_c" boolean DEFAULT false NOT NULL,
	"notes" text,
	"created_by" integer,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "journal_entries_entry_number_unique" UNIQUE("entry_number")
);
--> statement-breakpoint
CREATE TABLE "notification_preferences" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_key" varchar(120) NOT NULL,
	"rule_key" varchar(80) NOT NULL,
	"enabled" boolean DEFAULT true NOT NULL,
	"priority" varchar(20) DEFAULT 'info' NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "parties" (
	"id" serial PRIMARY KEY NOT NULL,
	"party_number" varchar(100) NOT NULL,
	"contract_id" integer NOT NULL,
	"unload_location" varchar(255),
	"number_of_wagons" integer,
	"quantity" numeric(18, 3) NOT NULL,
	"status" varchar(50) DEFAULT 'pending' NOT NULL,
	"arrival_date" date,
	"notes" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "parties_party_number_unique" UNIQUE("party_number")
);
--> statement-breakpoint
CREATE TABLE "product_categories" (
	"id" serial PRIMARY KEY NOT NULL,
	"code" varchar(50) NOT NULL,
	"name" varchar(255) NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "product_categories_code_unique" UNIQUE("code")
);
--> statement-breakpoint
CREATE TABLE "product_units" (
	"id" serial PRIMARY KEY NOT NULL,
	"code" varchar(50) NOT NULL,
	"name" varchar(255) NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "product_units_code_unique" UNIQUE("code")
);
--> statement-breakpoint
CREATE TABLE "products" (
	"id" serial PRIMARY KEY NOT NULL,
	"code" varchar(100) NOT NULL,
	"name" varchar(255) NOT NULL,
	"name_en" varchar(255),
	"category" varchar(100),
	"unit" varchar(50) NOT NULL,
	"description" text,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "products_code_unique" UNIQUE("code")
);
--> statement-breakpoint
CREATE TABLE "profit_loss_details" (
	"id" serial PRIMARY KEY NOT NULL,
	"contract_id" integer NOT NULL,
	"product_id" integer NOT NULL,
	"product_name" varchar(255) NOT NULL,
	"purchase_quantity" numeric(18, 3) NOT NULL,
	"purchase_amount" numeric(18, 2) NOT NULL,
	"avg_purchase_price" numeric(18, 2),
	"total_cost_price" numeric(18, 2),
	"foreign_transport_cost" numeric(18, 2),
	"bank_commission" numeric(18, 2),
	"railway_cost" numeric(18, 2),
	"truck_cost" numeric(18, 2),
	"storage_cost_foreign" numeric(18, 2),
	"foreign_customs" numeric(18, 2),
	"loading_cost" numeric(18, 2),
	"penalty_cost" numeric(18, 2),
	"other_foreign_costs" numeric(18, 2),
	"domestic_customs" numeric(18, 2),
	"telex_cost" numeric(18, 2),
	"land_cost" numeric(18, 2),
	"domestic_railway" numeric(18, 2),
	"petroleum_services" numeric(18, 2),
	"laboratory_cost" numeric(18, 2),
	"delay_penalty" numeric(18, 2),
	"port_services" numeric(18, 2),
	"domestic_transport" numeric(18, 2),
	"domestic_storage" numeric(18, 2),
	"commission_per_liter" numeric(18, 2),
	"weighing_fee" numeric(18, 2),
	"wagon_to_storage_transfer" numeric(18, 2),
	"oil_consumption" numeric(18, 2),
	"misc_expenses" numeric(18, 2),
	"contract_expenses" numeric(18, 2),
	"office_expenses" numeric(18, 2),
	"total_expenses" numeric(18, 2),
	"avg_cost_per_ton" numeric(18, 2),
	"sales_quantity" numeric(18, 3),
	"sales_amount" numeric(18, 2),
	"avg_sales_price" numeric(18, 2),
	"profit_loss_per_ton" numeric(18, 2),
	"total_profit_loss" numeric(18, 2),
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "purchase_invoices" (
	"id" serial PRIMARY KEY NOT NULL,
	"code" varchar(100) NOT NULL,
	"company_key" varchar(20) NOT NULL,
	"supplier_id" integer NOT NULL,
	"purchase_order_id" integer,
	"goods_receipt_id" integer,
	"contract_id" integer,
	"party_id" integer,
	"invoice_date" date NOT NULL,
	"due_date" date,
	"amount" numeric(18, 2) NOT NULL,
	"paid" numeric(18, 2) DEFAULT '0' NOT NULL,
	"balance" numeric(18, 2) NOT NULL,
	"currency" varchar(10) DEFAULT 'USD' NOT NULL,
	"status" varchar(40) DEFAULT 'approved' NOT NULL,
	"transaction_id" integer,
	"notes" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "purchase_orders" (
	"id" serial PRIMARY KEY NOT NULL,
	"code" varchar(100) NOT NULL,
	"chain_ref" varchar(100),
	"purchase_kind" varchar(40) DEFAULT 'normal' NOT NULL,
	"company_key" varchar(20) NOT NULL,
	"company_id" integer,
	"supplier_id" integer NOT NULL,
	"product_code" varchar(100) NOT NULL,
	"product_name" varchar(255),
	"qty" numeric(18, 3) NOT NULL,
	"unit" varchar(30) NOT NULL,
	"unit_price" numeric(18, 4) NOT NULL,
	"amount" numeric(18, 2) NOT NULL,
	"currency" varchar(10) DEFAULT 'USD' NOT NULL,
	"order_date" date NOT NULL,
	"expected_date" date,
	"status" varchar(40) DEFAULT 'pending' NOT NULL,
	"contract_id" integer,
	"notes" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "purchase_orders_code_unique" UNIQUE("code")
);
--> statement-breakpoint
CREATE TABLE "recycled_items" (
	"id" serial PRIMARY KEY NOT NULL,
	"entity_type" varchar(80) NOT NULL,
	"entity_id" varchar(80) NOT NULL,
	"entity_label" varchar(255) NOT NULL,
	"module" varchar(80) NOT NULL,
	"company_key" varchar(20),
	"snapshot" jsonb NOT NULL,
	"deleted_by" varchar(255),
	"deleted_at" timestamp DEFAULT now() NOT NULL,
	"reason" text,
	"permanently_deleted" boolean DEFAULT false NOT NULL,
	"restored_at" timestamp,
	"restored_by" varchar(255)
);
--> statement-breakpoint
CREATE TABLE "report_templates" (
	"id" serial PRIMARY KEY NOT NULL,
	"code" varchar(80) NOT NULL,
	"name" varchar(255) NOT NULL,
	"module" varchar(80) NOT NULL,
	"columns" jsonb NOT NULL,
	"layout" jsonb NOT NULL,
	"style" jsonb,
	"is_default" boolean DEFAULT false NOT NULL,
	"created_by" varchar(255),
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "report_templates_code_unique" UNIQUE("code")
);
--> statement-breakpoint
CREATE TABLE "representatives" (
	"id" serial PRIMARY KEY NOT NULL,
	"code" varchar(100) NOT NULL,
	"name" varchar(255) NOT NULL,
	"name_en" varchar(255),
	"phone" varchar(50),
	"region" varchar(255),
	"address" text,
	"is_active" boolean DEFAULT true NOT NULL,
	"notes" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "representatives_code_unique" UNIQUE("code")
);
--> statement-breakpoint
CREATE TABLE "sales_orders" (
	"id" serial PRIMARY KEY NOT NULL,
	"order_number" varchar(100) NOT NULL,
	"order_date" date NOT NULL,
	"company_id" integer NOT NULL,
	"customer_id" integer NOT NULL,
	"product_id" integer NOT NULL,
	"quantity" numeric(18, 3) NOT NULL,
	"price_per_unit" numeric(18, 2) NOT NULL,
	"total_amount" numeric(18, 2) NOT NULL,
	"currency" varchar(10) NOT NULL,
	"warehouse_id" integer,
	"delivery_date" date,
	"status" varchar(50) DEFAULT 'pending' NOT NULL,
	"notes" text,
	"created_by" integer,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	"source_customer_id" integer,
	"source_unit_price" numeric(18, 2),
	"customer_lot_id" integer,
	CONSTRAINT "sales_orders_order_number_unique" UNIQUE("order_number")
);
--> statement-breakpoint
CREATE TABLE "shipments" (
	"id" serial PRIMARY KEY NOT NULL,
	"cmr_number" varchar(100) NOT NULL,
	"company_id" integer NOT NULL,
	"company_key" varchar(20) NOT NULL,
	"contract_id" integer NOT NULL,
	"party_id" integer,
	"supplier_id" integer NOT NULL,
	"product_id" integer,
	"product_code" varchar(100),
	"origin" varchar(255),
	"border" varchar(255),
	"shipment_date" date,
	"expected_arrival" date,
	"arrival_date" date,
	"status" varchar(50) DEFAULT 'planned' NOT NULL,
	"documents" text,
	"notes" text,
	"created_by" integer,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "sms_messages" (
	"id" serial PRIMARY KEY NOT NULL,
	"recipient_type" varchar(40) NOT NULL,
	"recipient_name" varchar(255),
	"phone" varchar(50) NOT NULL,
	"message" text NOT NULL,
	"template_code" varchar(80),
	"status" varchar(30) DEFAULT 'queued' NOT NULL,
	"provider_response" text,
	"sent_by" varchar(255),
	"company_key" varchar(20),
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "sms_templates" (
	"id" serial PRIMARY KEY NOT NULL,
	"code" varchar(80) NOT NULL,
	"name" varchar(255) NOT NULL,
	"body" text NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "sms_templates_code_unique" UNIQUE("code")
);
--> statement-breakpoint
CREATE TABLE "stock_lots" (
	"id" serial PRIMARY KEY NOT NULL,
	"company_key" varchar(20) NOT NULL,
	"warehouse_id" integer NOT NULL,
	"product_code" varchar(100) NOT NULL,
	"product_name" varchar(255) NOT NULL,
	"unit" varchar(30) DEFAULT 'تن' NOT NULL,
	"qty" numeric(18, 3) DEFAULT '0' NOT NULL,
	"qty_original" numeric(18, 3) DEFAULT '0' NOT NULL,
	"sold_qty" numeric(18, 3) DEFAULT '0' NOT NULL,
	"reserved" numeric(18, 3) DEFAULT '0' NOT NULL,
	"unit_price" numeric(18, 4) DEFAULT '0',
	"landed_cost_per_unit" numeric(18, 4),
	"contract_id" integer,
	"party_id" integer,
	"wagon_id" integer,
	"shipment_id" integer,
	"supplier_id" integer,
	"source_transaction_id" integer,
	"status" varchar(20) DEFAULT 'active' NOT NULL,
	"received_date" date,
	"notes" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "stock_movements" (
	"id" serial PRIMARY KEY NOT NULL,
	"transaction_id" integer,
	"company_key" varchar(20) NOT NULL,
	"movement_type" varchar(40) NOT NULL,
	"warehouse_id" integer,
	"stock_lot_id" integer,
	"product_code" varchar(100),
	"product_name" varchar(255),
	"qty" numeric(18, 3) NOT NULL,
	"unit" varchar(30),
	"direction" varchar(10) NOT NULL,
	"notes" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "storage_cash_entries" (
	"id" serial PRIMARY KEY NOT NULL,
	"warehouse_id" integer NOT NULL,
	"company_id" integer NOT NULL,
	"entry_date" date NOT NULL,
	"rent_end_date" date,
	"counterparty" varchar(255),
	"details" text,
	"taken" numeric(18, 2) DEFAULT '0' NOT NULL,
	"given" numeric(18, 2) DEFAULT '0' NOT NULL,
	"location" varchar(255),
	"product_type" varchar(255),
	"notes" text,
	"wagon_stay_id" integer,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "storage_goods_moves" (
	"id" serial PRIMARY KEY NOT NULL,
	"warehouse_id" integer NOT NULL,
	"company_id" integer NOT NULL,
	"move_date" date NOT NULL,
	"kind" varchar(20) NOT NULL,
	"counterparty" varchar(255),
	"details" text,
	"product_name" varchar(255) NOT NULL,
	"product_code" varchar(100),
	"quantity" numeric(18, 3) NOT NULL,
	"unit" varchar(50) DEFAULT 'تن' NOT NULL,
	"party_label" varchar(255),
	"party_id" integer,
	"contract_id" integer,
	"notes" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "supplier_ledger" (
	"id" serial PRIMARY KEY NOT NULL,
	"transaction_date" date NOT NULL,
	"company_id" integer NOT NULL,
	"supplier_id" integer NOT NULL,
	"counterparty" varchar(255),
	"description" text,
	"contract_number" varchar(100),
	"product_id" integer,
	"location" varchar(255),
	"purchase_quantity" numeric(18, 3),
	"purchase_price" numeric(18, 2),
	"loading_quantity" numeric(18, 3),
	"goods_balance" numeric(18, 3),
	"amount" numeric(18, 2),
	"payment" numeric(18, 2),
	"cash_balance" numeric(18, 2),
	"driver_name" varchar(255),
	"vehicle_plate" varchar(100),
	"notes" text,
	"created_by" integer,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "suppliers" (
	"id" serial PRIMARY KEY NOT NULL,
	"company_id" integer NOT NULL,
	"code" varchar(100) NOT NULL,
	"name" varchar(255) NOT NULL,
	"name_en" varchar(255),
	"country" varchar(100),
	"tax_id" varchar(100),
	"phone" varchar(50),
	"email" varchar(255),
	"address" text,
	"contact_person" varchar(255),
	"notes" text,
	"status" varchar(30) DEFAULT 'active' NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_by" integer,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "system_settings" (
	"id" serial PRIMARY KEY NOT NULL,
	"key" varchar(120) NOT NULL,
	"value" jsonb NOT NULL,
	"updated_by" varchar(255),
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "system_settings_key_unique" UNIQUE("key")
);
--> statement-breakpoint
CREATE TABLE "transaction_allocations" (
	"id" serial PRIMARY KEY NOT NULL,
	"transaction_id" integer NOT NULL,
	"contract_id" integer,
	"contract_number" varchar(100),
	"invoice_id" integer,
	"invoice_number" varchar(100),
	"party_id" integer,
	"amount" numeric(18, 2) NOT NULL,
	"is_on_account" boolean DEFAULT false NOT NULL,
	"allocation_kind" varchar(30) DEFAULT 'contract',
	"notes" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "transaction_payment_lines" (
	"id" serial PRIMARY KEY NOT NULL,
	"transaction_id" integer NOT NULL,
	"method" varchar(40) NOT NULL,
	"account_label" varchar(255),
	"account_id" integer,
	"currency" varchar(10) DEFAULT 'USD' NOT NULL,
	"amount" numeric(18, 2) NOT NULL,
	"exchange_rate" numeric(18, 8),
	"base_amount" numeric(18, 2),
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" serial PRIMARY KEY NOT NULL,
	"email" varchar(255) NOT NULL,
	"password" text NOT NULL,
	"full_name" varchar(255) NOT NULL,
	"role" varchar(50) DEFAULT 'user' NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"must_change_password" boolean DEFAULT false NOT NULL,
	"failed_login_count" integer DEFAULT 0 NOT NULL,
	"locked_until" timestamp,
	"last_login_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "users_email_unique" UNIQUE("email")
);
--> statement-breakpoint
CREATE TABLE "wagon_rent_stays" (
	"id" serial PRIMARY KEY NOT NULL,
	"warehouse_id" integer NOT NULL,
	"company_id" integer NOT NULL,
	"start_date" date NOT NULL,
	"rent_end_date" date,
	"wagons" integer DEFAULT 0 NOT NULL,
	"daily_rate_per_wagon" numeric(18, 2) DEFAULT '0' NOT NULL,
	"daily_rate_per_ton" numeric(18, 4) DEFAULT '0' NOT NULL,
	"free_days" integer DEFAULT 0 NOT NULL,
	"quantity" numeric(18, 3) DEFAULT '0' NOT NULL,
	"unit" varchar(50) DEFAULT 'تن' NOT NULL,
	"product_type" varchar(255),
	"party_label" varchar(255),
	"party_id" integer,
	"location" varchar(255),
	"notes" text,
	"status" varchar(20) DEFAULT 'open' NOT NULL,
	"settled_entry_id" integer,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "wagons" (
	"id" serial PRIMARY KEY NOT NULL,
	"wagon_number" varchar(100) NOT NULL,
	"company_key" varchar(20) NOT NULL,
	"company_id" integer,
	"contract_id" integer NOT NULL,
	"party_id" integer,
	"shipment_id" integer,
	"supplier_id" integer,
	"product_code" varchar(100),
	"product_name" varchar(255),
	"unit" varchar(30) DEFAULT 'تن',
	"status" varchar(40) DEFAULT 'planned' NOT NULL,
	"origin_country" varchar(100),
	"origin_station" varchar(255),
	"border" varchar(255),
	"current_location" varchar(255),
	"origin_weight" numeric(18, 3) DEFAULT '0',
	"border_weight" numeric(18, 3) DEFAULT '0',
	"unloaded_weight" numeric(18, 3) DEFAULT '0',
	"waste_weight" numeric(18, 3) DEFAULT '0',
	"warehouse_id" integer,
	"loaded_at" date,
	"departed_at" date,
	"eta" date,
	"arrived_at" date,
	"unloaded_at" date,
	"unload_transaction_id" integer,
	"timeline" jsonb DEFAULT '[]'::jsonb,
	"notes" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "warehouses" (
	"id" serial PRIMARY KEY NOT NULL,
	"company_id" integer NOT NULL,
	"branch_id" integer,
	"code" varchar(50),
	"name" varchar(255) NOT NULL,
	"location" varchar(255),
	"capacity" numeric(18, 2),
	"unit" varchar(50),
	"type" varchar(100),
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "accounting_voucher_lines" ADD CONSTRAINT "accounting_voucher_lines_voucher_id_accounting_vouchers_id_fk" FOREIGN KEY ("voucher_id") REFERENCES "public"."accounting_vouchers"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "accounting_vouchers" ADD CONSTRAINT "accounting_vouchers_company_id_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "accounting_vouchers" ADD CONSTRAINT "accounting_vouchers_transaction_id_business_transactions_id_fk" FOREIGN KEY ("transaction_id") REFERENCES "public"."business_transactions"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "accounting_vouchers" ADD CONSTRAINT "accounting_vouchers_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "activity_log" ADD CONSTRAINT "activity_log_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "audit_events" ADD CONSTRAINT "audit_events_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "audit_events" ADD CONSTRAINT "audit_events_transaction_id_business_transactions_id_fk" FOREIGN KEY ("transaction_id") REFERENCES "public"."business_transactions"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "branches" ADD CONSTRAINT "branches_company_id_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "business_transactions" ADD CONSTRAINT "business_transactions_company_id_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "business_transactions" ADD CONSTRAINT "business_transactions_customer_id_customers_id_fk" FOREIGN KEY ("customer_id") REFERENCES "public"."customers"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "business_transactions" ADD CONSTRAINT "business_transactions_supplier_id_suppliers_id_fk" FOREIGN KEY ("supplier_id") REFERENCES "public"."suppliers"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "business_transactions" ADD CONSTRAINT "business_transactions_contract_id_contracts_id_fk" FOREIGN KEY ("contract_id") REFERENCES "public"."contracts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "business_transactions" ADD CONSTRAINT "business_transactions_party_id_parties_id_fk" FOREIGN KEY ("party_id") REFERENCES "public"."parties"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "business_transactions" ADD CONSTRAINT "business_transactions_warehouse_id_warehouses_id_fk" FOREIGN KEY ("warehouse_id") REFERENCES "public"."warehouses"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "business_transactions" ADD CONSTRAINT "business_transactions_exchange_house_id_exchange_houses_id_fk" FOREIGN KEY ("exchange_house_id") REFERENCES "public"."exchange_houses"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "business_transactions" ADD CONSTRAINT "business_transactions_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "business_transactions" ADD CONSTRAINT "business_transactions_approved_by_users_id_fk" FOREIGN KEY ("approved_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cash_accounts" ADD CONSTRAINT "cash_accounts_company_id_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contracts" ADD CONSTRAINT "contracts_company_id_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contracts" ADD CONSTRAINT "contracts_supplier_id_suppliers_id_fk" FOREIGN KEY ("supplier_id") REFERENCES "public"."suppliers"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contracts" ADD CONSTRAINT "contracts_product_id_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contracts" ADD CONSTRAINT "contracts_currency_currencies_code_fk" FOREIGN KEY ("currency") REFERENCES "public"."currencies"("code") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contracts" ADD CONSTRAINT "contracts_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "customer_goods_lots" ADD CONSTRAINT "customer_goods_lots_company_id_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "customer_goods_lots" ADD CONSTRAINT "customer_goods_lots_customer_id_customers_id_fk" FOREIGN KEY ("customer_id") REFERENCES "public"."customers"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "customer_goods_lots" ADD CONSTRAINT "customer_goods_lots_product_id_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "customer_goods_lots" ADD CONSTRAINT "customer_goods_lots_sales_order_id_sales_orders_id_fk" FOREIGN KEY ("sales_order_id") REFERENCES "public"."sales_orders"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "customer_ledger" ADD CONSTRAINT "customer_ledger_company_id_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "customer_ledger" ADD CONSTRAINT "customer_ledger_customer_id_customers_id_fk" FOREIGN KEY ("customer_id") REFERENCES "public"."customers"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "customer_ledger" ADD CONSTRAINT "customer_ledger_product_id_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "customer_ledger" ADD CONSTRAINT "customer_ledger_warehouse_id_warehouses_id_fk" FOREIGN KEY ("warehouse_id") REFERENCES "public"."warehouses"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "customer_ledger" ADD CONSTRAINT "customer_ledger_related_customer_id_customers_id_fk" FOREIGN KEY ("related_customer_id") REFERENCES "public"."customers"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "customer_ledger" ADD CONSTRAINT "customer_ledger_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "customers" ADD CONSTRAINT "customers_company_id_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "customers" ADD CONSTRAINT "customers_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "deliveries" ADD CONSTRAINT "deliveries_sales_order_id_sales_orders_id_fk" FOREIGN KEY ("sales_order_id") REFERENCES "public"."sales_orders"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "deliveries" ADD CONSTRAINT "deliveries_customer_id_customers_id_fk" FOREIGN KEY ("customer_id") REFERENCES "public"."customers"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "deliveries" ADD CONSTRAINT "deliveries_product_id_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "deliveries" ADD CONSTRAINT "deliveries_warehouse_id_warehouses_id_fk" FOREIGN KEY ("warehouse_id") REFERENCES "public"."warehouses"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "deliveries" ADD CONSTRAINT "deliveries_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "exchange_rates" ADD CONSTRAINT "exchange_rates_from_currency_currencies_code_fk" FOREIGN KEY ("from_currency") REFERENCES "public"."currencies"("code") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "exchange_rates" ADD CONSTRAINT "exchange_rates_to_currency_currencies_code_fk" FOREIGN KEY ("to_currency") REFERENCES "public"."currencies"("code") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "exchange_transactions" ADD CONSTRAINT "exchange_transactions_exchange_house_id_exchange_houses_id_fk" FOREIGN KEY ("exchange_house_id") REFERENCES "public"."exchange_houses"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "exchange_transactions" ADD CONSTRAINT "exchange_transactions_company_id_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "exchange_transactions" ADD CONSTRAINT "exchange_transactions_currency_currencies_code_fk" FOREIGN KEY ("currency") REFERENCES "public"."currencies"("code") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "exchange_transactions" ADD CONSTRAINT "exchange_transactions_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "expense_accounts" ADD CONSTRAINT "expense_accounts_company_id_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "expense_accounts" ADD CONSTRAINT "expense_accounts_product_id_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "expense_accounts" ADD CONSTRAINT "expense_accounts_contract_id_contracts_id_fk" FOREIGN KEY ("contract_id") REFERENCES "public"."contracts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "expense_accounts" ADD CONSTRAINT "expense_accounts_party_id_parties_id_fk" FOREIGN KEY ("party_id") REFERENCES "public"."parties"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "expense_entries" ADD CONSTRAINT "expense_entries_company_id_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "expense_entries" ADD CONSTRAINT "expense_entries_account_id_expense_accounts_id_fk" FOREIGN KEY ("account_id") REFERENCES "public"."expense_accounts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "expense_entries" ADD CONSTRAINT "expense_entries_party_id_parties_id_fk" FOREIGN KEY ("party_id") REFERENCES "public"."parties"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "expense_entries" ADD CONSTRAINT "expense_entries_contract_id_contracts_id_fk" FOREIGN KEY ("contract_id") REFERENCES "public"."contracts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "expense_entries" ADD CONSTRAINT "expense_entries_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "foreign_arrivals" ADD CONSTRAINT "foreign_arrivals_party_id_parties_id_fk" FOREIGN KEY ("party_id") REFERENCES "public"."parties"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "foreign_arrivals" ADD CONSTRAINT "foreign_arrivals_contract_id_contracts_id_fk" FOREIGN KEY ("contract_id") REFERENCES "public"."contracts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "foreign_arrivals" ADD CONSTRAINT "foreign_arrivals_product_id_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "goods_arrivals" ADD CONSTRAINT "goods_arrivals_company_id_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "goods_arrivals" ADD CONSTRAINT "goods_arrivals_supplier_id_suppliers_id_fk" FOREIGN KEY ("supplier_id") REFERENCES "public"."suppliers"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "goods_arrivals" ADD CONSTRAINT "goods_arrivals_contract_id_contracts_id_fk" FOREIGN KEY ("contract_id") REFERENCES "public"."contracts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "goods_arrivals" ADD CONSTRAINT "goods_arrivals_product_id_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "goods_arrivals" ADD CONSTRAINT "goods_arrivals_warehouse_id_warehouses_id_fk" FOREIGN KEY ("warehouse_id") REFERENCES "public"."warehouses"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "goods_arrivals" ADD CONSTRAINT "goods_arrivals_currency_currencies_code_fk" FOREIGN KEY ("currency") REFERENCES "public"."currencies"("code") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "goods_arrivals" ADD CONSTRAINT "goods_arrivals_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "goods_receipts" ADD CONSTRAINT "goods_receipts_purchase_order_id_purchase_orders_id_fk" FOREIGN KEY ("purchase_order_id") REFERENCES "public"."purchase_orders"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "goods_receipts" ADD CONSTRAINT "goods_receipts_supplier_id_suppliers_id_fk" FOREIGN KEY ("supplier_id") REFERENCES "public"."suppliers"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "goods_receipts" ADD CONSTRAINT "goods_receipts_warehouse_id_warehouses_id_fk" FOREIGN KEY ("warehouse_id") REFERENCES "public"."warehouses"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "goods_receipts" ADD CONSTRAINT "goods_receipts_stock_lot_id_stock_lots_id_fk" FOREIGN KEY ("stock_lot_id") REFERENCES "public"."stock_lots"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "goods_receipts" ADD CONSTRAINT "goods_receipts_transaction_id_business_transactions_id_fk" FOREIGN KEY ("transaction_id") REFERENCES "public"."business_transactions"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "goods_resales" ADD CONSTRAINT "goods_resales_company_id_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "goods_resales" ADD CONSTRAINT "goods_resales_source_lot_id_customer_goods_lots_id_fk" FOREIGN KEY ("source_lot_id") REFERENCES "public"."customer_goods_lots"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "goods_resales" ADD CONSTRAINT "goods_resales_source_customer_id_customers_id_fk" FOREIGN KEY ("source_customer_id") REFERENCES "public"."customers"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "goods_resales" ADD CONSTRAINT "goods_resales_target_customer_id_customers_id_fk" FOREIGN KEY ("target_customer_id") REFERENCES "public"."customers"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "goods_resales" ADD CONSTRAINT "goods_resales_product_id_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "goods_resales" ADD CONSTRAINT "goods_resales_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inventory" ADD CONSTRAINT "inventory_warehouse_id_warehouses_id_fk" FOREIGN KEY ("warehouse_id") REFERENCES "public"."warehouses"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inventory" ADD CONSTRAINT "inventory_product_id_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inventory" ADD CONSTRAINT "inventory_company_id_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "journal_entries" ADD CONSTRAINT "journal_entries_company_id_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "journal_entries" ADD CONSTRAINT "journal_entries_currency_currencies_code_fk" FOREIGN KEY ("currency") REFERENCES "public"."currencies"("code") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "journal_entries" ADD CONSTRAINT "journal_entries_customer_id_customers_id_fk" FOREIGN KEY ("customer_id") REFERENCES "public"."customers"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "journal_entries" ADD CONSTRAINT "journal_entries_supplier_id_suppliers_id_fk" FOREIGN KEY ("supplier_id") REFERENCES "public"."suppliers"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "journal_entries" ADD CONSTRAINT "journal_entries_contract_id_contracts_id_fk" FOREIGN KEY ("contract_id") REFERENCES "public"."contracts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "journal_entries" ADD CONSTRAINT "journal_entries_warehouse_id_warehouses_id_fk" FOREIGN KEY ("warehouse_id") REFERENCES "public"."warehouses"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "journal_entries" ADD CONSTRAINT "journal_entries_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "parties" ADD CONSTRAINT "parties_contract_id_contracts_id_fk" FOREIGN KEY ("contract_id") REFERENCES "public"."contracts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "profit_loss_details" ADD CONSTRAINT "profit_loss_details_contract_id_contracts_id_fk" FOREIGN KEY ("contract_id") REFERENCES "public"."contracts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "profit_loss_details" ADD CONSTRAINT "profit_loss_details_product_id_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchase_invoices" ADD CONSTRAINT "purchase_invoices_supplier_id_suppliers_id_fk" FOREIGN KEY ("supplier_id") REFERENCES "public"."suppliers"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchase_invoices" ADD CONSTRAINT "purchase_invoices_purchase_order_id_purchase_orders_id_fk" FOREIGN KEY ("purchase_order_id") REFERENCES "public"."purchase_orders"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchase_invoices" ADD CONSTRAINT "purchase_invoices_goods_receipt_id_goods_receipts_id_fk" FOREIGN KEY ("goods_receipt_id") REFERENCES "public"."goods_receipts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchase_invoices" ADD CONSTRAINT "purchase_invoices_contract_id_contracts_id_fk" FOREIGN KEY ("contract_id") REFERENCES "public"."contracts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchase_invoices" ADD CONSTRAINT "purchase_invoices_party_id_parties_id_fk" FOREIGN KEY ("party_id") REFERENCES "public"."parties"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchase_invoices" ADD CONSTRAINT "purchase_invoices_transaction_id_business_transactions_id_fk" FOREIGN KEY ("transaction_id") REFERENCES "public"."business_transactions"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchase_orders" ADD CONSTRAINT "purchase_orders_company_id_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchase_orders" ADD CONSTRAINT "purchase_orders_supplier_id_suppliers_id_fk" FOREIGN KEY ("supplier_id") REFERENCES "public"."suppliers"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchase_orders" ADD CONSTRAINT "purchase_orders_contract_id_contracts_id_fk" FOREIGN KEY ("contract_id") REFERENCES "public"."contracts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sales_orders" ADD CONSTRAINT "sales_orders_company_id_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sales_orders" ADD CONSTRAINT "sales_orders_customer_id_customers_id_fk" FOREIGN KEY ("customer_id") REFERENCES "public"."customers"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sales_orders" ADD CONSTRAINT "sales_orders_product_id_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sales_orders" ADD CONSTRAINT "sales_orders_currency_currencies_code_fk" FOREIGN KEY ("currency") REFERENCES "public"."currencies"("code") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sales_orders" ADD CONSTRAINT "sales_orders_warehouse_id_warehouses_id_fk" FOREIGN KEY ("warehouse_id") REFERENCES "public"."warehouses"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sales_orders" ADD CONSTRAINT "sales_orders_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sales_orders" ADD CONSTRAINT "sales_orders_source_customer_id_customers_id_fk" FOREIGN KEY ("source_customer_id") REFERENCES "public"."customers"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shipments" ADD CONSTRAINT "shipments_company_id_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shipments" ADD CONSTRAINT "shipments_contract_id_contracts_id_fk" FOREIGN KEY ("contract_id") REFERENCES "public"."contracts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shipments" ADD CONSTRAINT "shipments_party_id_parties_id_fk" FOREIGN KEY ("party_id") REFERENCES "public"."parties"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shipments" ADD CONSTRAINT "shipments_supplier_id_suppliers_id_fk" FOREIGN KEY ("supplier_id") REFERENCES "public"."suppliers"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shipments" ADD CONSTRAINT "shipments_product_id_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shipments" ADD CONSTRAINT "shipments_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stock_lots" ADD CONSTRAINT "stock_lots_warehouse_id_warehouses_id_fk" FOREIGN KEY ("warehouse_id") REFERENCES "public"."warehouses"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stock_lots" ADD CONSTRAINT "stock_lots_contract_id_contracts_id_fk" FOREIGN KEY ("contract_id") REFERENCES "public"."contracts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stock_lots" ADD CONSTRAINT "stock_lots_party_id_parties_id_fk" FOREIGN KEY ("party_id") REFERENCES "public"."parties"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stock_lots" ADD CONSTRAINT "stock_lots_wagon_id_wagons_id_fk" FOREIGN KEY ("wagon_id") REFERENCES "public"."wagons"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stock_lots" ADD CONSTRAINT "stock_lots_shipment_id_shipments_id_fk" FOREIGN KEY ("shipment_id") REFERENCES "public"."shipments"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stock_lots" ADD CONSTRAINT "stock_lots_supplier_id_suppliers_id_fk" FOREIGN KEY ("supplier_id") REFERENCES "public"."suppliers"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stock_lots" ADD CONSTRAINT "stock_lots_source_transaction_id_business_transactions_id_fk" FOREIGN KEY ("source_transaction_id") REFERENCES "public"."business_transactions"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stock_movements" ADD CONSTRAINT "stock_movements_transaction_id_business_transactions_id_fk" FOREIGN KEY ("transaction_id") REFERENCES "public"."business_transactions"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stock_movements" ADD CONSTRAINT "stock_movements_warehouse_id_warehouses_id_fk" FOREIGN KEY ("warehouse_id") REFERENCES "public"."warehouses"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "storage_cash_entries" ADD CONSTRAINT "storage_cash_entries_warehouse_id_warehouses_id_fk" FOREIGN KEY ("warehouse_id") REFERENCES "public"."warehouses"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "storage_cash_entries" ADD CONSTRAINT "storage_cash_entries_company_id_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "storage_goods_moves" ADD CONSTRAINT "storage_goods_moves_warehouse_id_warehouses_id_fk" FOREIGN KEY ("warehouse_id") REFERENCES "public"."warehouses"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "storage_goods_moves" ADD CONSTRAINT "storage_goods_moves_company_id_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "storage_goods_moves" ADD CONSTRAINT "storage_goods_moves_party_id_parties_id_fk" FOREIGN KEY ("party_id") REFERENCES "public"."parties"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "storage_goods_moves" ADD CONSTRAINT "storage_goods_moves_contract_id_contracts_id_fk" FOREIGN KEY ("contract_id") REFERENCES "public"."contracts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "supplier_ledger" ADD CONSTRAINT "supplier_ledger_company_id_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "supplier_ledger" ADD CONSTRAINT "supplier_ledger_supplier_id_suppliers_id_fk" FOREIGN KEY ("supplier_id") REFERENCES "public"."suppliers"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "supplier_ledger" ADD CONSTRAINT "supplier_ledger_product_id_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "supplier_ledger" ADD CONSTRAINT "supplier_ledger_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "suppliers" ADD CONSTRAINT "suppliers_company_id_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "suppliers" ADD CONSTRAINT "suppliers_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transaction_allocations" ADD CONSTRAINT "transaction_allocations_transaction_id_business_transactions_id_fk" FOREIGN KEY ("transaction_id") REFERENCES "public"."business_transactions"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transaction_allocations" ADD CONSTRAINT "transaction_allocations_contract_id_contracts_id_fk" FOREIGN KEY ("contract_id") REFERENCES "public"."contracts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transaction_allocations" ADD CONSTRAINT "transaction_allocations_party_id_parties_id_fk" FOREIGN KEY ("party_id") REFERENCES "public"."parties"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transaction_payment_lines" ADD CONSTRAINT "transaction_payment_lines_transaction_id_business_transactions_id_fk" FOREIGN KEY ("transaction_id") REFERENCES "public"."business_transactions"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "wagon_rent_stays" ADD CONSTRAINT "wagon_rent_stays_warehouse_id_warehouses_id_fk" FOREIGN KEY ("warehouse_id") REFERENCES "public"."warehouses"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "wagon_rent_stays" ADD CONSTRAINT "wagon_rent_stays_company_id_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "wagon_rent_stays" ADD CONSTRAINT "wagon_rent_stays_party_id_parties_id_fk" FOREIGN KEY ("party_id") REFERENCES "public"."parties"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "wagons" ADD CONSTRAINT "wagons_company_id_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "wagons" ADD CONSTRAINT "wagons_contract_id_contracts_id_fk" FOREIGN KEY ("contract_id") REFERENCES "public"."contracts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "wagons" ADD CONSTRAINT "wagons_party_id_parties_id_fk" FOREIGN KEY ("party_id") REFERENCES "public"."parties"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "wagons" ADD CONSTRAINT "wagons_shipment_id_shipments_id_fk" FOREIGN KEY ("shipment_id") REFERENCES "public"."shipments"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "wagons" ADD CONSTRAINT "wagons_supplier_id_suppliers_id_fk" FOREIGN KEY ("supplier_id") REFERENCES "public"."suppliers"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "wagons" ADD CONSTRAINT "wagons_warehouse_id_warehouses_id_fk" FOREIGN KEY ("warehouse_id") REFERENCES "public"."warehouses"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "wagons" ADD CONSTRAINT "wagons_unload_transaction_id_business_transactions_id_fk" FOREIGN KEY ("unload_transaction_id") REFERENCES "public"."business_transactions"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "warehouses" ADD CONSTRAINT "warehouses_company_id_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "warehouses" ADD CONSTRAINT "warehouses_branch_id_branches_id_fk" FOREIGN KEY ("branch_id") REFERENCES "public"."branches"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "accounting_voucher_lines_voucher_idx" ON "accounting_voucher_lines" USING btree ("voucher_id");--> statement-breakpoint
CREATE INDEX "accounting_voucher_lines_account_idx" ON "accounting_voucher_lines" USING btree ("account_code");--> statement-breakpoint
CREATE INDEX "accounting_vouchers_txn_idx" ON "accounting_vouchers" USING btree ("transaction_id");--> statement-breakpoint
CREATE INDEX "accounting_vouchers_date_idx" ON "accounting_vouchers" USING btree ("company_key","voucher_date");--> statement-breakpoint
CREATE INDEX "admin_notes_reminder_idx" ON "admin_notes" USING btree ("reminder_at");--> statement-breakpoint
CREATE INDEX "admin_notes_created_idx" ON "admin_notes" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "approval_requests_status_idx" ON "approval_requests" USING btree ("status");--> statement-breakpoint
CREATE INDEX "approval_requests_requested_idx" ON "approval_requests" USING btree ("requested_at");--> statement-breakpoint
CREATE INDEX "audit_events_entity_idx" ON "audit_events" USING btree ("entity_type","entity_id");--> statement-breakpoint
CREATE INDEX "audit_events_txn_idx" ON "audit_events" USING btree ("transaction_id");--> statement-breakpoint
CREATE INDEX "audit_events_created_idx" ON "audit_events" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "background_jobs_type_status_idx" ON "background_jobs" USING btree ("job_type","status");--> statement-breakpoint
CREATE INDEX "background_jobs_created_idx" ON "background_jobs" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "backup_records_created_idx" ON "backup_records" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "backup_records_status_idx" ON "backup_records" USING btree ("status");--> statement-breakpoint
CREATE UNIQUE INDEX "cash_accounts_code_company_uidx" ON "cash_accounts" USING btree ("company_key","code");--> statement-breakpoint
CREATE INDEX "currency_rate_history_code_idx" ON "currency_rate_history" USING btree ("currency_code");--> statement-breakpoint
CREATE INDEX "currency_rate_history_created_idx" ON "currency_rate_history" USING btree ("created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "customers_code_company_uidx" ON "customers" USING btree ("company_id","code");--> statement-breakpoint
CREATE UNIQUE INDEX "purchase_invoices_supplier_code_uidx" ON "purchase_invoices" USING btree ("supplier_id","code");--> statement-breakpoint
CREATE INDEX "purchase_invoices_supplier_date_idx" ON "purchase_invoices" USING btree ("supplier_id","invoice_date");--> statement-breakpoint
CREATE INDEX "recycled_items_entity_idx" ON "recycled_items" USING btree ("entity_type","entity_id");--> statement-breakpoint
CREATE INDEX "recycled_items_deleted_idx" ON "recycled_items" USING btree ("deleted_at");--> statement-breakpoint
CREATE INDEX "report_templates_module_idx" ON "report_templates" USING btree ("module");--> statement-breakpoint
CREATE UNIQUE INDEX "shipments_cmr_company_uidx" ON "shipments" USING btree ("company_key","cmr_number");--> statement-breakpoint
CREATE INDEX "shipments_contract_idx" ON "shipments" USING btree ("contract_id");--> statement-breakpoint
CREATE INDEX "shipments_party_idx" ON "shipments" USING btree ("party_id");--> statement-breakpoint
CREATE INDEX "sms_messages_created_idx" ON "sms_messages" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "stock_lots_wh_product_idx" ON "stock_lots" USING btree ("warehouse_id","product_code");--> statement-breakpoint
CREATE INDEX "stock_lots_contract_idx" ON "stock_lots" USING btree ("contract_id");--> statement-breakpoint
CREATE UNIQUE INDEX "suppliers_code_company_uidx" ON "suppliers" USING btree ("company_id","code");--> statement-breakpoint
CREATE UNIQUE INDEX "wagons_number_company_uidx" ON "wagons" USING btree ("company_key","wagon_number");--> statement-breakpoint
CREATE INDEX "wagons_status_idx" ON "wagons" USING btree ("status");--> statement-breakpoint
CREATE INDEX "wagons_contract_idx" ON "wagons" USING btree ("contract_id");--> statement-breakpoint
CREATE INDEX "wagons_party_idx" ON "wagons" USING btree ("party_id");