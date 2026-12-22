import { BellRing, CalendarSync, Send } from 'lucide-react';
import { SettingRow } from './SettingRow';
import type { PanelProps } from './panel';
import { Switch } from '@/components/ui/switch';
import { Select } from '@/components/ui/select';
import { __, _n, sprintf } from '@/lib/i18n';

/** 0 is "on the morning of", which reads differently from "N days before". */
const DAY_CHOICES = [ 0, 1, 2, 3, 7 ];

function dayLabel( days: number ): string {
	if ( 0 === days ) {
		return __( 'On the delivery day' );
	}

	return sprintf(
		/* translators: %d: number of days before delivery. */
		_n( '%d day before', '%d days before', days ),
		days
	);
}

export function NotificationsPanel( { draft, update }: PanelProps ) {
	return (
		<>
			<SettingRow
				icon={ BellRing }
				label={ __( 'Send a delivery reminder' ) }
				description={ __(
					'A plain-text email to the customer ahead of the delivery they booked.'
				) }
			>
				<Switch
					checked={ draft.reminder_email }
					onCheckedChange={ ( reminder_email ) => update( { reminder_email } ) }
					label={ __( 'Send a delivery reminder' ) }
				/>
			</SettingRow>

			<SettingRow
				icon={ Send }
				label={ __( 'When to send it' ) }
				description={ __( 'Checked once a day, so the exact hour follows your WP-Cron.' ) }
				htmlFor="fd-reminder-days"
				wide
			>
				<Select
					id="fd-reminder-days"
					value={ String( draft.reminder_days ) }
					disabled={ ! draft.reminder_email }
					onChange={ ( event ) =>
						update( { reminder_days: Number( event.target.value ) } )
					}
					options={ DAY_CHOICES.map( ( days ) => ( {
						value: String( days ),
						label: dayLabel( days ),
					} ) ) }
				/>
			</SettingRow>

			<SettingRow
				icon={ CalendarSync }
				label={ __( 'Tell customers when you move their date' ) }
				description={ __(
					'Emails the customer whenever the delivery date on their order is edited or cleared.'
				) }
			>
				<Switch
					checked={ draft.notify_date_change }
					onCheckedChange={ ( notify_date_change ) => update( { notify_date_change } ) }
					label={ __( 'Tell customers when you move their date' ) }
				/>
			</SettingRow>
		</>
	);
}
