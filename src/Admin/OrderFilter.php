<?php
declare(strict_types=1);

namespace Flexa\Delivery\Admin;

use Flexa\Delivery\Domain\Booking;
use Flexa\Delivery\Support\Dates;
use Flexa\Delivery\Support\SingletonTrait;
use WP_Query;

defined( 'ABSPATH' ) || exit;

/**
 * Filter and sort the orders list by delivery date.
 *
 * Like OrderColumn this is wired twice — HPOS uses its own query pipeline, the
 * legacy list table uses WP_Query — because a store can be on either.
 *
 * Filtering works because the date is stored as a sortable Y-m-d string. Had it
 * been persisted in the site's display format ("12 September 2025"), neither the
 * range filter nor the sort below would be possible without a migration.
 */
final class OrderFilter {

	use SingletonTrait;

	public const PARAM_FROM = 'flexa_delivery_from';
	public const PARAM_TO   = 'flexa_delivery_to';

	public function hooks(): void {
		// HPOS.
		add_action( 'woocommerce_order_list_table_restrict_manage_orders', [ $this, 'render_inputs' ], 20 );
		add_filter( 'woocommerce_order_list_table_prepare_items_query_args', [ $this, 'filter_hpos_query' ] );

		// Legacy.
		add_action( 'restrict_manage_posts', [ $this, 'render_legacy_inputs' ], 20 );
		add_action( 'pre_get_posts', [ $this, 'filter_legacy_query' ] );
	}

	public function render_inputs(): void {
		$from = $this->param( self::PARAM_FROM );
		$to   = $this->param( self::PARAM_TO );

		printf(
			'<input type="date" name="%1$s" value="%2$s" placeholder="%3$s" aria-label="%3$s" style="margin-right:4px" />',
			esc_attr( self::PARAM_FROM ),
			esc_attr( $from ),
			esc_attr__( 'Delivery from', 'flexa-delivery' )
		);

		printf(
			'<input type="date" name="%1$s" value="%2$s" placeholder="%3$s" aria-label="%3$s" style="margin-right:4px" />',
			esc_attr( self::PARAM_TO ),
			esc_attr( $to ),
			esc_attr__( 'Delivery to', 'flexa-delivery' )
		);
	}

	public function render_legacy_inputs( string $post_type = '' ): void {
		if ( 'shop_order' !== $post_type ) {
			return;
		}

		$this->render_inputs();
	}

	/**
	 * @param array<string,mixed> $query_args
	 * @return array<string,mixed>
	 */
	public function filter_hpos_query( array $query_args ): array {
		$clause = $this->meta_clause();

		// Filtering and sorting are independent: clicking the column header sends
		// an orderby with no date range at all, so sorting must be applied even
		// when there is no clause to add.
		if ( [] !== $clause ) {
			$existing                 = isset( $query_args['meta_query'] ) && is_array( $query_args['meta_query'] ) ? $query_args['meta_query'] : [];
			$existing[]               = $clause;
			$query_args['meta_query'] = $existing; // phpcs:ignore WordPress.DB.SlowDBQuery.slow_db_query_meta_query -- an admin list-table filter the shop manager asked for; the delivery-date meta is indexed.
		}

		return $this->apply_sort( $query_args );
	}

	public function filter_legacy_query( WP_Query $query ): void {
		if ( ! is_admin() || ! $query->is_main_query() || 'shop_order' !== $query->get( 'post_type' ) ) {
			return;
		}

		$clause = $this->meta_clause();

		if ( [] !== $clause ) {
			$existing   = (array) $query->get( 'meta_query' );
			$existing[] = $clause;
			$query->set( 'meta_query', $existing ); // phpcs:ignore WordPress.DB.SlowDBQuery.slow_db_query_meta_query -- an admin list-table filter the shop manager asked for; the delivery-date meta is indexed.
		}

		if ( OrderColumn::COLUMN === $query->get( 'orderby' ) ) {
			$query->set( 'meta_key', Booking::META_DATE ); // phpcs:ignore WordPress.DB.SlowDBQuery.slow_db_query_meta_key -- an admin list-table sort the shop manager asked for; the delivery-date meta is indexed.
			$query->set( 'orderby', 'meta_value' );
		}
	}

	/**
	 * @param array<string,mixed> $query_args
	 * @return array<string,mixed>
	 */
	private function apply_sort( array $query_args ): array {
		if ( ( $query_args['orderby'] ?? '' ) !== OrderColumn::COLUMN ) {
			return $query_args;
		}

		$query_args['meta_key'] = Booking::META_DATE; // phpcs:ignore WordPress.DB.SlowDBQuery.slow_db_query_meta_key -- an admin list-table sort the shop manager asked for; the delivery-date meta is indexed.
		$query_args['orderby']  = 'meta_value';

		return $query_args;
	}

	/**
	 * Build the BETWEEN / >= / <= clause for whichever bounds were supplied.
	 *
	 * @return array<string,mixed>
	 */
	private function meta_clause(): array {
		$from = $this->param( self::PARAM_FROM );
		$to   = $this->param( self::PARAM_TO );

		if ( '' === $from && '' === $to ) {
			return [];
		}

		$clause = [
			'key'  => Booking::META_DATE,
			'type' => 'DATE',
		];

		if ( '' !== $from && '' !== $to ) {
			$clause['value']   = [ $from, $to ];
			$clause['compare'] = 'BETWEEN';
		} elseif ( '' !== $from ) {
			$clause['value']   = $from;
			$clause['compare'] = '>=';
		} else {
			$clause['value']   = $to;
			$clause['compare'] = '<=';
		}

		return $clause;
	}

	/** Read-only list-table filter: nonce-free by design, so the value is validated instead. */
	private function param( string $key ): string {
		// phpcs:ignore WordPress.Security.NonceVerification.Recommended -- read-only list-table filter, as the docblock says: the value is validated rather than nonced.
		$value = isset( $_GET[ $key ] ) ? sanitize_text_field( wp_unslash( (string) $_GET[ $key ] ) ) : '';

		return Dates::is_valid( $value ) ? $value : '';
	}
}
