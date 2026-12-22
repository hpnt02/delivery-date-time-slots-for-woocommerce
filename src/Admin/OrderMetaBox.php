<?php
declare(strict_types=1);

namespace Flexa\Delivery\Admin;

use Flexa\Delivery\Domain\Availability;
use Flexa\Delivery\Domain\Booking;
use Flexa\Delivery\Domain\BookingLifecycle;
use Flexa\Delivery\Domain\Fulfillment;
use Flexa\Delivery\Domain\Notifications;
use Flexa\Delivery\Domain\Selection;
use Flexa\Delivery\Domain\TimeSlot;
use Flexa\Delivery\Support\Dates;
use Flexa\Delivery\Support\Settings;
use Flexa\Delivery\Support\SingletonTrait;
use WC_Order;

defined( 'ABSPATH' ) || exit;

/**
 * Edit the delivery date on an existing order.
 *
 * Intentionally *not* run through Availability::validate(): a shop manager
 * rescheduling by phone must be able to set a date the storefront rules would
 * refuse — past dates for a late delivery, a blocked holiday for an exception.
 * Only the shape of the value is checked.
 */
final class OrderMetaBox {

	use SingletonTrait;

	private const NONCE = 'flexa_delivery_order_meta';

	public function hooks(): void {
		add_action( 'add_meta_boxes', [ $this, 'register' ], 30, 2 );
		add_action( 'woocommerce_process_shop_order_meta', [ $this, 'save' ], 30 );
	}

	/**
	 * @param string $screen_id Current screen id.
	 * @param mixed  $context   Post or order object supplied by WordPress.
	 */
	public function register( string $screen_id, $context = null ): void {
		// HPOS uses the wc-orders screen; legacy stores still use the CPT screen.
		if ( ! in_array( $screen_id, [ 'shop_order', 'woocommerce_page_wc-orders' ], true ) ) {
			return;
		}

		// Named after how this order is fulfilled; the meta outlives a cleared date.
		$order  = $context instanceof WC_Order ? $context : wc_get_order( $context->ID ?? 0 );
		$pickup = $order instanceof WC_Order && 'pickup' === (string) $order->get_meta( Booking::META_FULFILLMENT );

		add_meta_box(
			'flexa-delivery',
			$pickup ? __( 'Pickup date & time', 'flexa-delivery' ) : __( 'Delivery date & time', 'flexa-delivery' ),
			[ $this, 'render' ],
			$screen_id,
			'side',
			'default'
		);
	}

	/**
	 * @param mixed $post_or_order Post or WC_Order, depending on HPOS.
	 */
	public function render( $post_or_order ): void {
		$order = $post_or_order instanceof WC_Order ? $post_or_order : wc_get_order( $post_or_order->ID ?? 0 );

		if ( ! $order instanceof WC_Order ) {
			return;
		}

		$selection = Booking::for_order( $order );
		$date      = $selection?->date ?? '';
		$slot_id   = $selection?->slot_id ?? '';
		$slots     = ( new Availability() )->slots();
		// Read from the meta as well: an order whose date was cleared has no
		// booking, but is still a pickup from the same store.
		$pickup      = 'pickup' === ( $selection?->fulfillment ?? (string) $order->get_meta( Booking::META_FULFILLMENT ) );
		$location_id = $selection?->location_id ?? (string) $order->get_meta( Booking::META_LOCATION_ID );

		wp_nonce_field( self::NONCE, self::NONCE );

		if ( $pickup ) :
			?>
			<p>
				<strong><?php esc_html_e( 'Pickup location', 'flexa-delivery' ); ?></strong><br />
				<?php echo esc_html( Fulfillment::location_text( Fulfillment::location( $location_id ), $location_id ) ); ?>
			</p>
			<?php
		endif;
		?>
		<p>
			<label for="flexa_delivery_meta_date"><strong><?php $pickup ? esc_html_e( 'Pickup date', 'flexa-delivery' ) : esc_html_e( 'Delivery date', 'flexa-delivery' ); ?></strong></label><br />
			<input
				type="date"
				id="flexa_delivery_meta_date"
				name="flexa_delivery_meta_date"
				class="widefat"
				value="<?php echo esc_attr( $date ); ?>"
			/>
		</p>

		<?php if ( [] !== $slots ) : ?>
			<p>
				<label for="flexa_delivery_meta_slot"><strong><?php $pickup ? esc_html_e( 'Pickup time', 'flexa-delivery' ) : esc_html_e( 'Time slot', 'flexa-delivery' ); ?></strong></label><br />
				<select id="flexa_delivery_meta_slot" name="flexa_delivery_meta_slot" class="widefat">
					<option value=""><?php esc_html_e( '— None —', 'flexa-delivery' ); ?></option>
					<?php foreach ( $slots as $slot ) : ?>
						<option value="<?php echo esc_attr( $slot->id ); ?>" <?php selected( $slot_id, $slot->id ); ?>>
							<?php echo esc_html( $slot->display_label() ); ?>
						</option>
					<?php endforeach; ?>
				</select>
			</p>
		<?php endif; ?>

		<?php
		// A slot removed from settings after the order was placed still has to be
		// visible here, or saving the box would silently wipe it.
		$known = array_map( static fn ( TimeSlot $s ): string => $s->id, $slots );

		if ( '' !== $slot_id && ! in_array( $slot_id, $known, true ) ) :
			?>
			<p class="description">
				<?php
				printf(
					/* translators: %s: stored time slot label. */
					esc_html__( 'Stored slot: %s (no longer configured).', 'flexa-delivery' ),
					esc_html( Booking::slot_label_for_order( $order ) )
				);
				?>
				<input type="hidden" name="flexa_delivery_meta_slot" value="<?php echo esc_attr( $slot_id ); ?>" />
			</p>
		<?php endif; ?>

		<?php
		/*
		 * Only when the two differ, and only when there is a snapshot to compare
		 * against: orders placed before this was recorded have none, and showing
		 * nothing is honest there, where claiming "unchanged" would not be.
		 */
		$original = Booking::original_for_order( $order );

		if ( is_array( $original ) && ( $original['date'] !== $date || $original['slot_id'] !== $slot_id ) ) :
			?>
			<p class="description fd-original">
				<strong><?php esc_html_e( 'Customer booked:', 'flexa-delivery' ); ?></strong>
				<?php echo esc_html( self::describe( $original['date'], $original['label'] ) ); ?>
				<br />
				<?php esc_html_e( 'The date above was changed after the order was placed. See the order notes for who changed it.', 'flexa-delivery' ); ?>
			</p>
		<?php endif; ?>

		<p class="description">
			<?php $pickup ? esc_html_e( 'Leave the date empty to remove the pickup booking from this order.', 'flexa-delivery' ) : esc_html_e( 'Leave the date empty to remove the delivery booking from this order.', 'flexa-delivery' ); ?>
		</p>
		<?php
	}

