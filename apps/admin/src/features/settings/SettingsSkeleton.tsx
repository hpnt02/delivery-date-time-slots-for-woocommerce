/**
 * Loading state shaped like the screen it replaces.
 *
 * A centred spinner tells the user nothing about what is coming and makes the
 * layout jump when data lands; these blocks occupy the real geometry.
 */
export function SettingsSkeleton() {
	return (
		<div className="ddts:min-h-screen ddts:bg-stone-100/70 ddts:dark:bg-stone-950">
			<header className="ddts:border-b ddts:border-stone-200 ddts:bg-white ddts:px-6 ddts:py-6 ddts:dark:border-stone-800 ddts:dark:bg-stone-900">
				<div className="ddts:mx-auto ddts:max-w-6xl ddts:space-y-2">
					<div className="ddts:h-6 ddts:w-64 ddts:animate-pulse ddts:rounded ddts:bg-stone-150 ddts:dark:bg-stone-800" />
					<div className="ddts:h-4 ddts:w-80 ddts:animate-pulse ddts:rounded ddts:bg-stone-150 ddts:dark:bg-stone-800" />
				</div>
			</header>

			<div className="ddts:mx-auto ddts:mt-7 ddts:flex ddts:max-w-6xl ddts:flex-col ddts:gap-7 ddts:px-6 ddts:md:flex-row">
				<div className="ddts:shrink-0 ddts:space-y-1.5 ddts:md:w-60">
					{ Array.from( { length: 5 } ).map( ( _, i ) => (
						<div
							key={ i }
							className="ddts:h-9 ddts:animate-pulse ddts:rounded-md ddts:bg-stone-150 ddts:dark:bg-stone-800"
						/>
					) ) }
				</div>

				<div className="ddts:min-w-0 ddts:flex-1 ddts:rounded-xl ddts:border ddts:border-stone-200 ddts:bg-white ddts:dark:border-stone-800 ddts:dark:bg-stone-900">
					<div className="ddts:border-b ddts:border-stone-150 ddts:px-6 ddts:py-5 ddts:dark:border-stone-800">
						<div className="ddts:h-5 ddts:w-32 ddts:animate-pulse ddts:rounded ddts:bg-stone-150 ddts:dark:bg-stone-800" />
					</div>

					{ Array.from( { length: 5 } ).map( ( _, i ) => (
						<div
							key={ i }
							className="ddts:flex ddts:items-center ddts:gap-6 ddts:border-b ddts:border-stone-150 ddts:px-6 ddts:py-5 ddts:last:border-b-0 ddts:dark:border-stone-800/70"
						>
							<div className="ddts:flex-1 ddts:space-y-2">
								<div className="ddts:h-4 ddts:w-40 ddts:animate-pulse ddts:rounded ddts:bg-stone-150 ddts:dark:bg-stone-800" />
								<div className="ddts:h-3 ddts:w-3/5 ddts:animate-pulse ddts:rounded ddts:bg-stone-150 ddts:dark:bg-stone-800" />
							</div>
							<div className="ddts:h-5 ddts:w-9 ddts:shrink-0 ddts:animate-pulse ddts:rounded-full ddts:bg-stone-150 ddts:dark:bg-stone-800" />
						</div>
					) ) }
				</div>
			</div>
		</div>
	);
}
