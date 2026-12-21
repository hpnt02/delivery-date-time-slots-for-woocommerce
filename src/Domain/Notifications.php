<?php
declare(strict_types=1);

namespace Flexa\Delivery\Domain;

use Flexa\Delivery\Support\Dates;
use Flexa\Delivery\Support\Settings;
use Flexa\Delivery\Support\SingletonTrait;
use WC_Order;

defined( 'ABSPATH' ) || exit;

/**
 * Customer-facing mail about a delivery date.
 *
 * Two events, one class: the reminder that goes out ahead of the delivery, and
 * the note that goes out when a shop manager moves an order to another date.
 *
 * Both are plain wp_mail() rather than WC_Email subclasses. A WC_Email brings
 * the WooCommerce template, the header/footer and a settings screen of its own
 * under WooCommerce → Settings → Emails — a second place to configure this
 * plugin, competing with the one the plugin already owns. The trade is a
 * plainer message for a single source of truth; a shop that wants the branded
 * template can hang one on the `flexa_delivery/notify/*` filters.
 */
final class Notifications {

	use SingletonTrait;

	public const CRON_HOOK = 'flexa_delivery/cron/reminders';

	/** Marks an order as reminded so a re-run of the sweep cannot mail twice. */
	public const META_REMINDED = '_flexa_delivery_reminded_for';

	public function hooks(): void {
		add_action( self::CRON_HOOK, [ $this, 'run_reminders' ] );
		add_action( 'init', [ $this, 'ensure_scheduled' ] );
	}

	public function ensure_scheduled(): void {
		if ( ! wp_next_scheduled( self::CRON_HOOK ) ) {
			// Offset from the cleanup sweep so a small host is not asked to run
			// both jobs in the same tick.
			wp_schedule_event( time() + ( 2 * HOUR_IN_SECONDS ), 'daily', self::CRON_HOOK );
		}
	}

	/**
	 * Mail everyone due for delivery in `reminder_days` days.
	 *
	 * Runs daily. The target date is computed from the store's timezone, not the
	 * server's, or a shop east of UTC reminds a day late for half of every day.
	 */
	public function run_reminders(): void {
		$settings = Settings::instance();

		if ( ! $settings->bool( 'enabled' ) || ! $settings->bool( 'reminder_email' ) ) {
			return;
		}

		$days   = max( 0, $settings->int( 'reminder_days' ) );
		$target = Dates::today();

		if ( $days > 0 ) {
			$dt = Dates::to_datetime( $target );

			if ( ! $dt ) {
				return;
			}

			$target = $dt->modify( "+{$days} day" )->format( 'Y-m-d' );
		}

		$sent = 0;

		foreach ( BookingRepository::all_order_ids_for_date( $target ) as $order_id ) {
			if ( $this->remind( $order_id, $target ) ) {
				++$sent;
			}
		}

		/** Fires after the daily reminder sweep, with the date it covered. */
		do_action( 'flexa_delivery/notify/reminders_sent', $sent, $target );
	}

	/** One reminder. Returns whether mail was actually handed to wp_mail(). */
	private function remind( int $order_id, string $date ): bool {
		$order = wc_get_order( $order_id );

		if ( ! $order instanceof WC_Order ) {
			return false;
		}

		// A cancelled or refunded order still has its row until the sweep runs;
		// reminding its customer about a delivery that is not happening is worse
		// than sending nothing.
		if ( ! $order->has_status( $this->remindable_statuses() ) ) {
			return false;
		}

		// Keyed by date, not a bare flag: an order moved to a new date becomes
		// eligible again, which is the behaviour a rescheduled delivery wants.
		if ( (string) $order->get_meta( self::META_REMINDED ) === $date ) {
			return false;
		}

		$to = $order->get_billing_email();

		if ( '' === $to || ! is_email( $to ) ) {
			return false;
		}

		$subject = sprintf(
			/* translators: %s: shop name. */
			__( 'Your delivery from %s is coming up', 'flexa-delivery' ),
			$this->shop_name()
		);

		$body = $this->reminder_body( $order, $date );

		/** Filter the reminder mail just before it is sent. */
		$mail = (array) apply_filters(
			'flexa_delivery/notify/reminder_mail',
			[
				'to'      => $to,
				'subject' => $subject,
				'body'    => $body,
			],
			$order,
			$date
		);

		if ( '' === (string) ( $mail['to'] ?? '' ) ) {
			return false;
		}

		$sent = wp_mail(
			(string) $mail['to'],
			(string) $mail['subject'],
			(string) $mail['body'],
			$this->headers()
		);

		// A transport failure must remain eligible for the next sweep.
		if ( $sent ) {
			$order->update_meta_data( self::META_REMINDED, $date );
			$order->save();
		}

		return $sent;
	}

