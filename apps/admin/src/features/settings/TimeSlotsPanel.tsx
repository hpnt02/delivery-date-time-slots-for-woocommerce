import { useState } from 'react';
import { Plus, Trash2, AlertTriangle } from 'lucide-react';
import type { PanelProps } from './panel';
import { Input } from '@/components/ui/input';
import { TimePicker } from '@/components/ui/time-picker';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { weekOrder, weekdayInitials, weekdayNames } from '@/lib/week';
import { cn } from '@/lib/cn';
import { __, _n, sprintf } from '@/lib/i18n';
import { GenerateSlotsDialog } from './GenerateSlotsDialog';
import { SlotDatesEditor } from './SlotDatesEditor';
import { nextFreeRange, uniqueSlotId } from '@/lib/slots';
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
	const initials = weekdayInitials();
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
		const range = nextFreeRange( slots );

		if ( ! range ) {
			setError( __( 'There is no free time left in the day for another slot. Shorten or remove one first.' ) );

			return;
		}

		setError( null );
		update( {
			time_slots: [
				...slots,
				{ id: uniqueSlotId( slots, range.start, range.end ), label: '', ...range, enabled: true, weekdays: [], dates: [], capacity: 0 },
			],
		} );
	};

	const removeSlot = ( index: number ) => {
		update( { time_slots: slots.filter( ( _, i ) => i !== index ) } );
	};

	return (
		<div className="fd:px-6 fd:py-5">
			<div className="fd:flex fd:items-start fd:justify-between fd:gap-4">
				<p className="fd:max-w-[54ch] fd:text-[0.8125rem] fd:leading-relaxed fd:text-slate-500 fd:dark:text-slate-400">
					{ __(
						'Leave a label empty and that slot shows its time range instead. A slot runs every day, on the weekdays you pick, or only on dates you name — and a slot pinned to a date is the only one offered that day.'
					) }
				</p>
				<div className="fd:flex fd:shrink-0 fd:items-center fd:gap-1.5">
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
				<p className="fd:mt-3 fd:text-[0.8125rem] fd:text-red-700 fd:dark:text-red-400">
					{ error }
				</p>
			) : null }

			{ slots.length === 0 ? (
				<div className="fd:mt-5 fd:rounded-lg fd:border fd:border-slate-200 fd:bg-slate-50/60 fd:px-5 fd:py-6 fd:text-center fd:dark:border-slate-800 fd:dark:bg-slate-800/30">
					<p className="fd:text-[0.875rem] fd:font-medium fd:text-slate-700 fd:dark:text-slate-200">
						{ __( 'No time slots yet' ) }
					</p>
					<p className="fd:mx-auto fd:mt-1 fd:max-w-[44ch] fd:text-[0.8125rem] fd:leading-relaxed fd:text-slate-500 fd:dark:text-slate-400">
						{ __( 'Customers will choose a delivery date but not a time of day. Use Generate to fill a working day in one go.' ) }
					</p>
				</div>
			) : (
				<ul className="fd:mt-4 fd:flex fd:flex-col fd:gap-2.5">
					{ slots.map( ( slot, index ) => {
						const reason = invalidReason( slot );
						const pinned = dateMode[ slot.id ] ?? ( slot.dates ?? [] ).length > 0;
						const everyDay = slot.weekdays.length === 0;

						return (
							<li
								key={ `${ slot.id }-${ index }` }
								className={ cn(
									'fd:rounded-lg fd:border fd:bg-white fd:transition-colors fd:dark:bg-slate-900/40',
									reason
										? 'fd:border-red-200 fd:dark:border-red-500/30'
										: 'fd:border-slate-200 fd:dark:border-slate-800',
									! slot.enabled && 'fd:opacity-60'
								) }
							>
								<div className="fd:flex fd:flex-wrap fd:items-center fd:gap-2 fd:px-3 fd:pt-3">
									<TimePicker
										aria-label={ __( 'Start time' ) }
										className="fd:w-36"
										value={ slot.start }
										onChange={ ( value ) => patchSlot( index, { start: value } ) }
									/>
									<span aria-hidden="true" className="fd:text-slate-400">
										&ndash;
									</span>
									<TimePicker
										aria-label={ __( 'End time' ) }
										className="fd:w-36"
										value={ slot.end }
										onChange={ ( value ) => patchSlot( index, { end: value } ) }
									/>

									<Input
										type="text"
										aria-label={ __( 'Slot label' ) }
										placeholder={ __( 'Optional label, e.g. Morning' ) }
										className="fd:min-w-40 fd:flex-1"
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
										className="fd:hover:text-red-700 fd:dark:hover:text-red-400"
									>
										<Trash2 aria-hidden="true" />
									</Button>
								</div>

								<div className="fd:flex fd:flex-wrap fd:items-center fd:gap-x-3 fd:gap-y-2 fd:px-3 fd:pb-3 fd:pt-2.5">
									<span className="fd:text-[0.75rem] fd:text-slate-500 fd:dark:text-slate-400">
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

									<label className="fd:ml-auto fd:flex fd:items-center fd:gap-1.5 fd:text-[0.75rem] fd:text-slate-500 fd:dark:text-slate-400">
										{ __( 'Max orders' ) }
										<Input
											type="number"
											min={ 0 }
											max={ 9999 }
											aria-label={ __( 'Maximum orders in this slot per day' ) }
											title={ __( '0 means unlimited' ) }
											className="fd:w-16 fd:text-right"
											value={ String( slot.capacity ) }
											onChange={ ( event ) =>
												patchSlot( index, {
													capacity: Math.max( 0, Number( event.target.value ) || 0 ),
												} )
											}
										/>
									</label>

									<div className={ cn( 'fd:flex fd:gap-1', pinned && 'fd:hidden' ) }>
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
														'fd-press fd:size-6 fd:rounded fd:text-[0.6875rem] fd:font-medium fd:cursor-pointer',
														'fd:focus-visible:outline-none fd:focus-visible:ring-2 fd:focus-visible:ring-brand-300',
														on
															? 'fd:bg-brand-600 fd:text-white fd:hover:bg-brand-700'
															: 'fd:bg-slate-100 fd:text-slate-400 fd:hover:bg-slate-200 fd:dark:bg-slate-800 fd:dark:text-slate-500 fd:dark:hover:bg-slate-700'
													) }
												>
													{ initials[ day ] ?? name.slice( 0, 1 ) }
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
										className="fd:cursor-pointer fd:text-[0.75rem] fd:font-medium fd:text-brand-700 fd:underline-offset-2 fd:hover:underline fd:focus-visible:outline-none fd:focus-visible:ring-2 fd:focus-visible:ring-brand-300 fd:dark:text-brand-300"
									>
										{ pinned ? __( 'Use weekdays' ) : __( 'Use specific dates' ) }
									</button>
								</div>

								{ reason ? (
									<div className="fd:px-3 fd:pb-3">
										<Badge tone="danger">
											<AlertTriangle aria-hidden="true" className="fd:size-3" />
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
