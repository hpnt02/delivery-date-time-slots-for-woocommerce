import { SettingRow } from './SettingRow';
import type { PanelProps } from './panel';
import { Input } from '@/components/ui/input';
import { weekOrder, weekdayNames } from '@/lib/week';
import { cn } from '@/lib/cn';
import { __, sprintf } from '@/lib/i18n';

export function AvailabilityPanel( { draft, update }: PanelProps ) {
	const weekdays = weekdayNames();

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
				label={ __( 'Minimum notice' ) }
				description={ __(
					'Hours of lead time before the earliest delivery. A slot disappears once its start time falls inside this window.'
				) }
				htmlFor="ddts-lead"
				wide
			>
				<div className="ddts:flex ddts:w-full ddts:items-center ddts:gap-2">
					<Input
						id="ddts-lead"
						type="number"
						min={ 0 }
						max={ 8760 }
						className="ddts:w-24 ddts:text-right"
						value={ String( draft.min_lead_hours ) }
						onChange={ ( event ) =>
							update( { min_lead_hours: Math.max( 0, Number( event.target.value ) || 0 ) } )
						}
					/>
					<span className="ddts:text-[0.8125rem] ddts:text-stone-500 ddts:dark:text-stone-400">
						{ __( 'hours' ) }
					</span>
				</div>
			</SettingRow>

			<SettingRow
				label={ __( 'Delivery estimate' ) }
				description={ __( 'Optionally show a delivery-date range above the calendar. This is useful when customers need an expectation before choosing a slot.' ) }
				wide
			>
				<div className="ddts:flex ddts:flex-wrap ddts:items-center ddts:gap-3">
					<label className="ddts:flex ddts:items-center ddts:gap-2"><input type="checkbox" checked={ draft.estimate_enabled } onChange={ ( event ) => update( { estimate_enabled: event.target.checked } ) } />{ __( 'Show estimate' ) }</label>
					<Input aria-label={ __( 'Minimum estimate days' ) } type="number" min={ 0 } max={ 365 } className="ddts:w-20" value={ String( draft.estimate_min_days ) } onChange={ ( event ) => update( { estimate_min_days: Math.max( 0, Number( event.target.value ) || 0 ) } ) } />
					<span>{ __( 'to' ) }</span>
					<Input aria-label={ __( 'Maximum estimate days' ) } type="number" min={ draft.estimate_min_days } max={ 365 } className="ddts:w-20" value={ String( draft.estimate_max_days ) } onChange={ ( event ) => update( { estimate_max_days: Math.max( draft.estimate_min_days, Number( event.target.value ) || 0 ) } ) } />
					<span>{ __( 'days' ) }</span>
				</div>
			</SettingRow>

			<SettingRow
				label={ __( 'Daily cut-off time' ) }
				description={ __(
					'Orders placed after this time no longer count for the current day, so the earliest delivery date moves forward by one. Leave empty to disable. This works alongside the notice period above, not instead of it.'
				) }
				htmlFor="ddts-cutoff"
				wide
			>
				<div className="ddts:flex ddts:w-full ddts:items-center ddts:gap-2">
					<Input
						id="ddts-cutoff"
						type="time"
						step={ 60 }
						className="ddts:w-28"
						value={ draft.cutoff_time }
						onChange={ ( event ) => update( { cutoff_time: event.target.value } ) }
					/>
					{ draft.cutoff_time ? (
						<button
							type="button"
							onClick={ () => update( { cutoff_time: '' } ) }
							className="ddts:cursor-pointer ddts:text-[0.75rem] ddts:text-stone-400 ddts:underline ddts:underline-offset-2 ddts:hover:text-stone-600 ddts:dark:hover:text-stone-300"
						>
							{ __( 'clear' ) }
						</button>
					) : (
						<span className="ddts:text-[0.8125rem] ddts:text-stone-400 ddts:dark:text-stone-500">
							{ __( 'off' ) }
						</span>
					) }
				</div>
			</SettingRow>

			<SettingRow
				label={ __( 'Booking window' ) }
				description={ sprintf(
					/* translators: %d: number of days. */
					__( 'The calendar reaches %d days from today.' ),
					draft.max_days_ahead
				) }
				htmlFor="ddts-max-days"
				wide
			>
				<div className="ddts:flex ddts:w-full ddts:items-center ddts:gap-2">
					<Input
						id="ddts-max-days"
						type="number"
						min={ 0 }
						max={ 365 }
						className="ddts:w-24 ddts:text-right"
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
					<span className="ddts:text-[0.8125rem] ddts:text-stone-500 ddts:dark:text-stone-400">
						{ __( 'days' ) }
					</span>
				</div>
			</SettingRow>

			<SettingRow
				label={ __( 'Maximum deliveries per day' ) }
				description={ __(
					'Once a date reaches this many orders it disappears from the calendar. Leave at 0 for no limit. Cancelled and refunded orders free their place again.'
				) }
				htmlFor="ddts-max-per-day"
				wide
			>
				<div className="ddts:flex ddts:w-full ddts:items-center ddts:gap-2">
					<Input
						id="ddts-max-per-day"
						type="number"
						min={ 0 }
						max={ 9999 }
						className="ddts:w-24 ddts:text-right"
						value={ String( draft.max_orders_per_day ) }
						onChange={ ( event ) =>
							update( { max_orders_per_day: Math.max( 0, Number( event.target.value ) || 0 ) } )
						}
					/>
					<span className="ddts:text-[0.8125rem] ddts:text-stone-500 ddts:dark:text-stone-400">
						{ draft.max_orders_per_day === 0 ? __( 'no limit' ) : __( 'orders' ) }
					</span>
				</div>
			</SettingRow>

			<div className="ddts:px-6 ddts:py-5">
				<div className="ddts:flex ddts:items-baseline ddts:justify-between ddts:gap-4">
					<h3 className="ddts:text-[0.875rem] ddts:font-medium ddts:text-stone-800 ddts:dark:text-stone-100">
						{ __( 'Days you never deliver' ) }
					</h3>
					<span className="ddts:text-[0.75rem] ddts:text-stone-400 ddts:dark:text-stone-500">
						{ closedCount === 0
							? __( 'open all week' )
							: sprintf(
									/* translators: %d: number of closed weekdays. */
									__( '%d closed' ),
									closedCount
							  ) }
					</span>
				</div>

				<p className="ddts:mt-1 ddts:max-w-[58ch] ddts:text-[0.8125rem] ddts:leading-relaxed ddts:text-stone-500 ddts:dark:text-stone-400">
					{ __( 'Selected days are struck through on every calendar.' ) }
				</p>

				{ /* A seven-across grid reads as a week; a wrapping pill row does not. */ }
				<div className="ddts:mt-4 ddts:grid ddts:grid-cols-7 ddts:gap-1.5">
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
									'ddts-press ddts:rounded-md ddts:border ddts:py-2 ddts:text-center ddts:text-[0.8125rem] ddts:cursor-pointer',
									'ddts:focus-visible:outline-none ddts:focus-visible:ring-3 ddts:focus-visible:ring-brand-200',
									blocked
										? 'ddts:border-stone-300 ddts:bg-stone-100 ddts:text-stone-400 ddts:line-through ddts:dark:border-stone-700 ddts:dark:bg-stone-800 ddts:dark:text-stone-500'
										: 'ddts:border-brand-200 ddts:bg-brand-50 ddts:font-medium ddts:text-brand-800 ddts:hover:border-brand-300 ddts:dark:border-brand-700/50 ddts:dark:bg-brand-700/15 ddts:dark:text-brand-200'
								) }
							>
								<span className="ddts:block ddts:truncate ddts:px-1">
									{ name.slice( 0, 3 ) }
								</span>
							</button>
						);
					} ) }
				</div>
			</div>
		</>
	);
}
