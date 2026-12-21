import { CalendarDays, Clock3, Columns3, ListChecks, Mail, PackageCheck, Receipt, Tag, Type } from 'lucide-react';
import { SettingRow } from './SettingRow';
import type { PanelProps } from './panel';
import { Switch } from '@/components/ui/switch';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { bootstrap } from '@/lib/api';
import { __, sprintf } from '@/lib/i18n';
import type { SlotDisplayMode, SlotInputStyle } from '@/types';

/** Mirrors Settings::SLOT_RADIO_MAX; only ever used to word the help text. */
const SLOT_RADIO_MAX = 5;

export function DisplayPanel( { draft, update }: PanelProps ) {
	return (
		<>
			<SettingRow
				icon={ Type }
				label={ __( 'Date field label' ) }
				description={ __( 'Shown above the calendar and next to the value on receipts.' ) }
				htmlFor="fd-date-label"
				wide
			>
				<Input
					id="fd-date-label"
					placeholder={ __( 'Delivery date' ) }
					value={ draft.date_label }
					onChange={ ( event ) => update( { date_label: event.target.value } ) }
				/>
			</SettingRow>

			<SettingRow
				icon={ Tag }
				label={ __( 'Time slot label' ) }
				htmlFor="fd-slot-label"
				wide
			>
				<Input
					id="fd-slot-label"
					placeholder={ __( 'Delivery time' ) }
					value={ draft.slot_label }
					onChange={ ( event ) => update( { slot_label: event.target.value } ) }
				/>
			</SettingRow>

			<SettingRow
				icon={ CalendarDays }
				label={ __( 'Date display format' ) }
				description={ sprintf(
					/* translators: %s: the site's configured date format. */
					__( 'PHP date format. Leave empty to use the site setting (%s).' ),
					bootstrap.dateFormat
				) }
				htmlFor="fd-date-format"
				wide
			>
				<Input
					id="fd-date-format"
					placeholder={ bootstrap.dateFormat }
					value={ draft.date_display_format }
					onChange={ ( event ) => update( { date_display_format: event.target.value } ) }
				/>
			</SettingRow>

			<SettingRow
				icon={ Clock3 }
				label={ __( 'Time slot display' ) }
				description={ __(
					'How each slot reads at checkout. An unlabelled one always shows its range.'
				) }
				htmlFor="fd-slot-display-mode"
				wide
			>
				<Select
					id="fd-slot-display-mode"
					value={ draft.slot_display_mode }
					onChange={ ( event ) =>
						update( {
							slot_display_mode: event.target.value as SlotDisplayMode,
						} )
					}
					options={ [
						{ value: 'label', label: __( 'Label — Morning' ) },
						{ value: 'time', label: __( 'Time range — 9:00 am – 12:00 pm' ) },
						{
							value: 'both',
							label: __( 'Both — Morning (9:00 am – 12:00 pm)' ),
						},
					] }
				/>
			</SettingRow>

			<SettingRow
				icon={ ListChecks }
				label={ __( 'Time slot control' ) }
				description={ sprintf(
					/* translators: %d: the slot count above which "auto" switches to a dropdown. */
					__(
						'Automatic turns a list of more than %d into a dropdown.'
					),
					SLOT_RADIO_MAX
				) }
				htmlFor="fd-slot-input-style"
				wide
			>
				<Select
					id="fd-slot-input-style"
					value={ draft.slot_input_style }
					onChange={ ( event ) =>
						update( {
							slot_input_style: event.target.value as SlotInputStyle,
						} )
					}
					options={ [
						{ value: 'auto', label: __( 'Automatic' ) },
						{ value: 'radio', label: __( 'Radio buttons' ) },
						{ value: 'dropdown', label: __( 'Dropdown' ) },
					] }
				/>
			</SettingRow>

			<SettingRow
				icon={ Receipt }
				label={ __( 'Show in cart and checkout totals' ) }
			>
				<Switch
					checked={ draft.show_in_cart }
					onCheckedChange={ ( show_in_cart ) => update( { show_in_cart } ) }
					label={ __( 'Show in cart and checkout totals' ) }
				/>
			</SettingRow>

			<SettingRow icon={ PackageCheck } label={ __( 'Show on the order received page' ) }>
				<Switch
					checked={ draft.show_in_thankyou }
					onCheckedChange={ ( show_in_thankyou ) => update( { show_in_thankyou } ) }
					label={ __( 'Show on the order received page' ) }
				/>
			</SettingRow>

			<SettingRow icon={ Mail } label={ __( 'Include in order emails' ) }>
				<Switch
					checked={ draft.show_in_emails }
					onCheckedChange={ ( show_in_emails ) => update( { show_in_emails } ) }
					label={ __( 'Include in order emails' ) }
				/>
			</SettingRow>

			<SettingRow
				icon={ Columns3 }
				label={ __( 'Delivery column on the orders list' ) }
				description={ __( 'Adds a sortable column and a date-range filter to WooCommerce → Orders.' ) }
			>
				<Switch
					checked={ draft.show_admin_column }
					onCheckedChange={ ( show_admin_column ) => update( { show_admin_column } ) }
					label={ __( 'Delivery column on the orders list' ) }
				/>
			</SettingRow>
		</>
	);
}
