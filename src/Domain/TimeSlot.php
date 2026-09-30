<?php
declare(strict_types=1);

namespace DDTS\Domain;

use DDTS\Support\Dates;
use DDTS\Support\Settings;

defined( 'ABSPATH' ) || exit;

/**
 * One configured delivery window, e.g. 09:00–12:00 on weekdays only.
 */
final class TimeSlot {

	/**
	 * @param int[] $weekdays Days this slot runs on, 0 = Sunday. Empty = every day.
	 */
	public function __construct(
		public readonly string $id,
		public readonly string $label,
		public readonly string $start,
		public readonly string $end,
		public readonly bool $enabled = true,
		public readonly array $weekdays = [],
		/** ISO dates this slot is pinned to. Non-empty means it runs on these and nothing else. */
		public readonly array $dates = [],
		/** Maximum orders in this slot per day. 0 = unlimited. */
		public readonly int $capacity = 0,
	) {}

	/** @param array<string,mixed> $raw A row from Settings::get('time_slots'). */
	public static function from_array( array $raw ): ?self {
		$id    = isset( $raw['id'] ) ? (string) $raw['id'] : '';
		$start = isset( $raw['start'] ) ? (string) $raw['start'] : '';
		$end   = isset( $raw['end'] ) ? (string) $raw['end'] : '';

		if ( '' === $id || ! Dates::is_valid_time( $start ) || ! Dates::is_valid_time( $end ) ) {
			return null;
		}

		$weekdays = isset( $raw['weekdays'] ) && is_array( $raw['weekdays'] )
			? array_values(
				array_unique(
					array_filter(
						array_map( 'intval', $raw['weekdays'] ),
						static fn ( int $d ): bool => $d >= 0 && $d <= 6
					)
				)
			)
			: [];

		$dates = isset( $raw['dates'] ) && is_array( $raw['dates'] )
			? array_values(
				array_unique(
					array_filter(
						array_map( 'strval', $raw['dates'] ),
						static fn ( string $d ): bool => Dates::is_valid( $d )
					)
				)
			)
			: [];

		return new self(
			$id,
			(string) ( $raw['label'] ?? '' ),
			$start,
			$end,
			! isset( $raw['enabled'] ) || (bool) $raw['enabled'],
			$weekdays,
			$dates,
			max( 0, (int) ( $raw['capacity'] ?? 0 ) ),
		);
	}

	/** True when this slot is offered on the given weekday (0 = Sunday). */
	public function runs_on( ?int $weekday ): bool {
		// Empty means unrestricted, which is both the default and how slots
		// created before per-weekday assignment existed behave.
		if ( [] === $this->weekdays || null === $weekday ) {
			return true;
		}

		return in_array( $weekday, $this->weekdays, true );
	}

	/** True when this slot is pinned to specific dates rather than to weekdays. */
	public function is_date_pinned(): bool {
		return [] !== $this->dates;
	}

	/** True when this slot names the given date explicitly. */
	public function runs_on_date( string $date ): bool {
		return in_array( $date, $this->dates, true );
	}

	public function runs_every_day(): bool {
		return [] === $this->weekdays && [] === $this->dates;
	}

	/** The localised "09:00 – 12:00" range, independent of the admin's label. */
	public function time_range(): string {
		return sprintf(
			/* translators: 1: slot start time, 2: slot end time. */
			_x( '%1$s – %2$s', 'time slot range', 'delivery-date-time-slots-for-woocommerce' ),
			Dates::format_time( $this->start ),
			Dates::format_time( $this->end )
		);
	}

	/**
	 * How this slot reads to a shopper, honouring the store-wide display mode.
	 *
	 * An empty label always collapses to the bare range, whatever the mode, so a
	 * slot the admin never named can never render as an empty radio option.
	 *
	 * @param string|null $mode One of Settings::allowed_slot_display_modes();
	 *                          null reads the saved setting.
	 */
	public function display_label( ?string $mode = null ): string {
		$mode ??= (string) Settings::instance()->get( 'slot_display_mode', 'label' );

		if ( '' === $this->label || 'time' === $mode ) {
			return $this->time_range();
		}

		if ( 'both' === $mode ) {
			return sprintf(
				/* translators: 1: slot label, e.g. "Morning". 2: slot time range, e.g. "09:00 – 12:00". */
				_x( '%1$s (%2$s)', 'time slot label with range', 'delivery-date-time-slots-for-woocommerce' ),
				$this->label,
				$this->time_range()
			);
		}

		return $this->label;
	}

	/** @return array<string,mixed> */
	public function to_array(): array {
		return [
			'id'       => $this->id,
			'label'    => $this->display_label(),
			'start'    => $this->start,
			'end'      => $this->end,
			'enabled'  => $this->enabled,
			'weekdays' => $this->weekdays,
			'dates'     => $this->dates,
			'capacity' => $this->capacity,
		];
	}
}
