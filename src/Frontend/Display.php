<?php
declare(strict_types=1);

namespace DDTS\Frontend;

use DDTS\Domain\Booking;
use DDTS\Domain\Selection;
use DDTS\Support\Dates;
use DDTS\Support\Settings;
use DDTS\Support\SingletonTrait;
use WC_Order;

defined( 'ABSPATH' ) || exit;

/**
 * Echoes the chosen date back to the customer everywhere it matters:
 * cart totals, thank-you page, the order detail view and transactional emails.
 */
final class Display {

	use SingletonTrait;

	public function hooks(): void {
		$settings = Settings::instance();

		if ( $settings->bool( 'show_in_cart' ) ) {
			add_action( 'woocommerce_cart_totals_before_order_total', [ $this, 'render_cart_summary' ] );
			add_action( 'woocommerce_review_order_before_order_total', [ $this, 'render_cart_summary' ] );
		}

		if ( $settings->bool( 'show_in_thankyou' ) ) {
			add_action( 'woocommerce_order_details_after_order_table', [ $this, 'render_order_summary' ] );
		}

		if ( $settings->bool( 'show_in_emails' ) ) {
			add_action( 'woocommerce_email_order_meta', [ $this, 'render_email_summary' ], 10, 3 );
		}
	}

	/** Cart / checkout totals row, sourced from the session. */
	public function render_cart_summary(): void {
		$selection = Booking::session_get();

		if ( ! $selection instanceof Selection ) {
			return;
		}

		printf(
			'<tr class="ddts-cart-row"><th>%s</th><td data-title="%s">%s</td></tr>',
			esc_html( Assets::instance()->date_label() ),
			esc_attr( Assets::instance()->date_label() ),
			esc_html( self::summary_text( $selection ) )
		);
	}

	public function render_order_summary( WC_Order $order ): void {
		$selection = Booking::for_order( $order );

		if ( ! $selection instanceof Selection ) {
			return;
		}

		printf(
			'<p class="ddts-summary"><span class="ddts-summary__label">%s:</span> %s</p>',
			esc_html( Assets::instance()->date_label() ),
			esc_html( self::summary_text( $selection, $order ) )
		);
	}

	/**
	 * @param WC_Order $order         Order being mailed.
	 * @param bool     $sent_to_admin Whether this copy goes to the shop manager.
	 * @param bool     $plain_text    Whether the plain-text template is rendering.
	 */
	public function render_email_summary( WC_Order $order, bool $sent_to_admin = false, bool $plain_text = false ): void {
		unset( $sent_to_admin );

		$selection = Booking::for_order( $order );

		if ( ! $selection instanceof Selection ) {
			return;
		}

		$label = Assets::instance()->date_label();
		$value = self::summary_text( $selection, $order );

		if ( $plain_text ) {
			echo "\n" . esc_html( $label ) . ': ' . esc_html( $value ) . "\n";

			return;
		}

		printf(
			'<p><strong>%s:</strong> %s</p>',
			esc_html( $label ),
			esc_html( $value )
		);
	}

	/**
	 * "Friday, 12 September 2025 (09:00 – 12:00)".
	 *
	 * When an order is supplied the slot label comes from the snapshot stored on
	 * it, so historical orders keep the wording the customer actually saw.
	 */
	public static function summary_text( Selection $selection, ?WC_Order $order = null ): string {
		$date = Dates::format( $selection->date, (string) Settings::instance()->get( 'date_display_format', '' ) );

		$slot = '';

		if ( $order instanceof WC_Order ) {
			$slot = Booking::slot_label_for_order( $order );
		} elseif ( $selection->has_slot() ) {
			$found = ( new \DDTS\Domain\Availability() )->find_slot( $selection->slot_id );
			$slot  = $found ? $found->display_label() : '';
		}

		$text = '' !== $slot ? sprintf( '%s (%s)', $date, $slot ) : $date;
		if ( 'pickup' === $selection->fulfillment ) {
			$location = \DDTS\Domain\Fulfillment::location( $selection->location_id );
			$place = is_array( $location ) ? (string) ( $location['label'] ?? '' ) : $selection->location_id;
			$text = sprintf(
				/* translators: 1: pickup location name. 2: the date and time slot, e.g. "12 September 2026 (Morning)". */
				__( 'Pickup at %1$s: %2$s', 'delivery-date-time-slots-for-woocommerce' ),
				$place,
				$text
			);
		}

		/** Filter the one-line delivery summary shown to customers. */
		return (string) apply_filters( 'ddts/display/summary', $text, $selection, $order );
	}
}
