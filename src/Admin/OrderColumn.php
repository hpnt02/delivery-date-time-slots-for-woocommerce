<?php
declare(strict_types=1);

namespace Flexa\Delivery\Admin;

use Flexa\Delivery\Domain\Booking;
use Flexa\Delivery\Domain\Selection;
use Flexa\Delivery\Frontend\Display;
use Flexa\Delivery\Support\Settings;
use Flexa\Delivery\Support\SingletonTrait;
use WC_Order;

defined( 'ABSPATH' ) || exit;

/**
 * "Delivery" column on the orders list.
 *
 * Registered twice on purpose. HPOS renders orders through a custom list table
 * with its own hook names, while stores that have not migrated still use the
 * posts list table — a plugin that wires only one of them silently shows no
 * column on half of all stores.
 */
final class OrderColumn {

	use SingletonTrait;

	public const COLUMN = 'flexa_delivery';

	public function hooks(): void {
		if ( ! Settings::instance()->bool( 'show_admin_column' ) ) {
			return;
		}

		// HPOS.
		add_filter( 'woocommerce_shop_order_list_table_columns', [ $this, 'add_column' ] );
		add_action( 'woocommerce_shop_order_list_table_custom_column', [ $this, 'render_hpos_column' ], 10, 2 );
		add_filter( 'woocommerce_shop_order_list_table_sortable_columns', [ $this, 'add_sortable' ] );

		// Legacy post-based orders.
		add_filter( 'manage_edit-shop_order_columns', [ $this, 'add_column' ] );
		add_action( 'manage_shop_order_posts_custom_column', [ $this, 'render_legacy_column' ], 10, 2 );
		add_filter( 'manage_edit-shop_order_sortable_columns', [ $this, 'add_sortable' ] );

		add_action( 'admin_head', [ $this, 'column_width_style' ] );
	}

	/**
	 * @param array<string,string> $columns
	 * @return array<string,string>
	 */
	public function add_column( array $columns ): array {
		$label = __( 'Delivery', 'flexa-delivery' );

		// Insert immediately before the total so the column sits with the other
		// order facts rather than being appended after the actions column.
		$position = array_search( 'order_total', array_keys( $columns ), true );

		if ( false === $position ) {
			$columns[ self::COLUMN ] = $label;

			return $columns;
		}

		return array_merge(
			array_slice( $columns, 0, (int) $position, true ),
			[ self::COLUMN => $label ],
			array_slice( $columns, (int) $position, null, true )
		);
	}

	/**
	 * @param array<string,mixed> $columns
	 * @return array<string,mixed>
	 */
	public function add_sortable( array $columns ): array {
		$columns[ self::COLUMN ] = self::COLUMN;

		return $columns;
	}

	/**
	 * @param string   $column Column being rendered.
	 * @param WC_Order $order  Order for the row.
	 */
	public function render_hpos_column( string $column, $order ): void {
		if ( self::COLUMN !== $column || ! $order instanceof WC_Order ) {
			return;
		}

		$this->render_value( $order );
	}

	public function render_legacy_column( string $column, int $post_id ): void {
		if ( self::COLUMN !== $column ) {
			return;
		}

		$order = wc_get_order( $post_id );

		if ( $order instanceof WC_Order ) {
			$this->render_value( $order );
		}
	}

	private function render_value( WC_Order $order ): void {
		$selection = Booking::for_order( $order );

		if ( ! $selection instanceof Selection ) {
			echo '<span class="fd-col-empty" aria-hidden="true">&mdash;</span>';

			return;
		}

		printf(
			'<span class="fd-col-date">%s</span>',
			esc_html( Display::summary_text( $selection, $order ) )
		);
	}

	public function column_width_style(): void {
		$screen = function_exists( 'get_current_screen' ) ? get_current_screen() : null;

		if ( ! $screen || ! in_array( $screen->id, [ 'edit-shop_order', 'woocommerce_page_wc-orders' ], true ) ) {
			return;
		}

		printf(
			'<style>.wp-list-table .column-%1$s{width:14ch}.wp-list-table .column-%1$s .fd-col-empty{color:#8c8f94}</style>',
			esc_attr( self::COLUMN )
		);
	}
}
