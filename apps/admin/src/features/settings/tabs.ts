import {
	Settings2,
	CalendarClock,
	Clock4,
	CalendarX2,
	Eye,
	BellRing,
	SlidersHorizontal,
	GitMerge,
	BadgeDollarSign,
	MapPin,
	CalendarDays,
	Truck,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { __, _n, sprintf } from '@/lib/i18n';
import type { DeliverySettings } from '@/types';

export type GroupId = 'schedule' | 'fulfillment' | 'look' | 'system';

export interface TabTag {
	label: string;
	tone: 'brand' | 'muted' | 'warn';
}

export interface Group {
	id: GroupId;
	label: string;
	description: string;
	icon: LucideIcon;
}

export const GROUPS: Group[] = [
	{ id: 'schedule', label: __( 'Schedule' ), description: __( 'Which days and times customers can choose.' ), icon: CalendarDays },
	{ id: 'fulfillment', label: __( 'Delivery & pickup' ), description: __( 'How orders reach customers, what it costs, and per-product limits.' ), icon: Truck },
	{ id: 'look', label: __( 'Display & emails' ), description: __( 'What customers read at checkout and in their emails.' ), icon: Eye },
	{ id: 'system', label: __( 'Advanced' ), description: __( 'Where the picker is placed, and how to start over.' ), icon: SlidersHorizontal },
];

const brand = ( label: string ): TabTag => ( { label, tone: 'brand' } );
const off = (): TabTag => ( { label: __( 'Off' ), tone: 'muted' } );

export interface Tab {
	id: string;
	label: string;
	/** Short line under the label in the section nav. */
	hint: string;
	description: string;
	icon: LucideIcon;
	/** Which settings fields belong to this section — drives the unsaved dot. */
	fields: Array< keyof DeliverySettings >;
	/** The top tab this section sits under. */
	group: GroupId;
	/** Whether the storefront preview is worth showing next to this section. */
	preview?: boolean;
	/**
	 * A short status shown in the side list, only when it tells the admin
	 * something: "3 slots", "Off", or a warning when a section still needs setup.
	 */
	tag?: ( draft: DeliverySettings ) => TabTag | null;
}

export const TABS: Tab[] = [
	{
		id: 'general', group: 'schedule', preview: true, hint: __( 'Picker & checkout' ),
		label: __( 'General' ),
		description: __( 'Turn the picker on and decide where it appears at checkout.' ),
		icon: Settings2,
		fields: [
			'enabled',
			'date_required',
			'slots_enabled',
			'slot_required',
			'require_shipping',
			'auto_select_first',
			'auto_inject_checkout',
			'classic_hook',
		],
	},
	{
		id: 'availability', group: 'schedule', preview: true, hint: __( 'Notice & booking window' ),
		label: __( 'Availability' ),
		description: __( 'Lead time, how far ahead customers can book, and closed weekdays.' ),
		icon: CalendarClock,
		fields: [ 'min_lead_hours', 'max_days_ahead', 'blocked_weekdays' ],
	},
	{
		id: 'slots', group: 'schedule', preview: true, tag: ( d ) => ! d.slots_enabled ? off() : d.time_slots.length === 0 ? { label: __( 'Not set up' ), tone: 'warn' } : brand( sprintf( _n( '%d slot', '%d slots', d.time_slots.length ), d.time_slots.length ) ), hint: __( 'Delivery windows' ),
		label: __( 'Time slots' ),
		description: __( 'The delivery windows customers choose between.' ),
		icon: Clock4,
		fields: [ 'time_slots' ],
	},
	{
		id: 'blocked', group: 'schedule', preview: true, tag: ( d ) => { const n = ( d.blocked_dates ?? [] ).length + ( d.blocked_recurring ?? [] ).length; return n ? brand( sprintf( _n( '%d closed day', '%d closed days', n ), n ) ) : null; }, hint: __( 'Closed & special days' ),
		label: __( 'Holidays' ),
		description: __( 'Days you close, and days you open at different hours.' ),
		icon: CalendarX2,
		fields: [ 'blocked_dates', 'blocked_recurring', 'blocked_labels', 'slot_date_blocks' ],
	},
	{ id: 'fulfillment', group: 'fulfillment', tag: ( d ) => d.pickup_enabled && d.pickup_locations.length ? brand( sprintf( _n( '%d location', '%d locations', d.pickup_locations.length ), d.pickup_locations.length ) ) : null, hint: __( 'Methods & pickup points' ), label: __( 'Fulfillment' ), description: __( 'Offer delivery, pickup locations, and independent pickup capacity.' ), icon: MapPin, fields: [ 'fulfillment_mode', 'delivery_enabled', 'pickup_enabled', 'pickup_locations' ] },
	{
		id: 'pricing', group: 'fulfillment', tag: ( d ) => [ ...Object.values( d.slot_fees ?? {} ), ...Object.values( d.weekday_fees ?? {} ) ].some( ( fee ) => fee > 0 ) ? brand( __( 'On' ) ) : off(), hint: __( 'Delivery surcharges' ), label: __( 'Pricing' ), description: __( 'Add a delivery surcharge by time slot or weekday.' ), icon: BadgeDollarSign,
		fields: [ 'slot_fees', 'weekday_fees', 'delivery_fee_taxable', 'fees_on_pickup' ],
	},
	{
		id: 'rules', group: 'fulfillment', tag: ( d ) => d.delivery_rules.length ? brand( sprintf( _n( '%d rule', '%d rules', d.delivery_rules.length ), d.delivery_rules.length ) ) : null, hint: __( 'Per-product rules' ),
		label: __( 'Cart rules' ),
		description: __( 'Apply the most specific rule per item, then offer only slots every item can use.' ),
		icon: GitMerge,
		fields: [ 'delivery_rules' ],
	},
	{
		id: 'display', group: 'look', preview: true, hint: __( 'Labels & formats' ),
		label: __( 'Display' ),
		description: __( 'Labels, formatting, and where the chosen date is shown back.' ),
		icon: Eye,
		fields: [
			'date_label',
			'slot_label',
			'date_display_format',
			'slot_display_mode',
			'slot_input_style',
			'show_in_cart',
			'show_in_thankyou',
			'show_in_emails',
			'show_admin_column',
		],
	},
	{
		id: 'notifications', group: 'look', tag: ( d ) => d.reminder_email ? brand( __( 'Reminder on' ) ) : null, hint: __( 'Customer emails' ),
		label: __( 'Notifications' ),
		description: __( 'Mail your customers about the delivery they booked.' ),
		icon: BellRing,
		fields: [ 'reminder_email', 'reminder_days', 'notify_date_change' ],
	},
	{
		id: 'advanced', group: 'system', hint: __( 'Placement & reset' ),
		label: __( 'Advanced' ),
		description: __( 'Where to place the picker, and how to start over.' ),
		icon: SlidersHorizontal,
		// No settings fields, so this tab never shows an unsaved dot.
		fields: [],
	},
];
