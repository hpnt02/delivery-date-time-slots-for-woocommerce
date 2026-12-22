import { CalendarClock, CalendarRange, Gauge, Hourglass, Timer } from 'lucide-react';
import { SettingRow } from './SettingRow';
import type { PanelProps } from './panel';
import { Input } from '@/components/ui/input';
import { TimePicker } from '@/components/ui/time-picker';
import { weekOrder, weekdayNames, weekdayShortNames } from '@/lib/week';
import { cn } from '@/lib/cn';
import { __, sprintf } from '@/lib/i18n';

export function AvailabilityPanel( { draft, update }: PanelProps ) {
	const weekdays = weekdayNames();
	const shortNames = weekdayShortNames();

	// Render the week starting on the store's configured first day so the row
	// matches the calendar the customer sees.
	const order = weekOrder();

	const toggleWeekday = ( day: number ) => {
		const blocked = draft.blocked_weekdays.includes( day )
			? draft.blocked_weekdays.filter( ( d ) => d !== day )
			: [ ...draft.blocked_weekdays, day ].sort( ( a, b ) => a - b );

		update( { blocked_weekdays: blocked } );
	};

	const closedCount = draft.blocked_weekdays.length;

	return (
		<>
			<SettingRow
				icon={ Hourglass }
				label={ __( 'Minimum notice' ) }
				description={ __(
					'Hours of lead time before the earliest delivery. A slot disappears once its start time falls inside this window.'
				) }
				htmlFor="fd-lead"
				wide
			>
				<div className="fd:flex fd:w-full fd:items-center fd:gap-2">
					<Input
						id="fd-lead"
						type="number"
						min={ 0 }
						max={ 8760 }
						className="fd:w-24 fd:text-right"
						value={ String( draft.min_lead_hours ) }
						onChange={ ( event ) =>
							update( { min_lead_hours: Math.max( 0, Number( event.target.value ) || 0 ) } )
						}
					/>
					<span className="fd:text-[0.8125rem] fd:text-slate-500 fd:dark:text-slate-400">
						{ __( 'hours' ) }
					</span>
				</div>
			</SettingRow>

			<SettingRow
				icon={ CalendarClock }
				label={ __( 'Delivery estimate' ) }
				description={ __( 'Optionally show a delivery-date range above the calendar. This is useful when customers need an expectation before choosing a slot.' ) }
				wide
			>
				<div className="fd:flex fd:flex-wrap fd:items-center fd:gap-3">
					<label className="fd:flex fd:items-center fd:gap-2"><input type="checkbox" checked={ draft.estimate_enabled } onChange={ ( event ) => update( { estimate_enabled: event.target.checked } ) } />{ __( 'Show estimate' ) }</label>
					<Input aria-label={ __( 'Minimum estimate days' ) } type="number" min={ 0 } max={ 365 } className="fd:w-20" value={ String( draft.estimate_min_days ) } onChange={ ( event ) => update( { estimate_min_days: Math.max( 0, Number( event.target.value ) || 0 ) } ) } />
					<span>{ __( 'to' ) }</span>
					<Input aria-label={ __( 'Maximum estimate days' ) } type="number" min={ draft.estimate_min_days } max={ 365 } className="fd:w-20" value={ String( draft.estimate_max_days ) } onChange={ ( event ) => update( { estimate_max_days: Math.max( draft.estimate_min_days, Number( event.target.value ) || 0 ) } ) } />
					<span>{ __( 'days' ) }</span>
				</div>
			</SettingRow>

			<SettingRow
				icon={ Timer }
				label={ __( 'Daily cut-off time' ) }
				description={ __(
					'Orders placed after this time no longer count for the current day, so the earliest delivery date moves forward by one. Leave empty to disable. This works alongside the notice period above, not instead of it.'
				) }
				htmlFor="fd-cutoff"
				wide
			>
				<div className="fd:flex fd:w-full fd:items-center fd:gap-2">
					<TimePicker
						id="fd-cutoff"
						className="fd:w-36"
						value={ draft.cutoff_time }
						onChange={ ( value ) => update( { cutoff_time: value } ) }
					/>
					{ draft.cutoff_time ? (
						<button
							type="button"
							onClick={ () => update( { cutoff_time: '' } ) }
							className="fd:cursor-pointer fd:text-[0.75rem] fd:text-slate-400 fd:underline fd:underline-offset-2 fd:hover:text-slate-600 fd:dark:hover:text-slate-300"
						>
							{ __( 'clear' ) }
						</button>
					) : (
						<span className="fd:text-[0.8125rem] fd:text-slate-400 fd:dark:text-slate-500">
							{ __( 'off' ) }
						</span>
					) }
				</div>
			</SettingRow>

			<SettingRow
				icon={ CalendarRange }
				label={ __( 'Booking window' ) }
				description={ sprintf(
					/* translators: %d: number of days. */
					__( 'The calendar reaches %d days from today.' ),
					draft.max_days_ahead
				) }
				htmlFor="fd-max-days"
				wide
			>
				<div className="fd:flex fd:w-full fd:items-center fd:gap-2">
					<Input
						id="fd-max-days"
						type="number"
						min={ 0 }
						max={ 365 }
						className="fd:w-24 fd:text-right"
						value={ String( draft.max_days_ahead ) }
						onChange={ ( event ) =>
							update( {
								max_days_ahead: Math.min(
									365,
									Math.max( 0, Number( event.target.value ) || 0 )
								),
							} )
						}
					/>
					<span className="fd:text-[0.8125rem] fd:text-slate-500 fd:dark:text-slate-400">
						{ __( 'days' ) }
					</span>
				</div>
			</SettingRow>

			<SettingRow
				icon={ Gauge }
				label={ __( 'Maximum deliveries per day' ) }
				description={ __(
					'Once a date reaches this many orders it disappears from the calendar. Leave at 0 for no limit. Cancelled and refunded orders free their place again.'
				) }
				htmlFor="fd-max-per-day"
				wide
			>
				<div className="fd:flex fd:w-full fd:items-center fd:gap-2">
					<Input
						id="fd-max-per-day"
						type="number"
						min={ 0 }
						max={ 9999 }
						className="fd:w-24 fd:text-right"
						value={ String( draft.max_orders_per_day ) }
						onChange={ ( event ) =>
							update( { max_orders_per_day: Math.max( 0, Number( event.target.value ) || 0 ) } )
						}
					/>
					<span className="fd:text-[0.8125rem] fd:text-slate-500 fd:dark:text-slate-400">
						{ draft.max_orders_per_day === 0 ? __( 'no limit' ) : __( 'orders' ) }
					</span>
				</div>
			</SettingRow>

			<div className="fd:px-6 fd:py-5">
				<div className="fd:flex fd:items-baseline fd:justify-between fd:gap-4">
					<h3 className="fd:text-[0.875rem] fd:font-medium fd:text-slate-800 fd:dark:text-slate-100">
						{ __( 'Days you never deliver' ) }
					</h3>
					<span className="fd:text-[0.75rem] fd:text-slate-400 fd:dark:text-slate-500">
						{ closedCount === 0
							? __( 'open all week' )
							: sprintf(
									/* translators: %d: number of closed weekdays. */
									__( '%d closed' ),
									closedCount
							  ) }
					</span>
				</div>

				<p className="fd:mt-1 fd:max-w-[58ch] fd:text-[0.8125rem] fd:leading-relaxed fd:text-slate-500 fd:dark:text-slate-400">
					{ __( 'Selected days are struck through on every calendar.' ) }
				</p>

				{ /* A seven-across grid reads as a week; a wrapping pill row does not. */ }
				<div className="fd:mt-4 fd:grid fd:grid-cols-7 fd:gap-1.5">
					{ order.map( ( day ) => {
						const blocked = draft.blocked_weekdays.includes( day );
						const name = weekdays[ day ] ?? String( day );

						return (
							<button
								key={ day }
								type="button"
								aria-pressed={ blocked }
								aria-label={ name }
								onClick={ () => toggleWeekday( day ) }
								className={ cn(
									'fd-press fd:rounded-md fd:border fd:py-2 fd:text-center fd:text-[0.8125rem] fd:cursor-pointer',
									'fd:focus-visible:outline-none fd:focus-visible:ring-3 fd:focus-visible:ring-brand-200',
									blocked
										? 'fd:border-slate-300 fd:bg-slate-100 fd:text-slate-400 fd:line-through fd:dark:border-slate-700 fd:dark:bg-slate-800 fd:dark:text-slate-500'
										: 'fd:border-brand-200 fd:bg-brand-50 fd:font-medium fd:text-brand-800 fd:hover:border-brand-300 fd:dark:border-brand-700/50 fd:dark:bg-brand-700/15 fd:dark:text-brand-200'
								) }
							>
								<span className="fd:block fd:truncate fd:px-1">
									{ shortNames[ day ] ?? name.slice( 0, 3 ) }
								</span>
							</button>
						);
					} ) }
				</div>
			</div>
		</>
	);
}
