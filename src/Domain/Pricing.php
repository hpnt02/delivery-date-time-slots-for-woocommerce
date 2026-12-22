<?php
declare(strict_types=1);

namespace Flexa\Delivery\Domain;

use Flexa\Delivery\Support\Dates;
use Flexa\Delivery\Support\Settings;

defined( 'ABSPATH' ) || exit;

/**
 * Adds the server-calculated surcharges for the chosen date and slot.
 *
 * Each surcharge is its own fee line named after what it is for ("Evening
 * delivery fee", "Sunday delivery fee"), so the shopper can see why the total
 * went up. They are delivery surcharges: a shopper collecting from a store is
 * not charged them unless the merchant opts in.
 */
final class Pricing {
	public static function hooks(): void {
		add_action( 'woocommerce_cart_calculate_fees', [ self::class, 'add_fee' ] );
	}

	public static function add_fee( \WC_Cart $cart ): void {
		if ( is_admin() && ! wp_doing_ajax() ) {
			return;
		}

		$selection = Booking::session_get();

		if ( ! $selection ) {
			return;
		}

		foreach ( self::fees_for( $selection ) as $fee ) {
			$cart->add_fee( $fee['name'], $fee['amount'], Settings::instance()->bool( 'delivery_fee_taxable' ) );
		}
	}

	/**
	 * @return array<int,array{name:string,amount:float}>
	 */
	public static function fees_for( Selection $selection ): array {
		$settings = Settings::instance();
		$pickup   = 'pickup' === $selection->fulfillment;

		if ( $pickup && ! $settings->bool( 'fees_on_pickup' ) ) {
			return [];
		}

		$fees = [];

		$slot_fees = (array) $settings->get( 'slot_fees', [] );
		$slot_fee  = max( 0.0, (float) ( $slot_fees[ $selection->slot_id ] ?? 0 ) );

		if ( $slot_fee > 0 ) {
			$slot = ( new Availability() )->find_slot( $selection->slot_id );
			$name = $slot ? $slot->label : '';

			$fees[] = [
				'name'   => self::name( $name, $pickup ),
				'amount' => $slot_fee,
			];
		}

		$weekday      = Dates::weekday( $selection->date );
		$weekday_fees = (array) $settings->get( 'weekday_fees', [] );
		$day_fee      = max( 0.0, (float) ( $weekday_fees[ (string) $weekday ] ?? 0 ) );

		if ( $day_fee > 0 && null !== $weekday ) {
			global $wp_locale;

			$fees[] = [
				'name'   => self::name( $wp_locale ? (string) $wp_locale->get_weekday( $weekday ) : '', $pickup ),
				'amount' => $day_fee,
			];
		}

		return $fees;
	}

	/** "Evening delivery fee", "Sunday pickup fee"; a plain fallback without a name. */
	private static function name( string $what, bool $pickup ): string {
		if ( '' === trim( $what ) ) {
			return $pickup ? __( 'Pickup time fee', 'flexa-delivery' ) : __( 'Delivery time fee', 'flexa-delivery' );
		}

		return $pickup
			/* translators: %s: time slot or weekday name, e.g. "Evening" or "Sunday". */
			? sprintf( __( '%s pickup fee', 'flexa-delivery' ), $what )
			/* translators: %s: time slot or weekday name, e.g. "Evening" or "Sunday". */
			: sprintf( __( '%s delivery fee', 'flexa-delivery' ), $what );
	}
}
