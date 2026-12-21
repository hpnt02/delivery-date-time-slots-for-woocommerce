import { cn } from '@/lib/cn';
import { __ } from '@/lib/i18n';
import type { DeliverySettings } from '@/types';
import type { Tab } from './tabs';

interface Props {
	/** The sections of the group on screen. */
	items: Tab[];
	activeId: string;
	onSelect: ( id: string ) => void;
	draft: DeliverySettings;
	/** The diff against the saved settings, so a section can flag its own edits. */
	changed: Partial< DeliverySettings >;
}

/**
 * The section list for one settings group. The selected section is a white
 * card with a brand border; a tag appears only when it says something useful.
 */
export function SettingsNav( { items, activeId, onSelect, draft, changed }: Props ) {
	return (
		<nav aria-label={ __( 'Settings sections' ) } className="fd:w-full fd:shrink-0 fd:md:w-60">
			<ul className="fd:m-0 fd:flex fd:list-none fd:flex-row fd:gap-1 fd:overflow-x-auto fd:p-0 fd:md:flex-col fd:md:overflow-visible">
				{ items.map( ( item ) => {
					const Icon = item.icon;
					const active = item.id === activeId;
					const touched = item.fields.some( ( field ) => field in changed );
					const tag = item.tag ? item.tag( draft ) : null;

					return (
						<li key={ item.id } className="fd:m-0 fd:shrink-0 fd:md:shrink">
							<button
								type="button"
								aria-current={ active ? 'page' : undefined }
								onClick={ () => onSelect( item.id ) }
								className={ cn(
									'fd:flex fd:w-full fd:cursor-pointer fd:items-center fd:gap-3 fd:rounded-[0.625rem] fd:border fd:border-solid fd:px-2.5 fd:py-2 fd:text-left fd:transition-colors',
									'fd:focus-visible:outline-none fd:focus-visible:ring-2 fd:focus-visible:ring-brand-500',
									active
										? 'fd:border-brand-300 fd:bg-white fd:shadow-sm fd:dark:border-brand-500/50 fd:dark:bg-slate-800'
										: 'fd:group fd:border-transparent fd:bg-transparent fd:hover:border-brand-200 fd:hover:bg-brand-50/60 fd:dark:hover:border-brand-500/40 fd:dark:hover:bg-brand-500/10'
								) }
							>
								<span
									aria-hidden="true"
									className={ cn(
										'fd:flex fd:size-8 fd:shrink-0 fd:items-center fd:justify-center fd:rounded-lg',
										active
											? 'fd:bg-brand-500 fd:text-white'
											: 'fd:bg-slate-100 fd:text-slate-600 fd:group-hover:bg-brand-100 fd:group-hover:text-brand-600 fd:dark:bg-white/10 fd:dark:text-slate-300'
									) }
								>
									<Icon className="fd:size-4" />
								</span>

								<span className="fd:min-w-0 fd:flex-1 fd:leading-tight">
									<span className="fd:flex fd:items-center fd:gap-2">
										<span
											className={ cn(
												'fd:min-w-0 fd:flex-1 fd:truncate fd:text-sm fd:font-semibold',
												active ? 'fd:text-brand-700 fd:dark:text-brand-300' : 'fd:text-slate-800 fd:group-hover:text-brand-700 fd:dark:text-slate-100'
											) }
										>
											{ item.label }
										</span>
										{ tag && ! touched ? (
											<span
												className={ cn(
													'fd:shrink-0 fd:whitespace-nowrap fd:rounded-full fd:px-2 fd:py-0.5 fd:text-[0.6875rem] fd:font-medium fd:leading-4',
													'brand' === tag.tone &&
														'fd:bg-brand-50 fd:text-brand-700 fd:dark:bg-brand-500/15 fd:dark:text-brand-300',
													'muted' === tag.tone &&
														'fd:bg-slate-100 fd:text-slate-500 fd:dark:bg-white/10 fd:dark:text-slate-400',
													'warn' === tag.tone &&
														'fd:bg-amber-50 fd:text-amber-800 fd:dark:bg-amber-500/15 fd:dark:text-amber-300'
												) }
											>
												{ tag.label }
											</span>
										) : null }
									</span>
									<span className="fd:block fd:truncate fd:text-xs fd:text-slate-500 fd:dark:text-slate-400">
										{ item.hint }
									</span>
								</span>

								{ touched ? (
									<span
										className="fd:size-2 fd:shrink-0 fd:rounded-full fd:bg-brand-500"
										title={ __( 'Unsaved changes in this section' ) }
									/>
								) : null }
							</button>
						</li>
					);
				} ) }
			</ul>
		</nav>
	);
}
