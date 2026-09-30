<?php
declare(strict_types=1);

namespace DDTS\Admin;

use DDTS\Support\SingletonTrait;

defined( 'ABSPATH' ) || exit;

/**
 * WooCommerce submenu entry and the React mount point.
 */
final class Menu {

	use SingletonTrait;

	public const PAGE_SLUG = 'ddts-settings';
	public const MOUNT_ID  = 'ddts-admin-root';

	public function hooks(): void {
		add_action( 'admin_menu', [ $this, 'register' ], 60 );
		add_filter( 'plugin_action_links_' . DDTS_BASENAME, [ $this, 'action_links' ] );
	}

	public function register(): void {
		add_submenu_page(
			'woocommerce',
			__( 'Delivery Date & Time Slots', 'delivery-date-time-slots-for-woocommerce' ),
			__( 'Delivery Date', 'delivery-date-time-slots-for-woocommerce' ),
			$this->capability(),
			self::PAGE_SLUG,
			[ $this, 'render' ]
		);
	}

	public function capability(): string {
		return (string) apply_filters( 'ddts/admin/capability', 'manage_woocommerce' );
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
				esc_html__( 'Settings', 'delivery-date-time-slots-for-woocommerce' )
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
			'<div class="wrap ddts-wrap"><div id="%s"></div><noscript><p>%s</p></noscript></div>',
			esc_attr( self::MOUNT_ID ),
			esc_html__( 'JavaScript is required to configure delivery dates.', 'delivery-date-time-slots-for-woocommerce' )
		);
	}
}
