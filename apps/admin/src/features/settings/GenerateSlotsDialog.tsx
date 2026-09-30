import { useMemo, useState } from 'react';
import { Wand2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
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
import { generateSlots, slotId, type GenerateError } from '@/lib/slots';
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

	const existingIds = useMemo( () => new Set( existing.map( ( s ) => s.id ) ), [ existing ] );

	const rows = useMemo(
		() =>
			result.slots.map( ( slot ) => ( {
				...slot,
				id: slotId( slot.start, slot.end ),
				duplicate: existingIds.has( slotId( slot.start, slot.end ) ),
			} ) ),
		[ result.slots, existingIds ]
	);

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

			<DialogContent className="ddts:max-w-lg">
				<DialogHeader>
					<DialogTitle>{ __( 'Generate time slots' ) }</DialogTitle>
					<DialogDescription>
						{ __(
							'Fill a window with slots of equal length. New slots run every day; set their weekdays afterwards.'
						) }
					</DialogDescription>
				</DialogHeader>

				<DialogBody>
					<div className="ddts:grid ddts:grid-cols-2 ddts:gap-4 ddts:sm:grid-cols-4">
						<div>
							<Label htmlFor="ddts-gen-from" className="ddts:mb-1.5">
								{ __( 'From' ) }
							</Label>
							<Input
								id="ddts-gen-from"
								type="time"
								step={ 60 }
								value={ from }
								onChange={ ( e ) => setFrom( e.target.value ) }
							/>
						</div>

						<div>
							<Label htmlFor="ddts-gen-to" className="ddts:mb-1.5">
								{ __( 'To' ) }
							</Label>
							<Input
								id="ddts-gen-to"
								type="time"
								step={ 60 }
								value={ to }
								onChange={ ( e ) => setTo( e.target.value ) }
							/>
						</div>

						<div>
							<Label htmlFor="ddts-gen-duration" className="ddts:mb-1.5">
								{ __( 'Each slot' ) }
							</Label>
							<Input
								id="ddts-gen-duration"
								type="number"
								min={ 1 }
								max={ 1440 }
								className="ddts:text-right"
								value={ String( duration ) }
								onChange={ ( e ) => setDuration( Number( e.target.value ) || 0 ) }
							/>
						</div>

						<div>
							<Label htmlFor="ddts-gen-gap" className="ddts:mb-1.5">
								{ __( 'Gap' ) }
							</Label>
							<Input
								id="ddts-gen-gap"
								type="number"
								min={ 0 }
								max={ 720 }
								className="ddts:text-right"
								value={ String( gap ) }
								onChange={ ( e ) => setGap( Number( e.target.value ) || 0 ) }
							/>
						</div>
					</div>

					<p className="ddts:mt-1.5 ddts:text-[0.75rem] ddts:text-stone-400 ddts:dark:text-stone-500">
						{ __( 'Slot length and gap are in minutes.' ) }
					</p>

					<div className="ddts:mt-4 ddts:rounded-lg ddts:border ddts:border-stone-200 ddts:bg-stone-50/60 ddts:p-3 ddts:dark:border-stone-800 ddts:dark:bg-stone-800/30">
						{ result.error ? (
							<p className="ddts:text-[0.8125rem] ddts:text-red-700 ddts:dark:text-red-400">
								{ message( result.error ) }
							</p>
						) : (
							<>
								<p className="ddts-eyebrow ddts:text-[0.625rem] ddts:font-semibold ddts:text-stone-400 ddts:dark:text-stone-500">
									{ __( 'Preview' ) }
								</p>
								<ul className="ddts:mt-2 ddts:flex ddts:flex-wrap ddts:gap-1">
									{ rows.map( ( row ) => (
										<li
											key={ row.id }
											title={ row.duplicate ? __( 'Already exists — will be skipped' ) : undefined }
											className={ cn(
												'ddts:rounded ddts:px-1.5 ddts:py-0.5 ddts:text-[0.6875rem] ddts:tabular-nums',
												row.duplicate
													? 'ddts:bg-stone-200 ddts:text-stone-400 ddts:line-through ddts:dark:bg-stone-700 ddts:dark:text-stone-500'
													: 'ddts:bg-brand-50 ddts:text-brand-800 ddts:dark:bg-brand-700/20 ddts:dark:text-brand-200'
											) }
										>
											{ row.start }&ndash;{ row.end }
										</li>
									) ) }
								</ul>

								{ rows.length !== fresh.length ? (
									<p className="ddts:mt-2 ddts:text-[0.75rem] ddts:text-stone-500 ddts:dark:text-stone-400">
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