	public function save( int $order_id ): void {
		if ( ! isset( $_POST[ self::NONCE ] ) ) {
			return;
		}

		$nonce = sanitize_text_field( wp_unslash( (string) $_POST[ self::NONCE ] ) );

		if ( ! wp_verify_nonce( $nonce, self::NONCE ) ) {
			return;
		}

		if ( ! current_user_can( 'edit_shop_orders' ) ) {
			return;
		}

		$order = wc_get_order( $order_id );

		if ( ! $order instanceof WC_Order ) {
			return;
		}

		$date = isset( $_POST['flexa_delivery_meta_date'] ) ? sanitize_text_field( wp_unslash( (string) $_POST['flexa_delivery_meta_date'] ) ) : '';

		// Read before writing: the notification and the order note both have to
		// say what the delivery was, and Booking has already overwritten it by
		// the time we could ask.
		$was       = (string) $order->get_meta( Booking::META_DATE );
		$was_label = Booking::slot_label_for_order( $order );

		$current_before = Booking::for_order( $order );

		if ( '' === $date ) {
			Booking::delete_from_order( $order );
			$this->note_change( $order, $was, $was_label, '', '', 'pickup' === ( $current_before?->fulfillment ?? '' ) );
			Notifications::instance()->notify_date_change( $order, $was, '', $was_label, $current_before );

			return;
		}

		if ( ! Dates::is_valid( $date ) ) {
			return;
		}

		$slot_id = isset( $_POST['flexa_delivery_meta_slot'] ) ? sanitize_key( wp_unslash( (string) $_POST['flexa_delivery_meta_slot'] ) ) : '';

		// Keep how the order is fulfilled: this box edits when, not how. A bare
		// Selection defaults to delivery, which silently turned a pickup order
		// into a delivery (and moved its booking out of the pickup's capacity).
		$current = Booking::for_order( $order );

		// With the date cleared earlier there is no booking, but how the order
		// is fulfilled is still on it.
		$fulfillment = $current ? $current->fulfillment : ( (string) $order->get_meta( Booking::META_FULFILLMENT ) ?: 'delivery' );
		$location_id = $current ? $current->location_id : (string) $order->get_meta( Booking::META_LOCATION_ID );

		$moved   = new Selection( $date, $slot_id, $fulfillment, 'pickup' === $fulfillment ? $location_id : '' );
		$was_key = $current ? $current->date . '|' . $current->slot_id : '';

		Booking::save_to_order( $order, $moved );
		$this->note_change( $order, $was, $was_label, $date, Booking::slot_label_for_order( $order ), 'pickup' === $moved->fulfillment );

		if ( $was_key !== $date . '|' . $slot_id && ! in_array( $order->get_status(), BookingLifecycle::released_statuses(), true ) ) {
			BookingLifecycle::flag_over_capacity( $order, $moved );
		}
		Notifications::instance()->notify_date_change( $order, $was, $date, $was_label );
	}

	/**
	 * Record on the order that someone moved the delivery, and from what.
	 *
	 * A private order note rather than a new panel: WooCommerce already stamps
	 * one with its author and the time, and shows it in the column an office
	 * looks at while the customer is on the phone. The customer is told
	 * separately by notify_date_change(); this is the shop's own copy.
	 */
	private function note_change( WC_Order $order, string $old_date, string $old_label, string $new_date, string $new_label, bool $pickup = false ): void {
		if ( $old_date === $new_date && $old_label === $new_label ) {
			return;
		}

		$order->add_order_note(
			sprintf(
				$pickup
					/* translators: 1: the pickup as it was. 2: the pickup as it now is. */
					? __( 'Pickup changed from %1$s to %2$s.', 'flexa-delivery' )
					/* translators: 1: the delivery as it was. 2: the delivery as it now is. */
					: __( 'Delivery changed from %1$s to %2$s.', 'flexa-delivery' ),
				self::describe( $old_date, $old_label, $pickup ),
				self::describe( $new_date, $new_label, $pickup )
			),
			0,
			true
		);
	}

	/** One delivery, written the way the rest of the plugin writes dates. */
	private static function describe( string $date, string $label, bool $pickup = false ): string {
		if ( '' === $date ) {
			return $pickup ? __( 'no pickup booked', 'flexa-delivery' ) : __( 'no delivery booked', 'flexa-delivery' );
		}

		$shown = Dates::format( $date, (string) Settings::instance()->get( 'date_display_format', '' ) );

		return '' === $label ? $shown : $shown . ', ' . $label;
	}
}
