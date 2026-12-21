/**
 * Loading state shaped like the screen it replaces.
 *
 * A centred spinner tells the user nothing about what is coming and makes the
 * layout jump when data lands; these blocks occupy the real geometry.
 */
export function SettingsSkeleton() {
	return (
		<div className="fd:min-h-screen fd:bg-slate-100/70 fd:dark:bg-slate-950">
			<header className="fd:border-b fd:border-slate-200 fd:bg-white fd:px-6 fd:py-6 fd:dark:border-slate-800 fd:dark:bg-slate-900">
				<div className="fd:mx-auto fd:max-w-6xl fd:space-y-2">
					<div className="fd:h-6 fd:w-64 fd:animate-pulse fd:rounded fd:bg-slate-150 fd:dark:bg-slate-800" />
					<div className="fd:h-4 fd:w-80 fd:animate-pulse fd:rounded fd:bg-slate-150 fd:dark:bg-slate-800" />
				</div>
			</header>

			<div className="fd:mx-auto fd:mt-7 fd:flex fd:max-w-6xl fd:flex-col fd:gap-7 fd:px-6 fd:md:flex-row">
				<div className="fd:shrink-0 fd:space-y-1.5 fd:md:w-60">
					{ Array.from( { length: 5 } ).map( ( _, i ) => (
						<div
							key={ i }
							className="fd:h-9 fd:animate-pulse fd:rounded-md fd:bg-slate-150 fd:dark:bg-slate-800"
						/>
					) ) }
				</div>

				<div className="fd:min-w-0 fd:flex-1 fd:rounded-xl fd:border fd:border-slate-200 fd:bg-white fd:dark:border-slate-800 fd:dark:bg-slate-900">
					<div className="fd:border-b fd:border-slate-150 fd:px-6 fd:py-5 fd:dark:border-slate-800">
						<div className="fd:h-5 fd:w-32 fd:animate-pulse fd:rounded fd:bg-slate-150 fd:dark:bg-slate-800" />
					</div>

					{ Array.from( { length: 5 } ).map( ( _, i ) => (
						<div
							key={ i }
							className="fd:flex fd:items-center fd:gap-6 fd:border-b fd:border-slate-150 fd:px-6 fd:py-5 fd:last:border-b-0 fd:dark:border-slate-800/70"
						>
							<div className="fd:flex-1 fd:space-y-2">
								<div className="fd:h-4 fd:w-40 fd:animate-pulse fd:rounded fd:bg-slate-150 fd:dark:bg-slate-800" />
								<div className="fd:h-3 fd:w-3/5 fd:animate-pulse fd:rounded fd:bg-slate-150 fd:dark:bg-slate-800" />
							</div>
							<div className="fd:h-5 fd:w-9 fd:shrink-0 fd:animate-pulse fd:rounded-full fd:bg-slate-150 fd:dark:bg-slate-800" />
						</div>
					) ) }
				</div>
			</div>
		</div>
	);
}
