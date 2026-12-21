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
			className="fd:overflow-hidden fd:rounded-xl fd:border fd:border-slate-200/80 fd:bg-white/80 fd:shadow-plate fd:backdrop-blur-sm fd:dark:border-slate-800 fd:dark:bg-slate-900/80"
		>
			<div className="fd:flex fd:items-center fd:justify-between fd:gap-2 fd:border-b fd:border-slate-150 fd:px-4 fd:py-2.5 fd:dark:border-slate-800">
				<p className="fd-eyebrow fd:text-[0.625rem] fd:font-semibold fd:text-slate-400 fd:dark:text-slate-500">
					{ __( 'What customers see' ) }
				</p>
				{ dirty ? (
					<span
						title={ __( 'Reflects saved settings — save to update' ) }
						className="fd:rounded fd:bg-amber-100 fd:px-1.5 fd:py-0.5 fd:text-[0.625rem] fd:font-medium fd:text-amber-800 fd:dark:bg-amber-500/15 fd:dark:text-amber-300"
					>
						{ __( 'stale' ) }
					</span>
				) : null }
			</div>

			<div className="fd:p-4">{ children }</div>
		</aside>
	);
}

function Metric( { value, label }: { value: string; label: string } ) {
	return (
		<div>
			<p className="fd:text-[1.0625rem] fd:font-semibold fd:leading-none fd:tabular-nums fd:text-slate-900 fd:dark:text-slate-50">
				{ value }
			</p>
			<p className="fd:mt-1 fd:text-[0.6875rem] fd:leading-tight fd:text-slate-400 fd:dark:text-slate-500">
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
				<div className="fd:space-y-2">
					<div className="fd:h-4 fd:w-2/3 fd:animate-pulse fd:rounded fd:bg-slate-150 fd:dark:bg-slate-800" />
					<div className="fd:h-40 fd:animate-pulse fd:rounded-md fd:bg-slate-150 fd:dark:bg-slate-800" />
				</div>
			</Shell>
		);
	}

	if ( isError || ! data ) {
		return (
			<Shell dirty={ dirty }>
				<p className="fd:text-[0.8125rem] fd:text-slate-500">
					{ __( 'Preview unavailable.' ) }
				</p>
			</Shell>
		);
	}

	if ( ! data.enabled ) {
		return (
			<Shell dirty={ dirty }>
				<div className="fd:py-2 fd:text-center">
					<PowerOff
						aria-hidden="true"
						className="fd:mx-auto fd:size-5 fd:text-slate-300 fd:dark:text-slate-600"
					/>
					<p className="fd:mt-2 fd:text-[0.8125rem] fd:leading-relaxed fd:text-slate-500 fd:dark:text-slate-400">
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
				<div className="fd:rounded-md fd:border fd:border-red-200 fd:bg-red-50 fd:px-3 fd:py-3 fd:dark:border-red-500/30 fd:dark:bg-red-500/10">
					<CircleAlert
						aria-hidden="true"
						className="fd:size-4 fd:text-red-700 fd:dark:text-red-400"
					/>
					<p className="fd:mt-1.5 fd:text-[0.8125rem] fd:font-medium fd:text-red-800 fd:dark:text-red-200">
						{ __( 'Nothing is bookable' ) }
					</p>
					<p className="fd:mt-1 fd:text-[0.75rem] fd:leading-relaxed fd:text-red-700/80 fd:dark:text-red-300/80">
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
				<div className="fd:mt-3.5 fd:border-t fd:border-slate-150 fd:pt-3 fd:dark:border-slate-800">
					<p className="fd:text-[0.8125rem] fd:font-medium fd:leading-snug fd:text-slate-900 fd:dark:text-slate-50">
						{ longDate( selected ) }
					</p>

					{ selectedSlots.length > 0 ? (
						<ul className="fd:mt-2 fd:flex fd:flex-wrap fd:gap-1">
							{ selectedSlots.map( ( id ) => (
								<li
									key={ id }
									className="fd:rounded fd:bg-brand-50 fd:px-1.5 fd:py-0.5 fd:text-[0.6875rem] fd:text-brand-800 fd:tabular-nums fd:dark:bg-brand-700/20 fd:dark:text-brand-200"
								>
									{ data.slots[ id ]?.label ?? id }
								</li>
							) ) }
						</ul>
					) : (
						<p className="fd:mt-1.5 fd:text-[0.6875rem] fd:text-slate-400 fd:dark:text-slate-500">
							{ data.slots_enabled && slotCount > 0
								? __( 'No slot left on this day — date only.' )
								: __( 'Date only, no time slots configured.' ) }
						</p>
					) }
				</div>
			) : null }

			<div
				className={ cn(
					'fd:mt-3.5 fd:grid fd:grid-cols-3 fd:gap-3 fd:border-t fd:border-slate-150 fd:pt-3',
					'fd:dark:border-slate-800'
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
