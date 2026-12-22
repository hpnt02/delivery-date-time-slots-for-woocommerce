<?php
/**
 * Delivery or pickup: the selection shape, store lookups and capacity keys.
 */
declare(strict_types=1);

use Flexa\Delivery\Domain\Fulfillment;
use Flexa\Delivery\Domain\Selection;

defined( 'ABSPATH' ) || exit;

FD_Test::add(
	'Selection::from_array cleans its input',
	static function (): void {
		FD_Test::same( null, Selection::from_array( [ 'date' => '2026-02-30' ] ), 'an impossible date' );
		FD_Test::same( null, Selection::from_array( [] ), 'no date' );

		$s = Selection::from_array( [ 'date' => ' 2027-01-05 ', 'slot_id' => 'Evening!', 'fulfillment' => 'drone', 'location_id' => 'Store A' ] );
		FD_Test::same(
			[ 'date' => '2027-01-05', 'slot_id' => 'evening', 'fulfillment' => 'delivery', 'location_id' => 'storea' ],
			$s ? $s->to_array() : null,
			'trimmed, keyed, unknown fulfillment falls back to delivery'
		);

		$p = Selection::from_array( [ 'date' => '2027-01-05', 'fulfillment' => 'pickup', 'location_id' => 'store-a' ] );
		FD_Test::true( $p instanceof Selection && $p->equals( new Selection( '2027-01-05', '', 'pickup', 'store-a' ) ), 'pickup round trip' );
		FD_Test::false( $p instanceof Selection && $p->equals( new Selection( '2027-01-05', '', 'pickup', 'store-b' ) ), 'another store is a different choice' );
	}
);

FD_Test::add(
	'capacity keys keep pickups apart',
	static function (): void {
		$delivery = new Selection( '2027-01-05', 'morning' );
		$a        = Fulfillment::capacity_slot_id( new Selection( '2027-01-05', 'morning', 'pickup', 'store-a' ) );
		$b        = Fulfillment::capacity_slot_id( new Selection( '2027-01-05', 'morning', 'pickup', 'store-b' ) );
		$long     = Fulfillment::capacity_slot_id( new Selection( '2027-01-05', str_repeat( 's', 80 ), 'pickup', str_repeat( 'l', 80 ) ) );

		FD_Test::same( 'morning', Fulfillment::capacity_slot_id( $delivery ), 'delivery uses the slot id' );
		FD_Test::true( str_starts_with( $a, 'p:' ), 'pickup keys are namespaced' );
		FD_Test::true( $a !== $b, 'each store has its own key' );
		FD_Test::same( 64, strlen( $long ), 'long ids still fit the column' );
	}
);

FD_Test::add(
	'store lookup and one-line text',
	static function (): void {
		FD_Test::same( 'Store A, 1 Main St', Fulfillment::location_text( Fulfillment::location( 'store-a' ) ), 'name and address' );
		FD_Test::same( 'Store B', Fulfillment::location_text( Fulfillment::location( 'store-b' ) ), 'no address' );
		FD_Test::same( 'fallback', Fulfillment::location_text( Fulfillment::location( 'nowhere' ), 'fallback' ), 'unknown store' );
		FD_Test::same( [ 'morning' ], Fulfillment::allowed_slot_ids( 'pickup', 'store-b' ), 'store slots' );
		FD_Test::same( [], Fulfillment::allowed_slot_ids( 'delivery', 'store-b' ), 'delivery has no store slots' );
	}
);

FD_Test::add(
	'valid() follows the switches and the mode',
	static function (): void {
		$delivery = new Selection( '2027-01-05', 'morning' );
		$pickup   = new Selection( '2027-01-05', 'morning', 'pickup', 'store-a' );
		$nowhere  = new Selection( '2027-01-05', 'morning', 'pickup', '' );

		FD_Test::true( Fulfillment::valid( $delivery ) && Fulfillment::valid( $pickup ), 'both on' );
		FD_Test::false( Fulfillment::valid( $nowhere ), 'pickup needs a store' );

		FD_Test::configure( [ 'delivery_enabled' => false ] );
		FD_Test::false( Fulfillment::valid( $delivery ), 'delivery off' );

		FD_Test::configure( [ 'delivery_enabled' => false, 'pickup_locations' => [] ] );
		FD_Test::true( Fulfillment::valid( $delivery ), 'delivery is the fallback when pickup has no store' );
		FD_Test::false( Fulfillment::pickup_usable(), 'pickup without a store is not usable' );

		FD_Test::configure( [ 'fulfillment_mode' => 'woocommerce', 'delivery_enabled' => false, 'pickup_enabled' => false ] );
		FD_Test::true( Fulfillment::valid( $delivery ), 'WooCommerce mode ignores the delivery switch' );
		FD_Test::true( Fulfillment::valid( $pickup ), 'WooCommerce mode takes a known store' );
		FD_Test::false( Fulfillment::valid( $nowhere ), 'but still wants one when stores exist' );
		FD_Test::false( Fulfillment::plugin_managed(), 'and the plugin does not manage rates' );
	}
);
