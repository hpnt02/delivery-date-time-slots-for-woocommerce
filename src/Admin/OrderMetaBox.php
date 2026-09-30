<?php
declare(strict_types=1);

namespace DDTS\Admin;

use DDTS\Domain\Availability;
use DDTS\Domain\Booking;
use DDTS\Domain\Notifications;
use DDTS\Domain\Selection;
use DDTS\Domain\TimeSlot;
use DDTS\Support\Dates;
use DDTS\Support\Settings;
use DDTS\Support\SingletonTrait;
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

	private const NONCE = 'ddts_order_meta';

	public function hooks(): void {
		add_action( 'add_meta_boxes', [ $this, 'register' ], 30, 2 );
		add_action( 'woocommerce_process_shop_order_meta', [ $this, 'save' ], 30 );
	}

	/**
	 * @param string $screen_id Current screen id.
	 * @param mixed  $context   Post or order object supplied by WordPress.
	 */
	public function register( string $screen_id, $context = null ): void {
		unset( $context );

		// HPOS uses the wc-orders screen; legacy stores still use the CPT screen.
		if ( ! in_array( $screen_id, [ 'shop_order', 'woocommerce_page_wc-orders' ], true ) ) {
			return;
		}

		add_meta_box(
			'ddts-delivery',
			__( 'Delivery date & time', 'delivery-date-time-slots-for-woocommerce' ),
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

		wp_nonce_field( self::NONCE, self::NONCE );
		?>
		<p>
			<label for="ddts_meta_date"><strong><?php esc_html_e( 'Delivery date', 'delivery-date-time-slots-for-woocommerce' ); ?></strong></label><br />
			<input
				type="date"
				id="ddts_meta_date"
				name="ddts_meta_date"
				class="widefat"
				value="<?php echo esc_attr( $date ); ?>"
			/>
		</p>

		<?php if ( [] !== $slots ) : ?>
			<p>
				<label for="ddts_meta_slot"><strong><?php esc_html_e( 'Time slot', 'delivery-date-time-slots-for-woocommerce' ); ?></strong></label><br />
				<select id="ddts_meta_slot" name="ddts_meta_slot" class="widefat">
					<option value=""><?php esc_html_e( '— None —', 'delivery-date-time-slots-for-woocommerce' ); ?></option>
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
					esc_html__( 'Stored slot: %s (no longer configured).', 'delivery-date-time-slots-for-woocommerce' ),
					esc_html( Booking::slot_label_for_order( $order ) )
				);
				?>
				<input type="hidden" name="ddts_meta_slot" value="<?php echo esc_attr( $slot_id ); ?>" />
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
			<p class="description ddts-original">
				<strong><?php esc_html_e( 'Customer booked:', 'delivery-date-time-slots-for-woocommerce' ); ?></strong>
				<?php echo esc_html( self::describe( $original['date'], $original['label'] ) ); ?>
				<br />
				<?php esc_html_e( 'The date above was changed after the order was placed. See the order notes for who changed it.', 'delivery-date-time-slots-for-woocommerce' ); ?>
			</p>
		<?php endif; ?>

		<p class="description">
			<?php esc_html_e( 'Leave the date empty to remove the delivery booking from this order.', 'delivery-date-time-slots-for-woocommerce' ); ?>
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

		$date = isset( $_POST['ddts_meta_date'] ) ? sanitize_text_field( wp_unslash( (string) $_POST['ddts_meta_date'] ) ) : '';

		// Read before writing: the notification and the order note both have to
		// say what the delivery was, and Booking has already overwritten it by
		// the time we could ask.
		$was       = (string) $order->get_meta( Booking::META_DATE );
		$was_label = Booking::slot_label_for_order( $order );

		if ( '' === $date ) {
			Booking::delete_from_order( $order );
			$this->note_change( $order, $was, $was_label, '', '' );
			Notifications::instance()->notify_date_change( $order, $was, '' );

			return;
		}

		if ( ! Dates::is_valid( $date ) ) {
			return;
		}

		$slot_id = isset( $_POST['ddts_meta_slot'] ) ? sanitize_key( wp_unslash( (string) $_POST['ddts_meta_slot'] ) ) : '';

		Booking::save_to_order( $order, new Selection( $date, $slot_id ) );
		$this->note_change( $order, $was, $was_label, $date, Booking::slot_label_for_order( $order ) );
		Notifications::instance()->notify_date_change( $order, $was, $date );
	}

	/**
	 * Record on the order that someone moved the delivery, and from what.
	 *
	 * A private order note rather than a new panel: WooCommerce already stamps
	 * one with its author and the time, and shows it in the column an office
	 * looks at while the customer is on the phone. The customer is told
	 * separately by notify_date_change(); this is the shop's own copy.
	 */
	private function note_change( WC_Order $order, string $old_date, string $old_label, string $new_date, string $new_label ): void {
		if ( $old_date === $new_date && $old_label === $new_label ) {
			return;
		}

		$order->add_order_note(
			sprintf(
				/* translators: 1: the delivery as it was. 2: the delivery as it now is. */
				__( 'Delivery changed from %1$s to %2$s.', 'delivery-date-time-slots-for-woocommerce' ),
				self::describe( $old_date, $old_label ),
				self::describe( $new_date, $new_label )
			),
			0,
			true
		);
	}

	/** One delivery, written the way the rest of the plugin writes dates. */
	private static function describe( string $date, string $label ): string {
		if ( '' === $date ) {
			return __( 'no delivery booked', 'delivery-date-time-slots-for-woocommerce' );
		}

		$shown = Dates::format( $date, (string) Settings::instance()->get( 'date_display_format', '' ) );

		return '' === $label ? $shown : $shown . ', ' . $label;
	}
}
