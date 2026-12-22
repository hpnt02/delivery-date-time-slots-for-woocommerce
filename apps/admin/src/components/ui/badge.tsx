import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/cn';

const badgeVariants = cva(
	'fd:inline-flex fd:items-center fd:gap-1 fd:rounded-full fd:px-2 fd:py-0.5 fd:text-xs fd:font-medium',
	{
		variants: {
			tone: {
				neutral:
					'fd:bg-slate-100 fd:text-slate-700 fd:dark:bg-slate-800 fd:dark:text-slate-200',
				brand: 'fd:bg-brand-50 fd:text-brand-700 fd:dark:bg-brand-700/20 fd:dark:text-brand-200',
				success:
					'fd:bg-emerald-50 fd:text-emerald-700 fd:dark:bg-emerald-500/15 fd:dark:text-emerald-300',
				danger: 'fd:bg-red-50 fd:text-red-700 fd:dark:bg-red-500/15 fd:dark:text-red-300',
				warn: 'fd:bg-amber-50 fd:text-amber-800 fd:dark:bg-amber-500/15 fd:dark:text-amber-300',
			},
		},
		defaultVariants: { tone: 'neutral' },
	}
);

export interface BadgeProps
	extends React.HTMLAttributes< HTMLSpanElement >,
		VariantProps< typeof badgeVariants > {}

const Badge = React.forwardRef< HTMLSpanElement, BadgeProps >(
	( { className, tone, ...props }, ref ) => (
		<span ref={ ref } className={ cn( badgeVariants( { tone } ), className ) } { ...props } />
	)
);
Badge.displayName = 'Badge';

export { Badge, badgeVariants };
