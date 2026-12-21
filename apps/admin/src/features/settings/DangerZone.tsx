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
		<section className="fd:overflow-hidden fd:rounded-xl fd:border fd:border-red-200 fd:bg-white fd:shadow-plate fd:dark:border-red-500/30 fd:dark:bg-slate-900">
			<div className="fd:flex fd:items-center fd:gap-2 fd:border-b fd:border-red-200 fd:bg-red-50/70 fd:px-5 fd:py-2.5 fd:dark:border-red-500/25 fd:dark:bg-red-500/10">
				<TriangleAlert
					aria-hidden="true"
					className="fd:size-3.5 fd:text-red-700 fd:dark:text-red-400"
				/>
				<h3 className="fd-eyebrow fd:text-[0.6875rem] fd:font-semibold fd:text-red-800 fd:dark:text-red-300">
					{ __( 'Danger zone' ) }
				</h3>
			</div>

			<div className="fd:flex fd:flex-wrap fd:items-center fd:justify-between fd:gap-x-6 fd:gap-y-4 fd:px-5 fd:py-5">
				<div className="fd:min-w-0">
					<h4 className="fd:text-[0.9375rem] fd:font-semibold fd:text-slate-900 fd:dark:text-slate-50">
						{ __( 'Reset all settings' ) }
					</h4>
					<p className="fd:mt-1 fd:max-w-[56ch] fd:text-[0.8125rem] fd:leading-relaxed fd:text-slate-500 fd:dark:text-slate-400">
						{ __(
							'Every option returns to its default: time slots, blocked dates, labels and display rules. Delivery dates already stored on orders are never touched.'
						) }
					</p>
				</div>

				<Dialog open={ open } onOpenChange={ setOpen }>
					<DialogTrigger asChild>
						<Button variant="destructive" className="fd:shrink-0">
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
							<Label htmlFor="fd-confirm" className="fd:mb-2">
								{ __( 'Type RESET to confirm' ) }
							</Label>
							<Input
								id="fd-confirm"
								value={ typed }
								autoComplete="off"
								spellCheck={ false }
								placeholder={ CONFIRM_PHRASE }
								onChange={ ( event ) => setTyped( event.target.value ) }
							/>

							{ reset.isError ? (
								<p className="fd:mt-2 fd:text-[0.8125rem] fd:text-red-700 fd:dark:text-red-400">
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
