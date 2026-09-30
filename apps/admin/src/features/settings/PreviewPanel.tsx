import { useEffect, useState } from 'react';
import { CircleAlert, PowerOff } from 'lucide-react';
import { cn } from '@/lib/cn';
import { __, _n, sprintf } from '@/lib/i18n';
import { useAvailability } from './useAvailability';
import { AvailabilityCalendar } from './AvailabilityCalendar';

function longDate( iso: string ): string {
	const [ y, m, d ] = iso.split( '-' ).map( Number );

	if ( ! y || ! m || ! d ) {
		return iso;
	}

	return new Date( Date.UTC( y, m - 1, d ) ).toLocaleDateString( undefined, {
		weekday: 'long',
		day: 'numeric',
		month: 'long',
		timeZone: 'UTC',
	} );
}

function Shell( { children, dirty }: { children: React.ReactNode; dirty: boolean } ) {
	return (
		<aside
			aria-label={ __( 'Availability preview' ) }
			className="ddts:overflow-hidden ddts:rounded-xl ddts:border ddts:border-stone-200/80 ddts:bg-white/80 ddts:shadow-plate ddts:backdrop-blur-sm ddts:dark:border-stone-800 ddts:dark:bg-stone-900/80"
		>
			<div className="ddts:flex ddts:items-center ddts:justify-between ddts:gap-2 ddts:border-b ddts:border-stone-150 ddts:px-4 ddts:py-2.5 ddts:dark:border-stone-800">
				<p className="ddts-eyebrow ddts:text-[0.625rem] ddts:font-semibold ddts:text-stone-400 ddts:dark:text-stone-500">
					{ __( 'What customers see' ) }
				</p>
				{ dirty ? (
					<span
						title={ __( 'Reflects saved settings — save to update' ) }
						className="ddts:rounded ddts:bg-amber-100 ddts:px-1.5 ddts:py-0.5 ddts:text-[0.625rem] ddts:font-medium ddts:text-amber-800 ddts:dark:bg-amber-500/15 ddts:dark:text-amber-300"
					>
						{ __( 'stale' ) }
					</span>
				) : null }
			</div>

			<div className="ddts:p-4">{ children }</div>
		</aside>
	);
}

function Metric( { value, label }: { value: string; label: string } ) {
	return (
		<div>
			<p className="ddts:text-[1.0625rem] ddts:font-semibold ddts:leading-none ddts:tabular-nums ddts:text-stone-900 ddts:dark:text-stone-50">
				{ value }
			</p>
			<p className="ddts:mt-1 ddts:text-[0.6875rem] ddts:leading-tight ddts:text-stone-400 ddts:dark:text-stone-500">
				{ label }
			</p>
		</div>
	);
}

/**
 * Renders the real availability payload rather than describing it.
 *
 * Twelve toggles give no sense of the result; a month grid showing exactly
 * which days a shopper can pick — and what slots each one still offers — turns
 * the settings form into something with feedback.
 */
