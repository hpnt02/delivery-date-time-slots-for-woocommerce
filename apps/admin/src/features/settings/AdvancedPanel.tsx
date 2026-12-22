import { useState } from 'react';
import { Check, Copy, Blocks, LayoutTemplate, Code2 } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { DangerZone } from './DangerZone';
import { useUiStore } from '@/lib/store';
import { __ } from '@/lib/i18n';

const SHORTCODE = '[flexa_delivery_picker]';

function CopyButton( { value }: { value: string } ) {
	const [ copied, setCopied ] = useState( false );
	const pushToast = useUiStore( ( s ) => s.pushToast );

	const copy = async () => {
		try {
			await navigator.clipboard.writeText( value );
			setCopied( true );
			window.setTimeout( () => setCopied( false ), 1600 );
		} catch {
			// Clipboard access is refused in some admin contexts (insecure origin,
			// permissions policy); say so rather than failing silently.
			pushToast( 'error', __( 'Could not copy. Select the text and copy manually.' ) );
		}
	};

	return (
		<Button
			variant="ghost"
			size="icon"
			onClick={ copy }
			aria-label={ copied ? __( 'Copied' ) : __( 'Copy to clipboard' ) }
			className="fd:shrink-0"
		>
			{ copied ? (
				<Check aria-hidden="true" className="fd:text-emerald-600" />
			) : (
				<Copy aria-hidden="true" />
			) }
		</Button>
	);
}

function EmbedRow( {
	icon: Icon,
	title,
	description,
	code,
}: {
	icon: LucideIcon;
	title: string;
	description: string;
	code?: string;
} ) {
	return (
		<div className="fd:flex fd:items-start fd:gap-3.5 fd:border-b fd:border-slate-150 fd:px-5 fd:py-4 fd:last:border-b-0 fd:dark:border-slate-800/70">
			<span className="fd:mt-0.5 fd:shrink-0 fd:text-slate-400 fd:dark:text-slate-500">
				<Icon aria-hidden="true" className="fd:size-4" />
			</span>

			<div className="fd:min-w-0 fd:flex-1">
				<p className="fd:text-[0.875rem] fd:font-medium fd:text-slate-800 fd:dark:text-slate-100">
					{ title }
				</p>
				<p className="fd:mt-0.5 fd:max-w-[56ch] fd:text-[0.8125rem] fd:leading-relaxed fd:text-slate-500 fd:dark:text-slate-400">
					{ description }
				</p>
			</div>

			{ code ? (
				<div className="fd:flex fd:shrink-0 fd:items-center fd:gap-1">
					<code className="fd:rounded-md fd:border fd:border-slate-200 fd:bg-slate-50 fd:px-2 fd:py-1 fd:font-mono fd:text-[0.75rem] fd:text-slate-700 fd:dark:border-slate-700 fd:dark:bg-slate-800 fd:dark:text-slate-200">
						{ code }
					</code>
					<CopyButton value={ code } />
				</div>
			) : null }
		</div>
	);
}

/**
 * Advanced: where the picker can be placed, and the one destructive action.
 *
 * The reset used to render beneath all five settings tabs. Giving it a page of
 * its own removes that repetition and lets it carry proper weight, while the
 * embedding reference stops the tab being a single-item dead end — the shortcode
 * and block names are otherwise only findable in the readme.
 */
export function AdvancedPanel() {
	return (
		<div className="fd:space-y-5 fd:p-6">
			<section className="fd:overflow-hidden fd:rounded-xl fd:border fd:border-slate-200/80 fd:bg-white fd:dark:border-slate-800 fd:dark:bg-slate-900">
				<div className="fd:border-b fd:border-slate-150 fd:px-5 fd:py-3 fd:dark:border-slate-800">
					<h3 className="fd:text-[0.875rem] fd:font-semibold fd:text-slate-900 fd:dark:text-slate-50">
						{ __( 'Place the picker yourself' ) }
					</h3>
					<p className="fd:mt-0.5 fd:max-w-[62ch] fd:text-[0.8125rem] fd:leading-relaxed fd:text-slate-500 fd:dark:text-slate-400">
						{ __(
							'The picker writes to the cart session, so it feeds the order from anywhere on the site — not only from the checkout page.'
						) }
					</p>
				</div>

				<EmbedRow
					icon={ Code2 }
					title={ __( 'Shortcode' ) }
					description={ __( 'For classic themes and any builder without a dedicated widget.' ) }
					code={ SHORTCODE }
				/>
				<EmbedRow
					icon={ Blocks }
					title={ __( 'Block editor' ) }
					description={ __(
						'Search for "Delivery date picker" in the inserter. Inside the Checkout block, add "Delivery date & time".'
					) }
				/>
				<EmbedRow
					icon={ LayoutTemplate }
					title={ __( 'Elementor' ) }
					description={ __(
						'The "Delivery Date Picker" widget, under the Delivery category, with colour and radius controls.'
					) }
				/>
			</section>

			<DangerZone />
		</div>
	);
}
