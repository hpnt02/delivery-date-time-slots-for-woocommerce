import { useState } from 'react';
import { TriangleAlert } from 'lucide-react';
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
import { useResetSettings } from './useSettings';
import { __ } from '@/lib/i18n';

const CONFIRM_PHRASE = 'RESET';

/**
 * Destructive action, given weight.
 *
 * This used to sit under every tab, which meant it either shouted on five
 * screens or had to be muted into invisibility. On its own page it can carry
 * the warning colour honestly: the merchant only sees it when they went looking.
 */
export function DangerZone() {
	const [ open, setOpen ] = useState( false );
	const [ typed, setTyped ] = useState( '' );
	const reset = useResetSettings();

	const canReset = typed.trim().toUpperCase() === CONFIRM_PHRASE;

	const handleReset = () => {
		reset.mutate( typed.trim(), {
			onSuccess: () => {
				setOpen( false );
				setTyped( '' );
			},
		} );
	};

	return (
		<section className="ddts:overflow-hidden ddts:rounded-xl ddts:border ddts:border-red-200 ddts:bg-white ddts:shadow-plate ddts:dark:border-red-500/30 ddts:dark:bg-stone-900">
			<div className="ddts:flex ddts:items-center ddts:gap-2 ddts:border-b ddts:border-red-200 ddts:bg-red-50/70 ddts:px-5 ddts:py-2.5 ddts:dark:border-red-500/25 ddts:dark:bg-red-500/10">
				<TriangleAlert
					aria-hidden="true"
					className="ddts:size-3.5 ddts:text-red-700 ddts:dark:text-red-400"
				/>
				<h3 className="ddts-eyebrow ddts:text-[0.6875rem] ddts:font-semibold ddts:text-red-800 ddts:dark:text-red-300">
					{ __( 'Danger zone' ) }
				</h3>
			</div>

			<div className="ddts:flex ddts:flex-wrap ddts:items-center ddts:justify-between ddts:gap-x-6 ddts:gap-y-4 ddts:px-5 ddts:py-5">
				<div className="ddts:min-w-0">
					<h4 className="ddts:text-[0.9375rem] ddts:font-semibold ddts:text-stone-900 ddts:dark:text-stone-50">
						{ __( 'Reset all settings' ) }
					</h4>
					<p className="ddts:mt-1 ddts:max-w-[56ch] ddts:text-[0.8125rem] ddts:leading-relaxed ddts:text-stone-500 ddts:dark:text-stone-400">
						{ __(
							'Every option returns to its default: time slots, blocked dates, labels and display rules. Delivery dates already stored on orders are never touched.'
						) }
					</p>
				</div>

				<Dialog open={ open } onOpenChange={ setOpen }>
					<DialogTrigger asChild>
						<Button variant="destructive" className="ddts:shrink-0">
							{ __( 'Reset settings' ) }
						</Button>
					</DialogTrigger>

					<DialogContent>
						<DialogHeader>
							<DialogTitle>{ __( 'Reset all settings?' ) }</DialogTitle>
							<DialogDescription>
								{ __( 'This cannot be undone. Existing orders keep their delivery dates.' ) }
							</DialogDescription>
						</DialogHeader>

						<DialogBody>
							<Label htmlFor="ddts-confirm" className="ddts:mb-2">
								{ __( 'Type RESET to confirm' ) }
							</Label>
							<Input
								id="ddts-confirm"
								value={ typed }
								autoComplete="off"
								spellCheck={ false }
								placeholder={ CONFIRM_PHRASE }
								onChange={ ( event ) => setTyped( event.target.value ) }
							/>

							{ reset.isError ? (
								<p className="ddts:mt-2 ddts:text-[0.8125rem] ddts:text-red-700 ddts:dark:text-red-400">
									{ reset.error.message }
								</p>
							) : null }
						</DialogBody>

						<DialogFooter>
							<DialogClose asChild>
								<Button variant="ghost" size="sm">
									{ __( 'Cancel' ) }
								</Button>
							</DialogClose>
							<Button
								variant="destructive"
								size="sm"
								disabled={ ! canReset || reset.isPending }
								onClick={ handleReset }
							>
								{ reset.isPending ? __( 'Resetting' ) : __( 'Reset settings' ) }
							</Button>
						</DialogFooter>
					</DialogContent>
				</Dialog>
			</div>
		</section>
	);
}
