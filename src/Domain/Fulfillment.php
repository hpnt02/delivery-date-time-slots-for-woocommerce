<?php
declare(strict_types=1);

namespace DDTS\Domain;

use DDTS\Support\Settings;

defined( 'ABSPATH' ) || exit;

/** Resolves configured pickup locations and isolates their slot capacity. */
final class Fulfillment {
	/** @return array<string,mixed>|null */
	public static function location( string $id ): ?array {
		foreach ( (array) Settings::instance()->get( 'pickup_locations', [] ) as $location ) {
			if ( is_array( $location ) && ( $location['id'] ?? '' ) === $id ) { return $location; }
		}
		return null;
	}
	public static function valid( Selection $selection ): bool {
		if ( 'delivery' === $selection->fulfillment ) { return Settings::instance()->bool( 'delivery_enabled' ); }
		return Settings::instance()->bool( 'pickup_enabled' ) && null !== self::location( $selection->location_id );
	}
	public static function capacity_slot_id( Selection $selection ): string {
		if ( 'delivery' === $selection->fulfillment ) {
			return $selection->slot_id;
		}

		// The indexed database column is VARCHAR(64). A bounded, deterministic
		// key prevents long, otherwise valid location and slot IDs being silently
		// truncated and sharing capacity with another pickup option.
		return 'p:' . substr( hash( 'sha256', $selection->location_id . ':' . $selection->slot_id ), 0, 62 );
	}
	/** @return string[] */
	public static function allowed_slot_ids( string $fulfillment, string $location_id ): array {
		if ( 'pickup' !== $fulfillment ) { return []; }
		$location = self::location( $location_id );
		return is_array( $location['slot_ids'] ?? null ) ? array_values( array_filter( array_map( 'sanitize_key', $location['slot_ids'] ) ) ) : [];
	}
}
