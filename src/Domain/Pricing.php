<?php
declare(strict_types=1);

namespace DDTS\Domain;

use DDTS\Support\Dates;
use DDTS\Support\Settings;

defined( 'ABSPATH' ) || exit;

/** Adds a server-calculated delivery fee for the selected date/slot. */
final class Pricing {
	public static function hooks(): void { add_action( 'woocommerce_cart_calculate_fees', [ self::class, 'add_fee' ] ); }
	public static function add_fee( \WC_Cart $cart ): void {
		if ( is_admin() && ! wp_doing_ajax() ) { return; }
		$selection = Booking::session_get();
		if ( ! $selection ) { return; }
		$settings = Settings::instance();
		$slot_fees = (array) $settings->get( 'slot_fees', [] );
		$slot = (float) ( $slot_fees[ $selection->slot_id ] ?? 0 );
		$weekday = Dates::weekday( $selection->date );
		$weekday_fees = (array) $settings->get( 'weekday_fees', [] );
		$day = (float) ( $weekday_fees[ (string) $weekday ] ?? 0 );
		$amount = max( 0, $slot ) + max( 0, $day );
		if ( $amount > 0 ) { $cart->add_fee( __( 'Delivery scheduling', 'delivery-date-time-slots-for-woocommerce' ), $amount, $settings->bool( 'delivery_fee_taxable' ) ); }
	}
}
