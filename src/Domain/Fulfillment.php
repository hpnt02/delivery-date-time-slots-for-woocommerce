<?php
declare(strict_types=1);

namespace Flexa\Delivery\Domain;

use Flexa\Delivery\Support\Settings;

defined( 'ABSPATH' ) || exit;

/**
 * Delivery or pickup, and how that choice is kept in step with WooCommerce.
 *
 * Two modes, set by `fulfillment_mode`:
 *
 * - plugin: the picker's own chooser is the only place a shopper says how
 *   they get the order. WooCommerce's shipping options are narrowed to match
 *   it — delivery hides WooCommerce's pickup methods, pickup replaces every
 *   rate with one free "Pickup: <location>" rate — so the two can never
 *   disagree and a pickup is never charged for a courier.
 * - woocommerce: the shopper chooses in WooCommerce's shipping options and
 *   the picker follows; a pickup method there means a pickup here.
 */
final class Fulfillment {
	/** Session key for the chooser's value while no date has been picked yet. */
	public const PREF_KEY = 'flexa_delivery_fulfillment';

	/** Rate id of the pickup rate this plugin supplies in plugin mode. */
	public const PICKUP_RATE = 'flexa_delivery_pickup';

	/** WooCommerce shipping methods that mean "the customer collects it". */
	private const PICKUP_METHODS = [ 'local_pickup', 'pickup_location', self::PICKUP_RATE ];

	public static function hooks(): void {
		add_filter( 'woocommerce_cart_shipping_packages', [ self::class, 'tag_packages' ] );
		add_filter( 'woocommerce_package_rates', [ self::class, 'filter_rates' ], 100, 2 );
	}

	public static function mode(): string {
		return 'woocommerce' === Settings::instance()->get( 'fulfillment_mode', 'plugin' ) ? 'woocommerce' : 'plugin';
	}

	/**
	 * True when this plugin decides delivery or pickup and shapes the shipping
	 * rates. With "Offer pickup" off that still holds: the shop offers no
	 * pickup, so WooCommerce's own pickup methods are hidden too, instead of
	 * letting a pickup through that knows no store, date rules or capacity.
	 */
	public static function plugin_managed(): bool {
		return 'plugin' === self::mode() && Settings::instance()->bool( 'enabled' );
	}

	/** "District 1 store, 12 Lê Lợi" — name and street address for one-line display. */
	public static function location_text( ?array $location, string $fallback = '' ): string {
		if ( ! is_array( $location ) ) {
			return $fallback;
		}

		$name    = (string) ( $location['label'] ?? '' );
		$address = trim( (string) ( $location['address'] ?? '' ) );

		return '' === $address ? $name : sprintf(
			/* translators: 1: pickup location name, 2: its street address. */
			_x( '%1$s, %2$s', 'pickup location name and address', 'flexa-delivery' ),
			$name,
			$address
		);
	}

	/** Pickup is switched on and has at least one store to collect from. */
	public static function pickup_usable(): bool {
		$settings = Settings::instance();

		return $settings->bool( 'pickup_enabled' ) && [] !== (array) $settings->get( 'pickup_locations', [] );
	}

	public static function location( string $id ): ?array {
		foreach ( (array) Settings::instance()->get( 'pickup_locations', [] ) as $location ) {
			if ( is_array( $location ) && ( $location['id'] ?? '' ) === $id ) { return $location; }
		}
		return null;
	}

	public static function valid( Selection $selection ): bool {
		$settings = Settings::instance();

		if ( 'delivery' === $selection->fulfillment ) {
			// With no usable pickup either, delivery is the only way an order can
			// be placed at all, whatever the switch says.
			return $settings->bool( 'delivery_enabled' ) || 'woocommerce' === self::mode() || ! self::pickup_usable();
		}

		if ( 'woocommerce' === self::mode() ) {
			// WooCommerce already decided this is a pickup. Locations are optional
			// here; when the shop has defined some, one of them must be chosen.
			return [] === (array) $settings->get( 'pickup_locations', [] ) || null !== self::location( $selection->location_id );
		}

		return $settings->bool( 'pickup_enabled' ) && null !== self::location( $selection->location_id );
	}

