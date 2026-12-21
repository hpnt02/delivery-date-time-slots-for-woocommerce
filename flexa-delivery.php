<?php
/**
 * Plugin Name:       Flexa Delivery – Delivery Date & Time Slots for WooCommerce
 * Description:       Let customers pick a delivery date and time slot at checkout. Works with Classic Checkout, Checkout Blocks, shortcode, Gutenberg and Elementor.
 * Version:           0.1.0
 * Requires at least: 6.4
 * Requires PHP:      8.1
 * Author:            FlexaTech
 * License:           GPL-2.0-or-later
 * License URI:       https://www.gnu.org/licenses/gpl-2.0.html
 * Text Domain:       flexa-delivery
 * Domain Path:       /languages
 * WC requires at least: 8.3
 * WC tested up to:   11.1
 *
 * @package Flexa\Delivery
 */

declare(strict_types=1);

namespace Flexa\Delivery;

defined( 'ABSPATH' ) || exit;

const VERSION = '0.1.0';

define( 'FLEXA_DELIVERY_VERSION', VERSION );
define( 'FLEXA_DELIVERY_FILE', __FILE__ );
define( 'FLEXA_DELIVERY_PATH', plugin_dir_path( __FILE__ ) );
define( 'FLEXA_DELIVERY_URL', plugin_dir_url( __FILE__ ) );
define( 'FLEXA_DELIVERY_BASENAME', plugin_basename( __FILE__ ) );
define( 'FLEXA_DELIVERY_SLUG', 'flexa-delivery' );

require_once FLEXA_DELIVERY_PATH . 'src/autoload.php';

register_activation_hook( __FILE__, [ Support\Installer::class, 'activate' ] );
register_deactivation_hook( __FILE__, [ Support\Installer::class, 'deactivate' ] );

/**
 * HPOS + Cart/Checkout Blocks compatibility must be declared on before_woocommerce_init,
 * before WooCommerce evaluates the incompatible-plugin list.
 */
add_action(
	'before_woocommerce_init',
	static function (): void {
		if ( ! class_exists( \Automattic\WooCommerce\Utilities\FeaturesUtil::class ) ) {
			return;
		}
		\Automattic\WooCommerce\Utilities\FeaturesUtil::declare_compatibility( 'custom_order_tables', FLEXA_DELIVERY_FILE, true );
		\Automattic\WooCommerce\Utilities\FeaturesUtil::declare_compatibility( 'cart_checkout_blocks', FLEXA_DELIVERY_FILE, true );
	}
);

add_action( 'plugins_loaded', static fn () => Plugin::instance()->boot(), 20 );
