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
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { __ } from '@/lib/i18n';
import type { DeliverySettings } from '@/types';

export interface Tab {
	id: string;
	label: string;
	description: string;
	icon: LucideIcon;
	/** Which settings fields belong to this section — drives the unsaved dot. */
	fields: Array< keyof DeliverySettings >;
	/**
	 * What the nav badge counts, when the section has something countable. It
	 * is the only way to see "three slots, no blocked dates" without opening
	 * both sections.
	 */
	count?: ( draft: DeliverySettings ) => number;
}

export const TABS: Tab[] = [
	{ id: 'fulfillment', label: __( 'Fulfillment' ), description: __( 'Offer delivery, pickup locations, and independent pickup capacity.' ), icon: MapPin, fields: [ 'delivery_enabled', 'pickup_enabled', 'pickup_locations' ], count: d => ( d.pickup_locations ?? [] ).length },
	{
		id: 'pricing', label: __( 'Pricing' ), description: __( 'Add a delivery surcharge by time slot or weekday.' ), icon: BadgeDollarSign,
		fields: [ 'slot_fees', 'weekday_fees', 'delivery_fee_taxable' ],
	},
	{
		id: 'rules',
		label: __( 'Cart rules' ),
		description: __( 'Apply the most specific rule per item, then offer only slots every item can use.' ),
		icon: GitMerge,
		fields: [ 'delivery_rules' ],
		count: ( d ) => ( d.delivery_rules ?? [] ).length,
	},
	{
		id: 'general',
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
		id: 'availability',
		label: __( 'Availability' ),
		description: __( 'Lead time, how far ahead customers can book, and closed weekdays.' ),
		icon: CalendarClock,
		fields: [ 'min_lead_hours', 'max_days_ahead', 'blocked_weekdays' ],
	},
	{
		id: 'slots',
		label: __( 'Time slots' ),
		description: __( 'The delivery windows customers choose between.' ),
		icon: Clock4,
		fields: [ 'time_slots' ],
		count: ( d ) => ( d.time_slots ?? [] ).length,
	},
	{
		id: 'blocked',
		label: __( 'Holidays' ),
		description: __( 'Days you close, and days you open at different hours.' ),
		icon: CalendarX2,
		fields: [ 'blocked_dates', 'blocked_recurring', 'blocked_labels', 'slot_date_blocks' ],
		// Both lists, or the badge disagrees with the table underneath it.
		count: ( d ) => ( d.blocked_dates ?? [] ).length + ( d.blocked_recurring ?? [] ).length,
	},
	{
		id: 'display',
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
		id: 'notifications',
		label: __( 'Notifications' ),
		description: __( 'Mail your customers about the delivery they booked.' ),
		icon: BellRing,
		fields: [ 'reminder_email', 'reminder_days', 'notify_date_change' ],
	},
	{
		id: 'advanced',
		label: __( 'Advanced' ),
		description: __( 'Where to place the picker, and how to start over.' ),
		icon: SlidersHorizontal,
		// No settings fields, so this tab never shows an unsaved dot.
		fields: [],
	},
];
