import { useMemo, useState } from 'react';
import { Wand2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { TimePicker } from '@/components/ui/time-picker';
import { Label } from '@/components/ui/label';
import {
	Dialog,
	DialogTrigger,
	DialogContent,
	DialogHeader,
	DialogBody,
	DialogFooter,
	DialogTitle,
	DialogDescription,
	DialogClose,
} from '@/components/ui/dialog';
import { cn } from '@/lib/cn';
import { __, _n, sprintf } from '@/lib/i18n';
import { generateSlots, slotId, type GenerateError, uniqueSlotId } from '@/lib/slots';
import type { TimeSlot } from '@/types';

function message( error: GenerateError ): string {
	switch ( error ) {
		case 'invalid_time':
			return __( 'Both times must be filled in.' );
		case 'end_before_start':
			return __( 'The window must end after it starts.' );
		case 'duration_too_small':
			return __( 'A slot must be at least one minute long.' );
		case 'negative_gap':
			return __( 'The gap cannot be negative.' );
		case 'does_not_fit':
			return __( 'That window is shorter than one slot.' );
		case 'too_many':
			return __( 'That would create too many slots. Use a longer slot length.' );
	}
}

interface Props {
	existing: TimeSlot[];
	onGenerate: ( slots: TimeSlot[] ) => void;
}

/**
 * Build a day of slots from a window, a length and a gap.
 *
 * Entering "09:00 to 17:00, 30 minutes" by hand is sixteen rows of typing, and
 * the competitor ships this in their free tier. The preview is not decoration:
 * it shows exactly which rows will be created and which already exist, so the
 * merchant is never surprised by PHP silently de-duplicating on save.
 */
export function GenerateSlotsDialog( { existing, onGenerate }: Props ) {
	const [ open, setOpen ] = useState( false );
	const [ from, setFrom ] = useState( '09:00' );
	const [ to, setTo ] = useState( '17:00' );
	const [ duration, setDuration ] = useState( 60 );
	const [ gap, setGap ] = useState( 0 );

	const result = useMemo(
		() => generateSlots( { from, to, duration, gap } ),
		[ from, to, duration, gap ]
	);

	// A slot keeps its id after its hours are edited, so "already exists" is
	// judged by the times themselves, and new ids are only ever ones not taken.
	const rows = useMemo( () => {
		const taken: { id: string }[] = [ ...existing ];
		const times = new Set( existing.map( ( s ) => `${ s.start }-${ s.end }` ) );

		return result.slots.map( ( slot ) => {
			const duplicate = times.has( `${ slot.start }-${ slot.end }` );
			const id = duplicate ? slotId( slot.start, slot.end ) : uniqueSlotId( taken, slot.start, slot.end );

			if ( ! duplicate ) {
				taken.push( { id } );
			}

			return { ...slot, id, duplicate };
		} );
	}, [ result.slots, existing ] );

	const fresh = rows.filter( ( r ) => ! r.duplicate );

	const confirm = () => {
		onGenerate(
			fresh.map( ( r ) => ( {
				id: r.id,
				label: '',
				start: r.start,
				end: r.end,
				enabled: true,
				weekdays: [],
				dates: [],
				capacity: 0,
			} ) )
		);
		setOpen( false );
	};

	return (
		<Dialog open={ open } onOpenChange={ setOpen }>
			<DialogTrigger asChild>
				<Button size="sm" variant="outline">
					<Wand2 aria-hidden="true" />
					{ __( 'Generate' ) }
				</Button>
			</DialogTrigger>

			<DialogContent className="fd:max-w-lg">
				<DialogHeader>
					<DialogTitle>{ __( 'Generate time slots' ) }</DialogTitle>
					<DialogDescription>
						{ __(
							'Fill a window with slots of equal length. New slots run every day; set their weekdays afterwards.'
						) }
					</DialogDescription>
				</DialogHeader>

				<DialogBody>
					<div className="fd:grid fd:grid-cols-2 fd:gap-4 fd:sm:grid-cols-4">
						<div>
							<Label htmlFor="fd-gen-from" className="fd:mb-1.5">
								{ __( 'From' ) }
							</Label>
							<TimePicker
								id="fd-gen-from"
								value={ from }
								onChange={ ( value ) => setFrom( value ) }
							/>
						</div>

						<div>
							<Label htmlFor="fd-gen-to" className="fd:mb-1.5">
								{ __( 'To' ) }
							</Label>
							<TimePicker
								id="fd-gen-to"
								value={ to }
								onChange={ ( value ) => setTo( value ) }
							/>
						</div>

						<div>
							<Label htmlFor="fd-gen-duration" className="fd:mb-1.5">
								{ __( 'Each slot' ) }
							</Label>
							<Input
								id="fd-gen-duration"
								type="number"
								min={ 1 }
								max={ 1440 }
								className="fd:text-right"
								value={ String( duration ) }
								onChange={ ( e ) => setDuration( Number( e.target.value ) || 0 ) }
							/>
						</div>

						<div>
							<Label htmlFor="fd-gen-gap" className="fd:mb-1.5">
								{ __( 'Gap' ) }
							</Label>
							<Input
								id="fd-gen-gap"
								type="number"
								min={ 0 }
								max={ 720 }
								className="fd:text-right"
								value={ String( gap ) }
								onChange={ ( e ) => setGap( Number( e.target.value ) || 0 ) }
							/>
						</div>
					</div>

					<p className="fd:mt-1.5 fd:text-[0.75rem] fd:text-slate-400 fd:dark:text-slate-500">
						{ __( 'Slot length and gap are in minutes.' ) }
					</p>

					<div className="fd:mt-4 fd:rounded-lg fd:border fd:border-slate-200 fd:bg-slate-50/60 fd:p-3 fd:dark:border-slate-800 fd:dark:bg-slate-800/30">
						{ result.error ? (
							<p className="fd:text-[0.8125rem] fd:text-red-700 fd:dark:text-red-400">
								{ message( result.error ) }
							</p>
						) : (
							<>
								<p className="fd-eyebrow fd:text-[0.625rem] fd:font-semibold fd:text-slate-400 fd:dark:text-slate-500">
									{ __( 'Preview' ) }
								</p>
								<ul className="fd:mt-2 fd:flex fd:flex-wrap fd:gap-1">
									{ rows.map( ( row ) => (
										<li
											key={ row.id }
											title={ row.duplicate ? __( 'Already exists — will be skipped' ) : undefined }
											className={ cn(
												'fd:rounded fd:px-1.5 fd:py-0.5 fd:text-[0.6875rem] fd:tabular-nums',
												row.duplicate
													? 'fd:bg-slate-200 fd:text-slate-400 fd:line-through fd:dark:bg-slate-700 fd:dark:text-slate-500'
													: 'fd:bg-brand-50 fd:text-brand-800 fd:dark:bg-brand-700/20 fd:dark:text-brand-200'
											) }
										>
											{ row.start }&ndash;{ row.end }
										</li>
									) ) }
								</ul>

								{ rows.length !== fresh.length ? (
									<p className="fd:mt-2 fd:text-[0.75rem] fd:text-slate-500 fd:dark:text-slate-400">
										{ sprintf(
											/* translators: %d: number of slots that already exist. */
											_n(
												'%d slot already exists and will be skipped.',
												'%d slots already exist and will be skipped.',
												rows.length - fresh.length
											),
											rows.length - fresh.length
										) }
									</p>
								) : null }
							</>
						) }
					</div>
				</DialogBody>

				<DialogFooter>
					<DialogClose asChild>
						<Button variant="ghost" size="sm">
							{ __( 'Cancel' ) }
						</Button>
					</DialogClose>
					<Button size="sm" onClick={ confirm } disabled={ fresh.length === 0 }>
						{ sprintf(
							/* translators: %d: number of slots to create. */
							_n( 'Add %d slot', 'Add %d slots', fresh.length ),
							fresh.length
						) }
					</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
}
