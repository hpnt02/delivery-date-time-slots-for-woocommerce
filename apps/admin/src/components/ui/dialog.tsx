import * as React from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import { cn } from '@/lib/cn';
import { useEffectiveTheme } from '@/lib/theme';

const Dialog = DialogPrimitive.Root;
const DialogTrigger = DialogPrimitive.Trigger;
const DialogClose = DialogPrimitive.Close;

const DialogOverlay = React.forwardRef<
	React.ElementRef< typeof DialogPrimitive.Overlay >,
	React.ComponentPropsWithoutRef< typeof DialogPrimitive.Overlay >
>( ( { className, ...props }, ref ) => (
	<DialogPrimitive.Overlay
		ref={ ref }
		className={ cn(
			// Above the admin bar (99999) and the collapsed admin menu.
			'ddts:fixed ddts:inset-0 ddts:z-[160001] ddts:bg-black/50',
			'ddts:data-[state=open]:animate-in ddts:data-[state=closed]:animate-out',
			'ddts:data-[state=open]:fade-in-0 ddts:data-[state=closed]:fade-out-0',
			className
		) }
		{ ...props }
	/>
) );
DialogOverlay.displayName = DialogPrimitive.Overlay.displayName;

/**
 * Portaled content re-stamps data-theme.
 *
 * Radix mounts this on document.body, outside `.ddts-themed`, so without the
 * stamp every `ddts:dark:*` class inside the dialog silently no-ops. Setting it
 * here means no call site ever has to think about it.
 */
const DialogContent = React.forwardRef<
	React.ElementRef< typeof DialogPrimitive.Content >,
	React.ComponentPropsWithoutRef< typeof DialogPrimitive.Content >
>( ( { className, children, ...props }, ref ) => {
	const theme = useEffectiveTheme();

	return (
		<DialogPrimitive.Portal>
			<DialogOverlay />
			<DialogPrimitive.Content
				ref={ ref }
				data-theme={ theme }
				className={ cn(
					'ddts:fixed ddts:left-1/2 ddts:top-1/2 ddts:z-[160002] ddts:w-full ddts:max-w-lg',
					'ddts:-translate-x-1/2 ddts:-translate-y-1/2',
					'ddts:gap-0 ddts:p-0 ddts:rounded-lg ddts:border ddts:border-stone-200 ddts:bg-white ddts:shadow-lg',
					'ddts:dark:border-stone-800 ddts:dark:bg-stone-900',
					'ddts:data-[state=open]:animate-in ddts:data-[state=closed]:animate-out',
					'ddts:data-[state=open]:zoom-in-95 ddts:data-[state=closed]:zoom-out-95',
					className
				) }
				{ ...props }
			>
				{ children }
				<DialogPrimitive.Close
					className={ cn(
						'ddts:absolute ddts:right-4 ddts:top-4 ddts:rounded-sm ddts:opacity-60 ddts:transition-opacity',
						'ddts:hover:opacity-100 ddts:focus-visible:outline-none ddts:focus-visible:ring-2 ddts:focus-visible:ring-brand-500'
					) }
				>
					<X aria-hidden="true" className="ddts:size-4" />
					<span className="ddts:sr-only">Close</span>
				</DialogPrimitive.Close>
			</DialogPrimitive.Content>
		</DialogPrimitive.Portal>
	);
} );
DialogContent.displayName = DialogPrimitive.Content.displayName;

/** Head card / body card / footer — a single stacked header reads cramped. */
const DialogHeader = ( { className, ...props }: React.HTMLAttributes< HTMLDivElement > ) => (
	<div
		className={ cn(
			'ddts:flex ddts:flex-col ddts:gap-1.5 ddts:border-b ddts:border-stone-200 ddts:px-6 ddts:py-4 ddts:dark:border-stone-800',
			className
		) }
		{ ...props }
	/>
);
DialogHeader.displayName = 'DialogHeader';

const DialogBody = ( { className, ...props }: React.HTMLAttributes< HTMLDivElement > ) => (
	<div className={ cn( 'ddts:px-6 ddts:py-5', className ) } { ...props } />
);
DialogBody.displayName = 'DialogBody';

const DialogFooter = ( { className, ...props }: React.HTMLAttributes< HTMLDivElement > ) => (
	<div
		className={ cn(
			'ddts:flex ddts:items-center ddts:justify-end ddts:gap-2 ddts:border-t ddts:border-stone-200 ddts:px-6 ddts:py-4 ddts:dark:border-stone-800',
			className
		) }
		{ ...props }
	/>
);
DialogFooter.displayName = 'DialogFooter';

const DialogTitle = React.forwardRef<
	React.ElementRef< typeof DialogPrimitive.Title >,
	React.ComponentPropsWithoutRef< typeof DialogPrimitive.Title >
>( ( { className, ...props }, ref ) => (
	<DialogPrimitive.Title
		ref={ ref }
		className={ cn(
			'ddts:text-base ddts:font-semibold ddts:text-stone-900 ddts:dark:text-stone-50',
			className
		) }
		{ ...props }
	/>
) );
DialogTitle.displayName = DialogPrimitive.Title.displayName;

const DialogDescription = React.forwardRef<
	React.ElementRef< typeof DialogPrimitive.Description >,
	React.ComponentPropsWithoutRef< typeof DialogPrimitive.Description >
>( ( { className, ...props }, ref ) => (
	<DialogPrimitive.Description
		ref={ ref }
		className={ cn( 'ddts:text-sm ddts:text-stone-500 ddts:dark:text-stone-400', className ) }
		{ ...props }
	/>
) );
DialogDescription.displayName = DialogPrimitive.Description.displayName;

export {
	Dialog,
	DialogTrigger,
	DialogClose,
	DialogContent,
	DialogHeader,
	DialogBody,
	DialogFooter,
	DialogTitle,
	DialogDescription,
};
