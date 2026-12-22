export interface TimeSlot {
	id: string;
	label: string;
	start: string;
	end: string;
	enabled: boolean;
	/** Weekdays this slot runs on, 0 = Sunday. Empty array means every day. */
	weekdays: number[];
	/** ISO dates this slot is pinned to. Non-empty overrides the weekday rules. */
	dates: string[];
	/** Maximum orders in this slot per day. 0 = unlimited. */
	capacity: number;
}

/** Mirrors Flexa\Delivery\Support\Settings::schema() field for field. */
export interface DeliverySettings {
	enabled: boolean;
	date_required: boolean;
	slots_enabled: boolean;
	slot_required: boolean;
	/** Only ask for a delivery date when the cart actually ships. */
	require_shipping: boolean;
	/** Open the picker on the first available date instead of blank. */
	auto_select_first: boolean;

	min_lead_hours: number;
	/** Daily order cut-off as HH:MM; empty string disables it. */
	cutoff_time: string;
	max_days_ahead: number;
	estimate_enabled: boolean;
	estimate_min_days: number;
	estimate_max_days: number;
	/** Maximum deliveries accepted on one date. 0 = unlimited. */
	max_orders_per_day: number;
	blocked_weekdays: number[];
	blocked_dates: string[];
	/** MM-DD entries closed in every year. */
	blocked_recurring: string[];
	/** Display-only names, keyed by a date or an MM-DD. Never affects availability. */
	blocked_labels: Record< string, string >;
	/** ISO date => slot ids closed on that date. A whole-day close is blocked_dates. */
	slot_date_blocks: SlotDateBlocks;
	time_slots: TimeSlot[];
	delivery_rules: DeliveryRule[];
	slot_fees: Record<string, number>;
	weekday_fees: Record<string, number>;
	delivery_fee_taxable: boolean;
	fees_on_pickup: boolean;
	delivery_enabled: boolean;
	pickup_enabled: boolean;
	fulfillment_mode: FulfillmentMode;
	pickup_locations: PickupLocation[];

	auto_inject_checkout: boolean;
	classic_hook: string;
	date_label: string;
	slot_label: string;
	date_display_format: string;
	/** How each time slot reads to a shopper on the storefront. */
	slot_display_mode: SlotDisplayMode;
	/** Which control the storefront offers the slots with. */
	slot_input_style: SlotInputStyle;

	show_in_cart: boolean;
	show_in_thankyou: boolean;
	show_in_emails: boolean;
	show_admin_column: boolean;

	reminder_email: boolean;
	/** How many days before delivery the reminder goes out. 0 = same day. */
	reminder_days: number;
	notify_date_change: boolean;
}

export interface DeliveryRule {
	product_ids: number[];
	category_ids: number[];
	shipping_methods: string[];
	shipping_zone_ids: number[];
	slot_ids: string[];
}

export interface PickupLocation { id: string; label: string; /** Street address shown under the name; also the order's pickup address. */ address?: string; slot_ids: string[]; capacity: number; }

export type SlotDisplayMode = 'label' | 'time' | 'both';

export type SlotDateBlocks = Record< string, string[] >;

export type SlotInputStyle = 'auto' | 'radio' | 'dropdown';

export interface SettingsResponse {
	settings: DeliverySettings;
	classicHooks: string[];
}

export interface AdminBootstrap {
	restUrl: string;
	nonce: string;
	mountId: string;
	adminTheme: 'light' | 'dark';
	weekdays: string[];
	/** WordPress' translated abbreviations, e.g. "Mon" / "T2"; 0 = Sunday. */
	weekdaysShort: string[];
	/** WordPress' translated initials, e.g. "M"; 0 = Sunday. */
	weekdaysInitial: string[];
	dateFormat: string;
	startOfWeek: number;
	schema: string[];
	storeCountry: string;
	/** Which submenu page this load is; both share the bundle. */
	view: 'settings' | 'operations';
	/** Site-timezone today, Y-m-d. */
	today: string;
	pages: { settings: string; operations: string };
	/** Nonced admin-post link; append &date= and &format=. */
	exportUrl: string;
}

export type ToastTone = 'success' | 'error';

export interface Toast {
	id: number;
	tone: ToastTone;
	message: string;
}

/** Who asks "delivery or pickup": this plugin, or WooCommerce's shipping options. */
export type FulfillmentMode = 'plugin' | 'woocommerce';
