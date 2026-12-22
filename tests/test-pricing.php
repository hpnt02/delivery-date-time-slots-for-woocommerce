<?php
/**
 * Slot and weekday fees, and the names they appear under in the cart.
 */
declare(strict_types=1);

use Flexa\Delivery\Domain\Pricing;
use Flexa\Delivery\Domain\Selection;

defined( 'ABSPATH' ) || exit;

FD_Test::add(
	'slot fee is named after the slot',
	static function (): void {
		$date = FD_Test::next_weekday( 3 );
		FD_Test::configure( [ 'slot_fees' => [ 'evening' => 2.5 ] ] );

		FD_Test::same( [ [ 'name' => 'Evening delivery fee', 'amount' => 2.5 ] ], Pricing::fees_for( new Selection( $date, 'evening' ) ), 'evening' );
		FD_Test::same( [], Pricing::fees_for( new Selection( $date, 'morning' ) ), 'no fee on a free slot' );
	}
);

FD_Test::add(
	'weekday fee is named after the day, and adds to a slot fee',
	static function (): void {
		global $wp_locale;

		$sunday = FD_Test::next_weekday( 0 );
		FD_Test::configure(
			[
				'slot_fees'    => [ 'evening' => 2 ],
				'weekday_fees' => [ '0' => 3 ],
			]
		);

		FD_Test::same(
			[
				[ 'name' => 'Evening delivery fee', 'amount' => 2.0 ],
				[ 'name' => $wp_locale->get_weekday( 0 ) . ' delivery fee', 'amount' => 3.0 ],
			],
			Pricing::fees_for( new Selection( $sunday, 'evening' ) ),
			'both fees on a Sunday evening'
		);
		FD_Test::same( [], Pricing::fees_for( new Selection( FD_Test::next_weekday( 3 ), 'morning' ) ), 'nothing on a Wednesday morning' );
	}
);

FD_Test::add(
	'pickup is free unless fees apply to pickup',
	static function (): void {
		$date   = FD_Test::next_weekday( 3 );
		$pickup = new Selection( $date, 'evening', 'pickup', 'store-a' );

		FD_Test::configure( [ 'slot_fees' => [ 'evening' => 2 ] ] );
		FD_Test::same( [], Pricing::fees_for( $pickup ), 'exempt by default' );

		FD_Test::configure( [ 'slot_fees' => [ 'evening' => 2 ], 'fees_on_pickup' => true ] );
		FD_Test::same( [ [ 'name' => 'Evening pickup fee', 'amount' => 2.0 ] ], Pricing::fees_for( $pickup ), 'charged and named for pickup' );
	}
);

FD_Test::add(
	'negative and unknown fees are ignored',
	static function (): void {
		$date = FD_Test::next_weekday( 3 );
		FD_Test::configure( [ 'slot_fees' => [ 'evening' => -5, 'gone' => 4 ] ] );

		FD_Test::same( [], Pricing::fees_for( new Selection( $date, 'evening' ) ), 'a negative fee is not a discount' );
		FD_Test::same( [ [ 'name' => 'Delivery time fee', 'amount' => 4.0 ] ], Pricing::fees_for( new Selection( $date, 'gone' ) ), 'a fee for a deleted slot keeps a plain name' );
	}
);
