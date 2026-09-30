import { useState } from 'react';
import { Check, Copy, Blocks, LayoutTemplate, Code2 } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { DangerZone } from './DangerZone';
import { useUiStore } from '@/lib/store';
import { __ } from '@/lib/i18n';

const SHORTCODE = '[ddts_delivery_picker]';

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
			className="ddts:shrink-0"
		>
			{ copied ? (
				<Check aria-hidden="true" className="ddts:text-emerald-600" />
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
		<div className="ddts:flex ddts:items-start ddts:gap-3.5 ddts:border-b ddts:border-stone-150 ddts:px-5 ddts:py-4 ddts:last:border-b-0 ddts:dark:border-stone-800/70">
			<span className="ddts:mt-0.5 ddts:shrink-0 ddts:text-stone-400 ddts:dark:text-stone-500">
				<Icon aria-hidden="true" className="ddts:size-4" />
			</span>

			<div className="ddts:min-w-0 ddts:flex-1">
				<p className="ddts:text-[0.875rem] ddts:font-medium ddts:text-stone-800 ddts:dark:text-stone-100">
					{ title }
				</p>
				<p className="ddts:mt-0.5 ddts:max-w-[56ch] ddts:text-[0.8125rem] ddts:leading-relaxed ddts:text-stone-500 ddts:dark:text-stone-400">
					{ description }
				</p>
			</div>

			{ code ? (
				<div className="ddts:flex ddts:shrink-0 ddts:items-center ddts:gap-1">
					<code className="ddts:rounded-md ddts:border ddts:border-stone-200 ddts:bg-stone-50 ddts:px-2 ddts:py-1 ddts:font-mono ddts:text-[0.75rem] ddts:text-stone-700 ddts:dark:border-stone-700 ddts:dark:bg-stone-800 ddts:dark:text-stone-200">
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
		<div className="ddts:space-y-5 ddts:p-6">
			<section className="ddts:overflow-hidden ddts:rounded-xl ddts:border ddts:border-stone-200/80 ddts:bg-white ddts:dark:border-stone-800 ddts:dark:bg-stone-900">
				<div className="ddts:border-b ddts:border-stone-150 ddts:px-5 ddts:py-3 ddts:dark:border-stone-800">
					<h3 className="ddts:text-[0.875rem] ddts:font-semibold ddts:text-stone-900 ddts:dark:text-stone-50">
						{ __( 'Place the picker yourself' ) }
					</h3>
					<p className="ddts:mt-0.5 ddts:max-w-[62ch] ddts:text-[0.8125rem] ddts:leading-relaxed ddts:text-stone-500 ddts:dark:text-stone-400">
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
