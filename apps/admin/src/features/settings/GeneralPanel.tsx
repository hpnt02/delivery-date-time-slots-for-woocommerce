import { AlarmClockCheck, CalendarCheck, Clock, LayoutList, MousePointerClick, Power, ShoppingCart, Truck } from 'lucide-react';
import { SettingRow } from './SettingRow';
import type { PanelProps } from './panel';
import { Switch } from '@/components/ui/switch';
import { Select } from '@/components/ui/select';
import { __ } from '@/lib/i18n';

export function GeneralPanel( { draft, update, meta }: PanelProps ) {
	return (
		<>
			<SettingRow
				icon={ Power }
				label={ __( 'Enable delivery picker' ) }
				description={ __(
					'Turn the whole feature off without losing any settings or existing order data.'
				) }
			>
				<Switch
					checked={ draft.enabled }
					onCheckedChange={ ( enabled ) => update( { enabled } ) }
					label={ __( 'Enable delivery picker' ) }
				/>
			</SettingRow>

			<SettingRow
				icon={ CalendarCheck }
				label={ __( 'Require a delivery date' ) }
				description={ __( 'Customers cannot place an order until they pick a date.' ) }
			>
				<Switch
					checked={ draft.date_required }
					onCheckedChange={ ( date_required ) => update( { date_required } ) }
					label={ __( 'Require a delivery date' ) }
				/>
			</SettingRow>

			<SettingRow
				icon={ Clock }
				label={ __( 'Offer time slots' ) }
				description={ __( 'Show the time-slot chooser under the calendar.' ) }
			>
				<Switch
					checked={ draft.slots_enabled }
					onCheckedChange={ ( slots_enabled ) => update( { slots_enabled } ) }
					label={ __( 'Offer time slots' ) }
				/>
			</SettingRow>

			<SettingRow
				icon={ AlarmClockCheck }
				label={ __( 'Require a time slot' ) }
				description={ __( 'Only applies on dates that still have a slot available.' ) }
			>
				<Switch
					checked={ draft.slot_required }
					disabled={ ! draft.slots_enabled }
					onCheckedChange={ ( slot_required ) => update( { slot_required } ) }
					label={ __( 'Require a time slot' ) }
				/>
			</SettingRow>

			<SettingRow
				icon={ Truck }
				label={ __( 'Only ask when the order ships' ) }
				description={ __(
					'Skip the picker for carts of downloads or other products that need no delivery.'
				) }
			>
				<Switch
					checked={ draft.require_shipping }
					onCheckedChange={ ( require_shipping ) => update( { require_shipping } ) }
					label={ __( 'Only ask when the order ships' ) }
				/>
			</SettingRow>

			<SettingRow
				icon={ MousePointerClick }
				label={ __( 'Preselect the first available date' ) }
				description={ __(
					'Saves a click, but the order carries a date the customer did not choose.'
				) }
			>
				<Switch
					checked={ draft.auto_select_first }
					onCheckedChange={ ( auto_select_first ) => update( { auto_select_first } ) }
					label={ __( 'Preselect the first available date' ) }
				/>
			</SettingRow>

			<SettingRow
				icon={ ShoppingCart }
				label={ __( 'Add to checkout automatically' ) }
				description={ __(
					'Turn this off if you place the picker yourself with the block, widget or shortcode.'
				) }
			>
				<Switch
					checked={ draft.auto_inject_checkout }
					onCheckedChange={ ( auto_inject_checkout ) => update( { auto_inject_checkout } ) }
					label={ __( 'Add to checkout automatically' ) }
				/>
			</SettingRow>

			<SettingRow
				icon={ LayoutList }
				label={ __( 'Position on classic checkout' ) }
				description={ __(
					'Which WooCommerce hook renders the picker. Ignored by the Checkout Block.'
				) }
				htmlFor="fd-classic-hook"
				wide
			>
				<Select
					id="fd-classic-hook"
					value={ draft.classic_hook }
					disabled={ ! draft.auto_inject_checkout }
					onChange={ ( event ) => update( { classic_hook: event.target.value } ) }
					options={ meta.classicHooks.map( ( hook ) => ( {
						value: hook,
						label: hook.replace( /^woocommerce_/, '' ).replace( /_/g, ' ' ),
					} ) ) }
				/>
			</SettingRow>
		</>
	);
}
