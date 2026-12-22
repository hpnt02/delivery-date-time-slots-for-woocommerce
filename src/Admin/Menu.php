<?php
declare(strict_types=1);

namespace Flexa\Delivery\Admin;

use Flexa\Delivery\Support\SingletonTrait;

defined( 'ABSPATH' ) || exit;

/**
 * WooCommerce submenu entry and the React mount point.
 */
final class Menu {

	use SingletonTrait;

	public const PAGE_SLUG = 'flexa-delivery';
	public const MOUNT_ID  = 'fd-admin-root';

	public function hooks(): void {
		add_action( 'admin_menu', [ $this, 'register' ], 60 );
		add_filter( 'plugin_action_links_' . FLEXA_DELIVERY_BASENAME, [ $this, 'action_links' ] );
	}

	public function register(): void {
		add_submenu_page(
			'woocommerce',
			__( 'Flexa Delivery', 'flexa-delivery' ),
			__( 'Flexa Delivery', 'flexa-delivery' ),
			$this->capability(),
			self::PAGE_SLUG,
			[ $this, 'render' ]
		);
	}

	public function capability(): string {
		return (string) apply_filters( 'flexa_delivery/admin/capability', 'manage_woocommerce' );
	}

	public static function url(): string {
		return admin_url( 'admin.php?page=' . self::PAGE_SLUG );
	}

	/**
	 * @param string[] $links
	 * @return string[]
	 */
	public function action_links( array $links ): array {
		array_unshift(
			$links,
			sprintf(
				'<a href="%s">%s</a>',
				esc_url( self::url() ),
				esc_html__( 'Settings', 'flexa-delivery' )
			)
		);

		return $links;
	}

	/**
	 * The page is a bare mount node.
	 *
	 * A noscript fallback is emitted because a blank admin screen with a
	 * disabled bundle is indistinguishable from a broken plugin.
	 */
	public function render(): void {
		printf(
			'<div class="wrap fd-wrap"><div id="%s"></div><noscript><p>%s</p></noscript></div>',
			esc_attr( self::MOUNT_ID ),
			esc_html__( 'JavaScript is required to use Flexa Delivery.', 'flexa-delivery' )
		);
	}
}
