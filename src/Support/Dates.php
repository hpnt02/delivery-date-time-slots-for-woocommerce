<?php
declare(strict_types=1);

namespace Flexa\Delivery\Support;

use DateTimeImmutable;
use DateTimeZone;

defined( 'ABSPATH' ) || exit;

/**
 * Timezone-safe date helpers.
 *
 * A delivery date is a *calendar* date, not an instant. Every value that crosses
 * a boundary (REST, session, order meta, DB) is the string Y-m-d interpreted in
 * the store timezone. Never store a UTC timestamp: DST and offset changes shift
 * the date by a day for stores east/west of UTC.
 */
final class Dates {

	public const FORMAT = 'Y-m-d';

	public static function timezone(): DateTimeZone {
		return wp_timezone();
	}

	/** Current instant in store time. */
	public static function now(): DateTimeImmutable {
		return new DateTimeImmutable( 'now', self::timezone() );
	}

	/** Today's calendar date in store time, as Y-m-d. */
	public static function today(): string {
		return self::now()->format( self::FORMAT );
	}

	/** Strict Y-m-d validation — rejects "2025-02-31" that DateTime would roll over. */
	public static function is_valid( string $date ): bool {
		$parsed = DateTimeImmutable::createFromFormat( '!' . self::FORMAT, $date, self::timezone() );

		return $parsed instanceof DateTimeImmutable && $parsed->format( self::FORMAT ) === $date;
	}

	/** Midnight of the given calendar date, in store time. Null when invalid. */
	public static function to_datetime( string $date ): ?DateTimeImmutable {
		if ( ! self::is_valid( $date ) ) {
			return null;
		}

		$parsed = DateTimeImmutable::createFromFormat( '!' . self::FORMAT, $date, self::timezone() );

		return $parsed instanceof DateTimeImmutable ? $parsed : null;
	}

	/** ISO-8601 weekday shifted to WordPress' 0 = Sunday convention. */
	public static function weekday( string $date ): ?int {
		$dt = self::to_datetime( $date );

		return $dt ? (int) $dt->format( 'w' ) : null;
	}

	/** Whole days between two calendar dates, ignoring the time of day. */
	public static function days_between( string $from, string $to ): ?int {
		$a = self::to_datetime( $from );
		$b = self::to_datetime( $to );

		if ( ! $a || ! $b ) {
			return null;
		}

		return (int) $a->diff( $b )->format( '%r%a' );
	}

	/**
	 * Localised display string.
	 *
	 * Uses date_i18n() so translated month/day names follow the site locale, and
	 * falls back to the WordPress date_format option when none is configured.
	 */
	public static function format( string $date, string $format = '' ): string {
		$dt = self::to_datetime( $date );

		if ( ! $dt ) {
			return '';
		}

		$format = '' !== $format ? $format : (string) get_option( 'date_format', 'F j, Y' );

		/** Filter the display format before rendering a delivery date. */
		$format = (string) apply_filters( 'flexa_delivery/date/display_format', $format, $date );

		return date_i18n( $format, $dt->getTimestamp() + $dt->getOffset() );
	}

	/** "HH:MM" validation for time-slot boundaries. */
	public static function is_valid_time( string $time ): bool {
		return 1 === preg_match( '/^([01][0-9]|2[0-3]):[0-5][0-9]$/', $time );
	}

	/** "09:00" rendered with the store's time_format option. */
	public static function format_time( string $time ): string {
		if ( ! self::is_valid_time( $time ) ) {
			return $time;
		}

		[ $hours, $minutes ] = array_map( 'intval', explode( ':', $time ) );

		return date_i18n( (string) get_option( 'time_format', 'g:i a' ), gmmktime( $hours, $minutes, 0, 1, 1, 2000 ) );
	}
}
