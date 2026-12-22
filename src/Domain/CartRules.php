<?php
declare(strict_types=1);

namespace Flexa\Delivery\Domain;

use Flexa\Delivery\Support\Settings;

defined( 'ABSPATH' ) || exit;

/** Resolve the most specific schedule rule for each cart item, then intersect. */
final class CartRules {
	/** @param TimeSlot[] $slots @return TimeSlot[] */
	public static function slots( array $slots ): array {
		if ( ! function_exists( 'WC' ) || ! WC()->cart instanceof \WC_Cart || WC()->cart->is_empty() ) {
			return $slots;
		}

		$allowed = null;
		foreach ( WC()->cart->get_cart() as $line ) {
			$product = isset( $line['data'] ) && $line['data'] instanceof \WC_Product ? $line['data'] : null;
			if ( ! $product ) { continue; }
			$ids = self::slots_for_product( $product );
			if ( null === $ids ) { continue; }
			$allowed = null === $allowed ? $ids : array_values( array_intersect( $allowed, $ids ) );
		}

		if ( null === $allowed ) { return $slots; }
		return array_values( array_filter( $slots, static fn( TimeSlot $slot ): bool => in_array( $slot->id, $allowed, true ) ) );
	}

	/** @return string[]|null */
	private static function slots_for_product( \WC_Product $product ): ?array {
		$best = -1; $selected = null; $product_id = $product->get_id();
		$categories = wp_get_post_terms( $product_id, 'product_cat', [ 'fields' => 'ids' ] );
		$methods = WC()->session?->get( 'chosen_shipping_methods' ) ?? [];
		$zone_id = self::shipping_zone_id();
		foreach ( (array) Settings::instance()->get( 'delivery_rules', [] ) as $rule ) {
			if ( ! is_array( $rule ) || [] === ( $rule['slot_ids'] ?? [] ) ) { continue; }
			$products = (array) ( $rule['product_ids'] ?? [] );
			$cats = (array) ( $rule['category_ids'] ?? [] );
			$shipping = (array) ( $rule['shipping_methods'] ?? [] );
			$zones = (array) ( $rule['shipping_zone_ids'] ?? [] );
			if ( [] !== $shipping && [] === array_intersect( $shipping, (array) $methods ) ) { continue; }
			if ( [] !== $zones && ! in_array( $zone_id, $zones, true ) ) { continue; }
			$score = [] !== $products && in_array( $product_id, $products, true ) ? 4 : ( [] !== $cats && [] !== array_intersect( $cats, (array) $categories ) ? 3 : ( [] !== $shipping ? 2 : ( [] !== $zones ? 1 : -1 ) ) );
			if ( $score > $best ) { $best = $score; $selected = $rule['slot_ids']; }
		}
		return is_array( $selected ) ? array_values( array_unique( array_map( 'strval', $selected ) ) ) : null;
	}

	private static function shipping_zone_id(): int {
		if ( ! class_exists( '\WC_Shipping_Zones' ) || ! WC()->cart ) { return 0; }
		$packages = WC()->cart->get_shipping_packages();
		return [] === $packages ? 0 : (int) \WC_Shipping_Zones::get_zone_matching_package( $packages[0] )->get_id();
	}
}
