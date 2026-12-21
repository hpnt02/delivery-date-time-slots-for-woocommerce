<?php
declare(strict_types=1);

namespace Flexa\Delivery\Domain;

use Flexa\Delivery\Support\Dates;

defined( 'ABSPATH' ) || exit;

/**
 * What the customer chose: a calendar date and, optionally, a slot id.
 *
 * This is the single shape that crosses every boundary — REST body, WC session,
 * Store API payload and order meta carry the date, slot and fulfillment context.
 */
final class Selection {

	public function __construct(
		public readonly string $date,
		public readonly string $slot_id = '',
		public readonly string $fulfillment = 'delivery',
		public readonly string $location_id = '',
	) {}

	/** @param array<string,mixed> $raw */
	public static function from_array( array $raw ): ?self {
		$date = isset( $raw['date'] ) ? trim( (string) $raw['date'] ) : '';

		if ( ! Dates::is_valid( $date ) ) {
			return null;
		}

		$slot_id = isset( $raw['slot_id'] ) ? sanitize_key( (string) $raw['slot_id'] ) : '';
		$fulfillment = isset( $raw['fulfillment'] ) ? sanitize_key( (string) $raw['fulfillment'] ) : 'delivery';
		$fulfillment = in_array( $fulfillment, [ 'delivery', 'pickup' ], true ) ? $fulfillment : 'delivery';
		$location_id = isset( $raw['location_id'] ) ? sanitize_key( (string) $raw['location_id'] ) : '';

		return new self( $date, $slot_id, $fulfillment, $location_id );
	}

	public function has_slot(): bool {
		return '' !== $this->slot_id;
	}

	/** @return array{date:string,slot_id:string,fulfillment:string,location_id:string} */
	public function to_array(): array {
		return [
			'date'    => $this->date,
			'slot_id' => $this->slot_id,
			'fulfillment' => $this->fulfillment,
			'location_id' => $this->location_id,
		];
	}

	public function equals( ?self $other ): bool {
		return $other instanceof self
			&& $other->date === $this->date
			&& $other->slot_id === $this->slot_id
			&& $other->fulfillment === $this->fulfillment
			&& $other->location_id === $this->location_id;
	}
}
