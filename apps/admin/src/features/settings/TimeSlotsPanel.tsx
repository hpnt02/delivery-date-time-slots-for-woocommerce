import { useState } from 'react';
import { Plus, Trash2, AlertTriangle } from 'lucide-react';
import type { PanelProps } from './panel';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { weekOrder, weekdayNames } from '@/lib/week';
import { cn } from '@/lib/cn';
import { __, _n, sprintf } from '@/lib/i18n';
import { GenerateSlotsDialog } from './GenerateSlotsDialog';
import { SlotDatesEditor } from './SlotDatesEditor';
import { slotId } from '@/lib/slots';
import type { TimeSlot } from '@/types';

const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

/**
 * PHP silently drops any slot whose interval is invalid, so the same rule is
 * mirrored here — otherwise a merchant saves a bad row and it vanishes without
 * explanation on the next load.
 */
function invalidReason( slot: TimeSlot ): string | null {
	if ( ! TIME_PATTERN.test( slot.start ) || ! TIME_PATTERN.test( slot.end ) ) {
		return __( 'Both times must be filled in.' );
	}

	if ( slot.start >= slot.end ) {
		return __( 'The end time must be after the start time.' );
	}

	return null;
}

export function TimeSlotsPanel( { draft, update }: PanelProps ) {
	const [ error, setError ] = useState< string | null >( null );
	const [ dateMode, setDateMode ] = useState< Record< string, boolean > >( {} );

	const slots = draft.time_slots;
	const names = weekdayNames();
	const order = weekOrder();

	const patchSlot = ( index: number, patch: Partial< TimeSlot > ) => {
		update( { time_slots: slots.map( ( s, i ) => ( i === index ? { ...s, ...patch } : s ) ) } );
	};

	const toggleWeekday = ( index: number, day: number ) => {
		const slot = slots[ index ];

		if ( ! slot ) {
			return;
		}

		// Empty means "every day", so the first click has to expand that into a
		// concrete list before removing the clicked day — otherwise unticking one
		// day from an all-days slot would appear to do nothing.
		const current = slot.weekdays.length === 0 ? [ 0, 1, 2, 3, 4, 5, 6 ] : slot.weekdays;
		const next = current.includes( day )
			? current.filter( ( d ) => d !== day )
			: [ ...current, day ].sort( ( a, b ) => a - b );

		// Collapse a full week back to the "every day" representation so the two
		// forms never disagree, and PHP stores exactly one of them.
		patchSlot( index, { weekdays: next.length === 7 ? [] : next } );
	};

	const addSlot = () => {
		const start = '09:00';
		const end = '12:00';
		const id = slotId( start, end ) || `slot${ Date.now() }`;

		if ( slots.some( ( slot ) => slot.id === id ) ) {
			setError( __( 'A slot with those times already exists.' ) );

			return;
		}

		setError( null );
		update( {
			time_slots: [ ...slots, { id, label: '', start, end, enabled: true, weekdays: [], dates: [], capacity: 0 } ],
		} );
	};

	const removeSlot = ( index: number ) => {
		update( { time_slots: slots.filter( ( _, i ) => i !== index ) } );
	};

	return (
		<div className="ddts:px-6 ddts:py-5">
			<div className="ddts:flex ddts:items-start ddts:justify-between ddts:gap-4">
				<p className="ddts:max-w-[54ch] ddts:text-[0.8125rem] ddts:leading-relaxed ddts:text-stone-500 ddts:dark:text-stone-400">
					{ __(
						'Leave a label empty and that slot shows its time range instead. A slot runs every day, on the weekdays you pick, or only on dates you name — and a slot pinned to a date is the only one offered that day.'
					) }
				</p>
				<div className="ddts:flex ddts:shrink-0 ddts:items-center ddts:gap-1.5">
					<GenerateSlotsDialog
						existing={ slots }
						onGenerate={ ( generated ) =>
							update( { time_slots: [ ...slots, ...generated ] } )
						}
					/>
					<Button size="sm" variant="outline" onClick={ addSlot }>
						<Plus aria-hidden="true" />
						{ __( 'Add slot' ) }
					</Button>
				</div>
			</div>

			{ error ? (
				<p className="ddts:mt-3 ddts:text-[0.8125rem] ddts:text-red-700 ddts:dark:text-red-400">
					{ error }
				</p>
			) : null }

			{ slots.length === 0 ? (
				<div className="ddts:mt-5 ddts:rounded-lg ddts:border ddts:border-stone-200 ddts:bg-stone-50/60 ddts:px-5 ddts:py-6 ddts:text-center ddts:dark:border-stone-800 ddts:dark:bg-stone-800/30">
					<p className="ddts:text-[0.875rem] ddts:font-medium ddts:text-stone-700 ddts:dark:text-stone-200">
						{ __( 'No time slots yet' ) }
					</p>
					<p className="ddts:mx-auto ddts:mt-1 ddts:max-w-[44ch] ddts:text-[0.8125rem] ddts:leading-relaxed ddts:text-stone-500 ddts:dark:text-stone-400">
						{ __( 'Customers will choose a delivery date but not a time of day. Use Generate to fill a working day in one go.' ) }
					</p>
				</div>
			) : (
				<ul className="ddts:mt-4 ddts:flex ddts:flex-col ddts:gap-2.5">
					{ slots.map( ( slot, index ) => {
						const reason = invalidReason( slot );
						const pinned = dateMode[ slot.id ] ?? ( slot.dates ?? [] ).length > 0;
						const everyDay = slot.weekdays.length === 0;

						return (
							<li
								key={ `${ slot.id }-${ index }` }
								className={ cn(
									'ddts:rounded-lg ddts:border ddts:bg-white ddts:transition-colors ddts:dark:bg-stone-900/40',
									reason
										? 'ddts:border-red-200 ddts:dark:border-red-500/30'
										: 'ddts:border-stone-200 ddts:dark:border-stone-800',
									! slot.enabled && 'ddts:opacity-60'
								) }
							>
								<div className="ddts:flex ddts:flex-wrap ddts:items-center ddts:gap-2 ddts:px-3 ddts:pt-3">
									<Input
										type="time"
										// Without an explicit step the browser renders a seconds
										// field the plugin never stores (HH:MM only).
										step={ 60 }
										aria-label={ __( 'Start time' ) }
										className="ddts:w-36"
										value={ slot.start }
										onChange={ ( event ) => patchSlot( index, { start: event.target.value } ) }
									/>
									<span aria-hidden="true" className="ddts:text-stone-400">
										&ndash;
									</span>
									<Input
										type="time"
										step={ 60 }
										aria-label={ __( 'End time' ) }
										className="ddts:w-36"
										value={ slot.end }
										onChange={ ( event ) => patchSlot( index, { end: event.target.value } ) }
									/>

									<Input
										type="text"
										aria-label={ __( 'Slot label' ) }
										placeholder={ __( 'Optional label, e.g. Morning' ) }
										className="ddts:min-w-40 ddts:flex-1"
										value={ slot.label }
										onChange={ ( event ) => patchSlot( index, { label: event.target.value } ) }
									/>

									<Switch
										checked={ slot.enabled }
										onCheckedChange={ ( enabled ) => patchSlot( index, { enabled } ) }
										label={ __( 'Slot enabled' ) }
									/>

									<Button
										variant="ghost"
										size="icon"
										aria-label={ __( 'Remove slot' ) }
										onClick={ () => removeSlot( index ) }
										className="ddts:hover:text-red-700 ddts:dark:hover:text-red-400"
									>
										<Trash2 aria-hidden="true" />
									</Button>
								</div>

								<div className="ddts:flex ddts:flex-wrap ddts:items-center ddts:gap-x-3 ddts:gap-y-2 ddts:px-3 ddts:pb-3 ddts:pt-2.5">
									<span className="ddts:text-[0.75rem] ddts:text-stone-500 ddts:dark:text-stone-400">
										{ pinned
											? sprintf(
													/* translators: %d: number of pinned dates. */
													_n( 'Runs on %d chosen date', 'Runs on %d chosen dates', ( slot.dates ?? [] ).length ),
													( slot.dates ?? [] ).length
											  )
											: everyDay
											? __( 'Runs every day' )
											: sprintf(
													/* translators: %d: number of weekdays. */
													_n( 'Runs on %d day', 'Runs on %d days', slot.weekdays.length ),
													slot.weekdays.length
											  ) }
									</span>

									<label className="ddts:ml-auto ddts:flex ddts:items-center ddts:gap-1.5 ddts:text-[0.75rem] ddts:text-stone-500 ddts:dark:text-stone-400">
										{ __( 'Max orders' ) }
										<Input
											type="number"
											min={ 0 }
											max={ 9999 }
											aria-label={ __( 'Maximum orders in this slot per day' ) }
											title={ __( '0 means unlimited' ) }
											className="ddts:w-16 ddts:text-right"
											value={ String( slot.capacity ) }
											onChange={ ( event ) =>
												patchSlot( index, {
													capacity: Math.max( 0, Number( event.target.value ) || 0 ),
												} )
											}
										/>
									</label>

									<div className={ cn( 'ddts:flex ddts:gap-1', pinned && 'ddts:hidden' ) }>
										{ order.map( ( day ) => {
											const name = names[ day ] ?? String( day );
											const on = everyDay || slot.weekdays.includes( day );

											return (
												<button
													key={ day }
													type="button"
													aria-pressed={ on }
													aria-label={ name }
													title={ name }
													onClick={ () => toggleWeekday( index, day ) }
													className={ cn(
														'ddts-press ddts:size-6 ddts:rounded ddts:text-[0.6875rem] ddts:font-medium ddts:cursor-pointer',
														'ddts:focus-visible:outline-none ddts:focus-visible:ring-2 ddts:focus-visible:ring-brand-300',
														on
															? 'ddts:bg-brand-600 ddts:text-white ddts:hover:bg-brand-700'
															: 'ddts:bg-stone-100 ddts:text-stone-400 ddts:hover:bg-stone-200 ddts:dark:bg-stone-800 ddts:dark:text-stone-500 ddts:dark:hover:bg-stone-700'
													) }
												>
													{ name.slice( 0, 1 ) }
												</button>
											);
										} ) }
									</div>

									{ pinned ? (
										<SlotDatesEditor
											dates={ slot.dates ?? [] }
											onChange={ ( dates ) => patchSlot( index, { dates } ) }
										/>
									) : null }

									{ /* Switching back clears the pins: a slot that keeps a stale date list
									     would silently take that date over again the next time it is saved. */ }
									<button
										type="button"
										onClick={ () => {
											setDateMode( ( current ) => ( { ...current, [ slot.id ]: ! pinned } ) );
									
											if ( pinned ) {
												patchSlot( index, { dates: [] } );
											}
										} }
										className="ddts:cursor-pointer ddts:text-[0.75rem] ddts:font-medium ddts:text-brand-700 ddts:underline-offset-2 ddts:hover:underline ddts:focus-visible:outline-none ddts:focus-visible:ring-2 ddts:focus-visible:ring-brand-300 ddts:dark:text-brand-300"
									>
										{ pinned ? __( 'Use weekdays' ) : __( 'Use specific dates' ) }
									</button>
								</div>

								{ reason ? (
									<div className="ddts:px-3 ddts:pb-3">
										<Badge tone="danger">
											<AlertTriangle aria-hidden="true" className="ddts:size-3" />
											{ reason }
										</Badge>
									</div>
								) : null }
							</li>
						);
					} ) }
				</ul>
			) }
		</div>
	);
}
