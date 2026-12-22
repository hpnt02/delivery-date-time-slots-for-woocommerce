<?php
declare(strict_types=1);

namespace Flexa\Delivery\Frontend;

use Flexa\Delivery\Domain\Booking;
use Flexa\Delivery\Domain\Selection;
use Flexa\Delivery\Support\Dates;
use Flexa\Delivery\Support\Settings;
use Flexa\Delivery\Support\SingletonTrait;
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
			'<tr class="fd-cart-row"><th>%s</th><td data-title="%s">%s</td></tr>',
			esc_html( Assets::instance()->label_for( $selection ) ),
			esc_attr( Assets::instance()->label_for( $selection ) ),
			esc_html( self::summary_text( $selection ) )
		);
	}

	public function render_order_summary( WC_Order $order ): void {
		$selection = Booking::for_order( $order );

		if ( ! $selection instanceof Selection ) {
			return;
		}

		$lines = [];

		foreach ( self::summary_rows( $selection, $order ) as $row ) {
			$lines[] = sprintf( '<span class="fd-summary__label">%s:</span> %s', esc_html( $row[0] ), esc_html( $row[1] ) );
		}

		echo '<p class="fd-summary">' . implode( '<br>', $lines ) . '</p>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- each part escaped above.
	}

	/**
	 * One row per fact — date, time, and for a pickup the store — the way
	 * WooCommerce lists an order's own details, instead of one long sentence.
	 *
	 * @return array<int,array{0:string,1:string}>
	 */
	public static function summary_rows( Selection $selection, ?WC_Order $order = null ): array {
		$assets = Assets::instance();
		$pickup = 'pickup' === $selection->fulfillment;
		$rows   = [
			[ $assets->label_for( $selection ), Dates::format( $selection->date, (string) Settings::instance()->get( 'date_display_format', '' ) ) ],
		];

		$slot = '';

		if ( $order instanceof WC_Order ) {
			$slot = Booking::slot_label_for_order( $order );
		} elseif ( $selection->has_slot() ) {
			$found = ( new \Flexa\Delivery\Domain\Availability() )->find_slot( $selection->slot_id );
			$slot  = $found ? $found->display_label() : '';
		}

		if ( '' !== $slot ) {
			$custom = '' !== (string) Settings::instance()->get( 'slot_label', '' );
			$rows[] = [ $pickup && ! $custom ? __( 'Pickup time', 'flexa-delivery' ) : $assets->slot_label(), $slot ];
		}

		if ( $pickup ) {
			$location = \Flexa\Delivery\Domain\Fulfillment::location( $selection->location_id );
			$rows[]   = [ __( 'Pickup location', 'flexa-delivery' ), \Flexa\Delivery\Domain\Fulfillment::location_text( $location, $selection->location_id ) ];
		}

		/** Filter the rows of delivery details shown on the order page and in emails. */
		return (array) apply_filters( 'flexa_delivery/display/summary_rows', $rows, $selection, $order );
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

		$rows = self::summary_rows( $selection, $order );

		if ( $plain_text ) {
			echo "\n";
			foreach ( $rows as $row ) {
				echo esc_html( $row[0] ) . ': ' . esc_html( $row[1] ) . "\n";
			}

			return;
		}

		$lines = [];

		foreach ( $rows as $row ) {
			$lines[] = sprintf( '<strong>%s:</strong> %s', esc_html( $row[0] ), esc_html( $row[1] ) );
		}

		echo '<p>' . implode( '<br>', $lines ) . '</p>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- each part escaped above.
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
			$found = ( new \Flexa\Delivery\Domain\Availability() )->find_slot( $selection->slot_id );
			$slot  = $found ? $found->display_label() : '';
		}

		$text = '' !== $slot ? sprintf(
			/* translators: 1: delivery date, 2: time slot, e.g. "Morning (8:00 am – 11:00 am)". */
			_x( '%1$s, %2$s', 'delivery date followed by its time slot', 'flexa-delivery' ),
			$date,
			$slot
		) : $date;
		if ( 'pickup' === $selection->fulfillment ) {
			$location = \Flexa\Delivery\Domain\Fulfillment::location( $selection->location_id );
			$place = \Flexa\Delivery\Domain\Fulfillment::location_text( $location, $selection->location_id );
			// Shown under a "Pickup date" heading, so it reads: date, time, store.
			$text = sprintf(
				/* translators: 1: the date and time slot, e.g. "December 29, 2026, Morning (8:00 am – 11:00 am)". 2: pickup location name. */
				_x( '%1$s at %2$s', 'pickup date and time, then the pickup location', 'flexa-delivery' ),
				$text,
				$place
			);
		}

		/** Filter the one-line delivery summary shown to customers. */
		return (string) apply_filters( 'flexa_delivery/display/summary', $text, $selection, $order );
	}
}
