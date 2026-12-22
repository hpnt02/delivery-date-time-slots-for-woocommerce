<?php
declare(strict_types=1);

namespace Flexa\Delivery\Frontend;

use Flexa\Delivery\Support\Settings;
use WC_Cart;

defined( 'ABSPATH' ) || exit;

/**
 * The one place picker markup is produced.
 *
 * The classic checkout, the shortcode, the Gutenberg block and the Elementor
 * widget all call render() — they differ only in the context string they pass,
 * so styling or Pro logic can tell them apart without four sets of markup to
 * keep in step.
 */
final class PickerRenderer {

	/**
	 * @param array<string,mixed> $args
	 */
	public static function render( array $args = [] ): string {
		$args = wp_parse_args(
			$args,
			[
				'context'     => 'shortcode',
				'show_label'  => true,
				'class'       => '',
				'title'       => '',
				'description' => '',
			]
		);

		if ( ! self::should_render( (string) $args['context'] ) ) {
			return '';
		}

		Assets::instance()->require_picker();

		$settings = Settings::instance();
		$assets   = Assets::instance();
		$required = $settings->bool( 'date_required' );
		$label    = '' !== (string) $args['title'] ? (string) $args['title'] : $assets->date_label();

		$classes = [ 'fd-field', 'fd-field--' . sanitize_html_class( (string) $args['context'] ) ];

		if ( '' !== (string) $args['class'] ) {
			$classes[] = sanitize_html_class( (string) $args['class'] );
		}

		ob_start();

		/** Fires before the picker markup is emitted. */
		do_action( 'flexa_delivery/render/before', $args );
		?>
		<div class="<?php echo esc_attr( implode( ' ', $classes ) ); ?>">
			<?php if ( $args['show_label'] ) : ?>
				<p class="fd-field__label">
					<?php echo esc_html( $label ); ?>
					<?php if ( $required ) : ?>
						<abbr class="required" title="<?php esc_attr_e( 'required', 'flexa-delivery' ); ?>">*</abbr>
					<?php endif; ?>
				</p>
			<?php endif; ?>
			<?php if ( $settings->bool( 'estimate_enabled' ) ) : ?>
				<p class="fd-field__description"><?php echo esc_html( self::estimate_text( $settings ) ); ?></p>
			<?php endif; ?>

			<?php if ( '' !== (string) $args['description'] ) : ?>
				<p class="fd-field__description"><?php echo esc_html( (string) $args['description'] ); ?></p>
			<?php endif; ?>

			<div
				data-fd-picker="1"
				data-fd-context="<?php echo esc_attr( (string) $args['context'] ); ?>"
			></div>
		</div>
		<?php
		/** Fires after the picker markup is emitted. */
		do_action( 'flexa_delivery/render/after', $args );

		return (string) ob_get_clean();
	}

	private static function estimate_text( Settings $settings ): string {
		$min = $settings->int( 'estimate_min_days' );
		$max = max( $min, $settings->int( 'estimate_max_days' ) );
		$today = \Flexa\Delivery\Support\Dates::now();
		$from = $today->modify( "+{$min} days" )->format( get_option( 'date_format', 'F j, Y' ) );
		$to = $today->modify( "+{$max} days" )->format( get_option( 'date_format', 'F j, Y' ) );
		if ( $min === $max ) {
			return sprintf(
				/* translators: %s: a formatted date, e.g. "12 September 2026". */
				__( 'Estimated delivery: %s', 'flexa-delivery' ),
				$from
			);
		}

		return sprintf(
			/* translators: 1: the earliest formatted date. 2: the latest formatted date. */
			__( 'Estimated delivery: %1$s–%2$s', 'flexa-delivery' ),
			$from,
			$to
		);
	}

	/**
	 * Master gate.
	 *
	 * Pro hangs conditional visibility (shipping method, cart contents, zone) off
	 * this single filter, which is why every render path routes through it rather
	 * than each checking `enabled` for itself.
	 */
	public static function should_render( string $context = '' ): bool {
		$settings = Settings::instance();
		$should   = $settings->bool( 'enabled' );

		if ( $should && $settings->bool( 'require_shipping' ) && ! self::cart_ships() ) {
			$should = false;
		}

		/** Filter whether the delivery picker renders at all in this context. */
		return (bool) apply_filters( 'flexa_delivery/render/should_render', $should, $context );
	}

	/**
	 * Whether the cart in play is one that will physically ship.
	 *
	 * Deliberately optimistic: it answers false only when there is a real cart,
	 * with something in it, that needs no shipping. No cart at all (admin, REST,
	 * a shortcode on a landing page) and an empty cart both answer true, because
	 * hiding the picker on a demo page would be a worse surprise than showing it
	 * on a download-only order.
	 */
	private static function cart_ships(): bool {
		if ( ! function_exists( 'WC' ) ) {
			return true;
		}

		$cart = WC()->cart;

		if ( ! $cart instanceof WC_Cart || $cart->is_empty() ) {
			return true;
		}

		return (bool) $cart->needs_shipping();
	}
}