	/**
	 * Whether the choice still agrees with the shipping method in the cart.
	 * Only WooCommerce mode can drift: there the shopper may switch shipping
	 * method after picking a date.
	 */
	public static function matches_shipping( Selection $selection ): bool {
		if ( 'woocommerce' !== self::mode() ) {
			return true;
		}

		$pickup = self::chosen_method_is_pickup();

		return null === $pickup || ( 'pickup' === $selection->fulfillment ) === $pickup;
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

	public static function allowed_slot_ids( string $fulfillment, string $location_id ): array {
		if ( 'pickup' !== $fulfillment ) { return []; }
		$location = self::location( $location_id );
		return is_array( $location['slot_ids'] ?? null ) ? array_values( array_filter( array_map( 'sanitize_key', $location['slot_ids'] ) ) ) : [];
	}

	/**
	 * [fulfillment, location id] the shopper is on: the saved selection, or the
	 * chooser's value from before a date was picked, or the default.
	 *
	 * @return array{0:string,1:string}
	 */
	public static function current(): array {
		[ $fulfillment, $location_id ] = self::stored();

		if ( 'plugin' !== self::mode() ) {
			return [ $fulfillment, $location_id ];
		}

		// A choice remembered before the merchant changed the settings (pickup
		// switched off, a store removed) must not outlive them.
		$settings  = Settings::instance();
		$locations = (array) $settings->get( 'pickup_locations', [] );
		$pickup_ok = self::pickup_usable();

		if ( 'pickup' === $fulfillment && $pickup_ok ) {
			return [ 'pickup', null !== self::location( $location_id ) ? $location_id : (string) ( $locations[0]['id'] ?? '' ) ];
		}

		if ( ! $settings->bool( 'delivery_enabled' ) && $pickup_ok ) {
			return [ 'pickup', (string) ( $locations[0]['id'] ?? '' ) ];
		}

		return [ 'delivery', '' ];
	}

	/** @return array{0:string,1:string} */
	private static function stored(): array {
		$selection = Booking::session_get();

		if ( $selection ) {
			return [ $selection->fulfillment, $selection->location_id ];
		}

		$session = function_exists( 'WC' ) && isset( WC()->session ) ? WC()->session : null;
		$pref    = $session ? $session->get( self::PREF_KEY ) : null;

		if ( 'woocommerce' === self::mode() && null !== self::chosen_method_is_pickup() ) {
			$pickup   = self::chosen_method_is_pickup();
			$location = is_array( $pref ) && 'pickup' === ( $pref[0] ?? '' ) ? sanitize_key( (string) ( $pref[1] ?? '' ) ) : '';
			$first    = (array) Settings::instance()->get( 'pickup_locations', [] );

			return $pickup ? [ 'pickup', '' !== $location ? $location : (string) ( $first[0]['id'] ?? '' ) ] : [ 'delivery', '' ];
		}

		if ( is_array( $pref ) && in_array( $pref[0] ?? '', [ 'delivery', 'pickup' ], true ) ) {
			return [ (string) $pref[0], sanitize_key( (string) ( $pref[1] ?? '' ) ) ];
		}

		return [ 'delivery', '' ];
	}

	/** Keep the chooser's value even while no date is chosen. */
	public static function remember( string $fulfillment, string $location_id ): void {
		$session = function_exists( 'WC' ) && isset( WC()->session ) ? WC()->session : null;

		if ( $session ) {
			$session->set( self::PREF_KEY, [ 'pickup' === $fulfillment ? 'pickup' : 'delivery', sanitize_key( $location_id ) ] );
		}
	}

	public static function is_pickup_method( string $rate_id ): bool {
		return in_array( strtok( $rate_id, ':' ), self::PICKUP_METHODS, true );
	}

	/** Whether WooCommerce's chosen shipping method is a pickup; null when unknown. */
	public static function chosen_method_is_pickup(): ?bool {
		$session = function_exists( 'WC' ) && isset( WC()->session ) ? WC()->session : null;
		$chosen  = $session ? (array) $session->get( 'chosen_shipping_methods', [] ) : [];
		$rate_id = (string) ( $chosen[0] ?? '' );

		return '' === $rate_id ? null : self::is_pickup_method( $rate_id );
	}

	/**
	 * WooCommerce caches rates per package, so the choice has to be part of
	 * the package or switching to pickup would keep serving the courier rates.
	 *
	 * @param array<int,array<string,mixed>> $packages
	 * @return array<int,array<string,mixed>>
	 */
	public static function tag_packages( $packages ) {
		if ( ! is_array( $packages ) || ! self::plugin_managed() ) {
			return $packages;
		}

		$key = implode( ':', self::current() );

		foreach ( $packages as $i => $package ) {
			if ( is_array( $package ) ) {
				$packages[ $i ]['flexa_delivery_fulfillment'] = $key;
			}
		}

		return $packages;
	}

	/**
	 * @param array<string,\WC_Shipping_Rate> $rates
	 * @param array<string,mixed>             $package
	 * @return array<string,\WC_Shipping_Rate>
	 */
	public static function filter_rates( $rates, $package = [] ) {
		unset( $package );

		if ( ! is_array( $rates ) || ! self::plugin_managed() ) {
			return $rates;
		}

		[ $fulfillment, $location_id ] = self::current();

		if ( 'pickup' === $fulfillment ) {
			$location = self::location( $location_id );
			$place    = is_array( $location ) ? (string) ( $location['label'] ?? '' ) : '';
			$rate     = new \WC_Shipping_Rate(
				self::PICKUP_RATE,
				'' !== $place
					/* translators: %s: pickup location name. Kept short: WooCommerce repeats it in order emails. */
					? sprintf( __( 'Pickup – %s', 'flexa-delivery' ), $place )
					: __( 'Pickup', 'flexa-delivery' ),
				0,
				[],
				self::PICKUP_RATE,
				0
			);

			return [ self::PICKUP_RATE => $rate ];
		}

		foreach ( $rates as $id => $rate ) {
			if ( self::is_pickup_method( (string) $id ) ) {
				unset( $rates[ $id ] );
			}
		}

		return $rates;
	}
}
