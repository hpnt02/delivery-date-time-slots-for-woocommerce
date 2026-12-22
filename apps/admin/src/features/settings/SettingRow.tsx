import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/cn';
import { Label } from '@/components/ui/label';

interface SettingRowProps {
	label: string;
	description?: string;
	htmlFor?: string;
	/** Icon chip on the left, the same row shape as the other Flexa screens. */
	icon?: LucideIcon;
	/** Right-aligned control. */
	children: ReactNode;
	/** Widen the control column for inputs that need room. */
	wide?: boolean;
	className?: string;
}

/** Icon chip · label + description · right-aligned control. */
export function SettingRow( {
	label,
	description,
	htmlFor,
	icon: Icon,
	children,
	wide = false,
	className,
}: SettingRowProps ) {
	return (
		<div
			className={ cn(
				'fd:flex fd:items-center fd:gap-3 fd:px-5 fd:py-4',
				'fd:border-b fd:border-slate-100 fd:last:border-b-0 fd:dark:border-slate-700/60',
				className
			) }
		>
			{ Icon ? (
				<span
					aria-hidden="true"
					className="fd:flex fd:size-10 fd:shrink-0 fd:items-center fd:justify-center fd:rounded-lg fd:bg-slate-100 fd:text-slate-600 fd:dark:bg-white/10 fd:dark:text-slate-300"
				>
					<Icon className="fd:size-4" />
				</span>
			) : null }

			<div className="fd:min-w-0 fd:flex-1">
				<Label
					htmlFor={ htmlFor }
					className="fd:block fd:text-sm fd:font-semibold fd:text-slate-900 fd:dark:text-slate-50"
				>
					{ label }
				</Label>
				{ description ? (
					<p className="fd:mt-0.5 fd:max-w-[60ch] fd:text-xs fd:leading-relaxed fd:text-slate-500 fd:dark:text-slate-400">
						{ description }
					</p>
				) : null }
			</div>

			<div
				className={ cn(
					'fd:flex fd:shrink-0 fd:items-center fd:justify-end',
					wide ? 'fd:w-56' : 'fd:w-auto'
				) }
			>
				{ children }
			</div>
		</div>
	);
}