export function PreviewPanel( { dirty }: { dirty: boolean } ) {
	const { data, isLoading, isError } = useAvailability();
	const [ selected, setSelected ] = useState( '' );

	// Follow the first bookable date until the merchant picks something else,
	// and recover if a save makes the current pick unavailable.
	useEffect( () => {
		if ( ! data ) {
			return;
		}

		setSelected( ( current ) =>
			current && data.dates[ current ] ? current : data.first_date || ''
		);
	}, [ data ] );

	if ( isLoading ) {
		return (
			<Shell dirty={ false }>
				<div className="ddts:space-y-2">
					<div className="ddts:h-4 ddts:w-2/3 ddts:animate-pulse ddts:rounded ddts:bg-stone-150 ddts:dark:bg-stone-800" />
					<div className="ddts:h-40 ddts:animate-pulse ddts:rounded-md ddts:bg-stone-150 ddts:dark:bg-stone-800" />
				</div>
			</Shell>
		);
	}

	if ( isError || ! data ) {
		return (
			<Shell dirty={ dirty }>
				<p className="ddts:text-[0.8125rem] ddts:text-stone-500">
					{ __( 'Preview unavailable.' ) }
				</p>
			</Shell>
		);
	}

	if ( ! data.enabled ) {
		return (
			<Shell dirty={ dirty }>
				<div className="ddts:py-2 ddts:text-center">
					<PowerOff
						aria-hidden="true"
						className="ddts:mx-auto ddts:size-5 ddts:text-stone-300 ddts:dark:text-stone-600"
					/>
					<p className="ddts:mt-2 ddts:text-[0.8125rem] ddts:leading-relaxed ddts:text-stone-500 ddts:dark:text-stone-400">
						{ __( 'The picker is off, so customers are never asked for a date.' ) }
					</p>
				</div>
			</Shell>
		);
	}

	const openDays = Object.keys( data.dates ).length;
	const slotCount = Object.keys( data.slots ).length;
	const selectedSlots = selected ? data.dates[ selected ] ?? [] : [];

	if ( ! data.first_date ) {
		return (
			<Shell dirty={ dirty }>
				<div className="ddts:rounded-md ddts:border ddts:border-red-200 ddts:bg-red-50 ddts:px-3 ddts:py-3 ddts:dark:border-red-500/30 ddts:dark:bg-red-500/10">
					<CircleAlert
						aria-hidden="true"
						className="ddts:size-4 ddts:text-red-700 ddts:dark:text-red-400"
					/>
					<p className="ddts:mt-1.5 ddts:text-[0.8125rem] ddts:font-medium ddts:text-red-800 ddts:dark:text-red-200">
						{ __( 'Nothing is bookable' ) }
					</p>
					<p className="ddts:mt-1 ddts:text-[0.75rem] ddts:leading-relaxed ddts:text-red-700/80 ddts:dark:text-red-300/80">
						{ __(
							'Your notice period, closed weekdays and blocked dates together rule out the entire window.'
						) }
					</p>
				</div>
			</Shell>
		);
	}

	return (
		<Shell dirty={ dirty }>
			<AvailabilityCalendar data={ data } selected={ selected } onSelect={ setSelected } />

			{ selected ? (
				<div className="ddts:mt-3.5 ddts:border-t ddts:border-stone-150 ddts:pt-3 ddts:dark:border-stone-800">
					<p className="ddts:text-[0.8125rem] ddts:font-medium ddts:leading-snug ddts:text-stone-900 ddts:dark:text-stone-50">
						{ longDate( selected ) }
					</p>

					{ selectedSlots.length > 0 ? (
						<ul className="ddts:mt-2 ddts:flex ddts:flex-wrap ddts:gap-1">
							{ selectedSlots.map( ( id ) => (
								<li
									key={ id }
									className="ddts:rounded ddts:bg-brand-50 ddts:px-1.5 ddts:py-0.5 ddts:text-[0.6875rem] ddts:text-brand-800 ddts:tabular-nums ddts:dark:bg-brand-700/20 ddts:dark:text-brand-200"
								>
									{ data.slots[ id ]?.label ?? id }
								</li>
							) ) }
						</ul>
					) : (
						<p className="ddts:mt-1.5 ddts:text-[0.6875rem] ddts:text-stone-400 ddts:dark:text-stone-500">
							{ data.slots_enabled && slotCount > 0
								? __( 'No slot left on this day — date only.' )
								: __( 'Date only, no time slots configured.' ) }
						</p>
					) }
				</div>
			) : null }

			<div
				className={ cn(
					'ddts:mt-3.5 ddts:grid ddts:grid-cols-3 ddts:gap-3 ddts:border-t ddts:border-stone-150 ddts:pt-3',
					'ddts:dark:border-stone-800'
				) }
			>
				<Metric
					value={ String( openDays ) }
					label={ _n( 'open day', 'open days', openDays ) }
				/>
				<Metric
					value={ String( slotCount ) }
					label={ _n( 'time slot', 'time slots', slotCount ) }
				/>
				<Metric
					value={ sprintf(
						/* translators: %d: number of days. Abbreviated on purpose — this sits in a
						   narrow metric tile, e.g. "21d". */
						__( '%dd' ),
						Math.max( 0, daysBetween( data.today, data.last_date ) )
					) }
					label={ __( 'window' ) }
				/>
			</div>
		</Shell>
	);
}

function daysBetween( from: string, to: string ): number {
	const a = Date.parse( `${ from }T00:00:00Z` );
	const b = Date.parse( `${ to }T00:00:00Z` );

	if ( Number.isNaN( a ) || Number.isNaN( b ) ) {
		return 0;
	}

	return Math.round( ( b - a ) / 86400000 );
}