	/**
	 * Tell a customer their delivery moved. Called when an admin edits it.
	 *
	 * A change of slot on the same day is a change too — moving someone from
	 * the lunch run to the evening one matters as much as moving the date — so
	 * the old slot label is compared as well as the date.
	 *
	 * $before is the booking as it was. When the date is cleared the order no
	 * longer has one, and without it a pickup would be worded as a delivery.
	 */
	public function notify_date_change( WC_Order $order, string $old_date, string $new_date, string $old_label = '', ?Selection $before = null ): bool {
		$new_label = '' !== $new_date ? Booking::slot_label_for_order( $order ) : '';

		if ( ! Settings::instance()->bool( 'notify_date_change' ) || ( $old_date === $new_date && $old_label === $new_label ) ) {
			return false;
		}

		$to = $order->get_billing_email();

		if ( '' === $to || ! is_email( $to ) ) {
			return false;
		}

		$booked = Booking::for_order( $order ) ?? $before;
		$pickup = $booked instanceof Selection && 'pickup' === $booked->fulfillment;

		$subject = $pickup
			? sprintf(
				/* translators: %s: shop name. */
				__( 'Your pickup date from %s has changed', 'flexa-delivery' ),
				$this->shop_name()
			)
			: sprintf(
				/* translators: %s: shop name. */
				__( 'Your delivery date from %s has changed', 'flexa-delivery' ),
				$this->shop_name()
			);

		$lines = [
			sprintf(
				/* translators: %s: customer first name. */
				__( 'Hello %s,', 'flexa-delivery' ),
				$order->get_billing_first_name()
			),
			'',
			sprintf(
				$pickup
					/* translators: %s: order number. */
					? __( 'The pickup date for order %s has been updated.', 'flexa-delivery' )
					/* translators: %s: order number. */
					: __( 'The delivery date for order %s has been updated.', 'flexa-delivery' ),
				$order->get_order_number()
			),
			'',
		];

		if ( '' !== $old_date ) {
			$lines[] = sprintf(
				/* translators: %s: the previous delivery date. */
				__( 'Previously: %s', 'flexa-delivery' ),
				'' !== $old_label
					? sprintf(
						/* translators: 1: delivery date, 2: time slot, e.g. "Morning (8:00 am – 11:00 am)". */
						_x( '%1$s, %2$s', 'delivery date followed by its time slot', 'flexa-delivery' ),
						Dates::format( $old_date ),
						$old_label
					)
					: Dates::format( $old_date )
			);
		}

		$lines[] = '' !== $new_date
			? sprintf(
				/* translators: %s: the new delivery date. */
				__( 'Now: %s', 'flexa-delivery' ),
				$this->when( $order, $new_date )
			)
			: ( $pickup
				? __( 'The pickup date has been cleared. We will be in touch to arrange a new one.', 'flexa-delivery' )
				: __( 'The delivery date has been cleared. We will be in touch to arrange a new one.', 'flexa-delivery' ) );

		if ( $pickup && '' !== $new_date ) {
			$lines[] = sprintf(
				/* translators: %s: pickup location name and address. */
				__( 'Pickup location: %s', 'flexa-delivery' ),
				Fulfillment::location_text( Fulfillment::location( $booked->location_id ), $booked->location_id )
			);
		}

		$lines[] = '';
		$lines[] = sprintf(
			/* translators: %s: shop name. */
			__( 'Thank you, %s', 'flexa-delivery' ),
			$this->shop_name()
		);

		/** Filter the date-change mail just before it is sent. */
		$mail = (array) apply_filters(
			'flexa_delivery/notify/date_change_mail',
			[
				'to'      => $to,
				'subject' => $subject,
				'body'    => implode( "\n", $lines ) . "\n",
			],
			$order,
			$old_date,
			$new_date
		);

		return wp_mail(
			(string) $mail['to'],
			(string) $mail['subject'],
			(string) $mail['body'],
			$this->headers()
		);
	}

	private function reminder_body( WC_Order $order, string $date ): string {
		$lines = [
			sprintf(
				/* translators: %s: customer first name. */
				__( 'Hello %s,', 'flexa-delivery' ),
				$order->get_billing_first_name()
			),
			'',
			$this->reminder_line( $order, $date ),
			'',
			__( 'Thank you for your order.', 'flexa-delivery' ),
		];

		return implode( "\n", $lines ) . "\n";
	}

	/** The reminder's key sentence: where to go for a pickup, when to expect a delivery. */
	private function reminder_line( WC_Order $order, string $date ): string {
		$selection = Booking::for_order( $order );

		if ( $selection && 'pickup' === $selection->fulfillment ) {
			$location = Fulfillment::location( $selection->location_id );

			return sprintf(
				/* translators: 1: order number, 2: pickup date and slot, 3: pickup location name. */
				__( 'This is a reminder that order %1$s will be ready to collect at %3$s on %2$s.', 'flexa-delivery' ),
				$order->get_order_number(),
				$this->when( $order, $date ),
				Fulfillment::location_text( $location, $selection->location_id )
			);
		}

		return sprintf(
			/* translators: 1: order number, 2: delivery date and slot. */
			__( 'This is a reminder that order %1$s is due for delivery on %2$s.', 'flexa-delivery' ),
			$order->get_order_number(),
			$this->when( $order, $date )
		);
	}

	/** "Monday, 14 September" or "Monday, 14 September, Morning". */
	private function when( WC_Order $order, string $date ): string {
		$formatted = Dates::format( $date );
		$slot      = Booking::slot_label_for_order( $order );

		return '' !== $slot ? sprintf(
			/* translators: 1: delivery date, 2: time slot, e.g. "Morning (8:00 am – 11:00 am)". */
			_x( '%1$s, %2$s', 'delivery date followed by its time slot', 'flexa-delivery' ),
			$formatted,
			$slot
		) : $formatted;
	}

	/**
	 * Statuses whose customer should still hear from us.
	 *
	 * @return string[]
	 */
	private function remindable_statuses(): array {
		/** Filter the order statuses a delivery reminder is sent for. */
		return (array) apply_filters(
			'flexa_delivery/notify/remindable_statuses',
			[ 'processing', 'on-hold', 'completed' ]
		);
	}

	private function shop_name(): string {
		return wp_specialchars_decode( (string) get_option( 'blogname' ), ENT_QUOTES );
	}

	/** @return string[] */
	private function headers(): array {
		return [ 'Content-Type: text/plain; charset=UTF-8' ];
	}
}
