import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { Label } from '@/components/ui/label';

interface SettingRowProps {
	label: string;
	description?: string;
	htmlFor?: string;
	/** Right-aligned control. */
	children: ReactNode;
	/** Widen the control column for inputs that need room. */
	wide?: boolean;
	className?: string;
}

/**
 * One "Label : [control] description" line.
 *
 * There is deliberately no icon chip. A grey rounded square holding a Lucide
 * glyph on every single row is the most recognisable generated-settings-page
 * pattern there is; it adds no information here because the label already says
 * what the row does. Icons stay in the section nav, where they aid scanning.
 */
export function SettingRow( {
	label,
	description,
	htmlFor,
	children,
	wide = false,
	className,
}: SettingRowProps ) {
	return (
		<div
			className={ cn(
				'ddts:group ddts:flex ddts:items-start ddts:gap-6 ddts:px-6 ddts:py-4 ddts:transition-colors',
				'ddts:border-b ddts:border-stone-150 ddts:last:border-b-0',
				'ddts:hover:bg-stone-50/70 ddts:dark:border-stone-800/70 ddts:dark:hover:bg-stone-800/30',
				className
			) }
		>
			<div className="ddts:min-w-0 ddts:flex-1 ddts:pt-0.5">
				<Label htmlFor={ htmlFor } className="ddts:text-[0.875rem]">
					{ label }
				</Label>
				{ description ? (
					<p className="ddts:mt-1 ddts:max-w-[52ch] ddts:text-[0.8125rem] ddts:leading-relaxed ddts:text-stone-500 ddts:dark:text-stone-400">
						{ description }
					</p>
				) : null }
			</div>

			<div
				className={ cn(
					'ddts:flex ddts:shrink-0 ddts:items-center ddts:justify-end',
					wide ? 'ddts:w-56' : 'ddts:w-auto'
				) }
			>
				{ children }
			</div>
		</div>
	);
}
