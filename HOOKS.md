# Flexa Delivery hooks

Every filter and action Flexa Delivery exposes, grouped by area. PHP hooks use
the `flexa_delivery/` prefix; browser hooks use `flexa_delivery.` and run
through `wp.hooks` (`@wordpress/hooks`).

Each entry lists the arguments in the order the hook passes them, and where it
fires, so the surrounding code can be read for detail.

```php
// Example: no deliveries on the 24th of any month.
add_filter( 'flexa_delivery/availability/date_is_available', function ( $available, $date ) {
	return $available && '24' !== substr( $date, 8, 2 );
}, 10, 2 );
```

## Availability

### `flexa_delivery/availability/blocked_dates`

Filter. Filter the explicitly blocked calendar dates.

Arguments: `(array) $this->settings->get( 'blocked_dates', [] )`

Fires in: `src/Domain/Availability.php:64`

### `flexa_delivery/availability/blocked_recurring`

Filter. Filter the month-day pairs blocked in every year.

Arguments: `(array) $this->settings->get( 'blocked_recurring', [] )`

Fires in: `src/Domain/Availability.php:72`

### `flexa_delivery/availability/blocked_weekdays`

Filter. Filter the weekdays on which no delivery happens.

Arguments: `(array) $this->settings->get( 'blocked_weekdays', [] )`

Fires in: `src/Domain/Availability.php:56`

### `flexa_delivery/availability/calendar`

Filter. Filter the entire calendar payload before it reaches any front end.

Arguments: `$payload`, `$this`

Fires in: `src/Domain/Availability.php:514`

### `flexa_delivery/availability/cutoff_time`

Filter. Daily order cut-off, "HH:MM", or an empty string when disabled. Distinct from min_lead_hours, and the two compose rather than overlap: lead time is a rolling number of hours from the moment of ordering, while the cut-off is a fixed clock time after which the day's orders stop counting — "order before 14:00 for delivery tomorrow".

Arguments: `(string) $this->settings->get( 'cutoff_time', '' )`

Fires in: `src/Domain/Availability.php:178`

### `flexa_delivery/availability/date_is_available`

Filter. Filter the final availability verdict for one date.

Arguments: `$available`, `$date`, `$this`

Fires in: `src/Domain/Availability.php:237`

### `flexa_delivery/availability/max_days_ahead`

Filter. Filter how many days ahead the calendar reaches.

Arguments: `$this->settings->int( 'max_days_ahead' )`

Fires in: `src/Domain/Availability.php:48`

### `flexa_delivery/availability/max_orders_per_day`

Filter. Filter the maximum number of deliveries accepted on a single date. 0 = unlimited.

Arguments: `$this->settings->int( 'max_orders_per_day' )`

Fires in: `src/Domain/Availability.php:117`

### `flexa_delivery/availability/min_lead_hours`

Filter. Filter the minimum notice, in hours, before the earliest delivery.

Arguments: `$this->settings->int( 'min_lead_hours' )`

Fires in: `src/Domain/Availability.php:43`

### `flexa_delivery/availability/slot_blocks`

Filter. Filter the slot ids closed on one specific date.

Arguments: `$closed`, `$date`, `$this`

Fires in: `src/Domain/Availability.php:299`

### `flexa_delivery/availability/slots`

Filter. Filter the full slot list.

Arguments: `$slots`

Fires in: `src/Domain/Availability.php:99`

### `flexa_delivery/availability/slots_for_date`

Filter. Filter the slots offered on one specific date.

Arguments: `$open`, `$date`, `$this`

Fires in: `src/Domain/Availability.php:356`

### `flexa_delivery/slot/capacity`

Filter. Filter the maximum number of orders for a slot on a date. 0 = unlimited.

Arguments: `$slot->capacity`, `$slot->id`, `$date`, `$this`

Fires in: `src/Domain/Availability.php:382`

## Bookings and orders

### `flexa_delivery/booking/before_save`

Filter. Filter the selection immediately before it is written to an order.

Arguments: `$selection`, `$order`

Fires in: `src/Domain/Booking.php:197`

### `flexa_delivery/booking/deleted`

Action. Fires after a delivery selection is removed from an order.

Arguments: `$order->get_id()`, `$order`

Fires in: `src/Domain/Booking.php:344`

### `flexa_delivery/booking/draft_statuses`

Filter. Filter the statuses treated as "not yet a real order" for capacity.

Arguments: `$draft`

Fires in: `src/Domain/Booking.php:258`

### `flexa_delivery/booking/original_recorded`

Action. Fires once, after the customer's own choice is snapshotted onto an order.

Arguments: `$order->get_id()`, `$date`, `$order`

Fires in: `src/Domain/Booking.php:297`

### `flexa_delivery/booking/pruned`

Action. Fires after the daily sweep removes rows for orders that no longer exist.

Arguments: `$removed`

Fires in: `src/Domain/BookingLifecycle.php:63`

### `flexa_delivery/booking/released`

Action. Fires when an order stops occupying its delivery slot.

Arguments: `$order->get_id()`, `$order`

Fires in: `src/Domain/BookingLifecycle.php:148`

### `flexa_delivery/booking/released_statuses`

Filter. Filter the order statuses that free up a delivery slot.

Arguments: `$statuses`

Fires in: `src/Domain/BookingLifecycle.php:86`

### `flexa_delivery/booking/restored`

Action. Fires when an order re-occupies its delivery slot.

Arguments: `$order->get_id()`, `$order`

Fires in: `src/Domain/BookingLifecycle.php:167`

### `flexa_delivery/booking/saved`

Action. Fires after a delivery selection is stored on an order.

Arguments: `$order->get_id()`, `$selection->date`, `$selection->slot_id`, `$order`

Fires in: `src/Domain/Booking.php:228`

### `flexa_delivery/selection/changed`

Action. Fires whenever the in-session selection changes.

Arguments: `$selection`

Fires in: `src/Domain/Booking.php:66`

## Display

### `flexa_delivery/date/display_format`

Filter. Filter the display format before rendering a delivery date.

Arguments: `$format`, `$date`

Fires in: `src/Support/Dates.php:90`

### `flexa_delivery/display/summary`

Filter. Filter the one-line delivery summary shown to customers.

Arguments: `$text`, `$selection`, `$order`

Fires in: `src/Frontend/Display.php:179`

### `flexa_delivery/display/summary_rows`

Filter. Filter the rows of delivery details shown on the order page and in emails.

Arguments: `$rows`, `$selection`, `$order`

Fires in: `src/Frontend/Display.php:105`

### `flexa_delivery/render/after`

Action. Fires after the picker markup is emitted.

Arguments: `$args`

Fires in: `src/Frontend/PickerRenderer.php:82`

### `flexa_delivery/render/before`

Action. Fires before the picker markup is emitted.

Arguments: `$args`

Fires in: `src/Frontend/PickerRenderer.php:56`

### `flexa_delivery/render/should_render`

Filter. Filter whether the delivery picker renders at all in this context.

Arguments: `$should`, `$context`

Fires in: `src/Frontend/PickerRenderer.php:125`

## Emails

### `flexa_delivery/notify/date_change_mail`

Filter. Filter the date-change mail just before it is sent.

Arguments: `[ 'to' => $to, 'subject' => $subject, 'body' => implode( "\n", $lines ) . "\n", ]`, `$order`, `$old_date`, `$new_date`

Fires in: `src/Domain/Notifications.php:250`

### `flexa_delivery/notify/remindable_statuses`

Filter. Filter the order statuses a delivery reminder is sent for.

Arguments: `[ 'processing', 'on-hold', 'completed' ]`

Fires in: `src/Domain/Notifications.php:330`

### `flexa_delivery/notify/reminder_mail`

Filter. Filter the reminder mail just before it is sent.

Arguments: `[ 'to' => $to, 'subject' => $subject, 'body' => $body, ]`, `$order`, `$date`

Fires in: `src/Domain/Notifications.php:122`

### `flexa_delivery/notify/reminders_sent`

Action. Fires after the daily reminder sweep, with the date it covered.

Arguments: `$sent`, `$target`

Fires in: `src/Domain/Notifications.php:83`

## Settings and admin

### `flexa_delivery/admin/capability`

Filter. Filter the capability needed to open the Flexa Delivery admin screens. Default `manage_woocommerce`.

Arguments: `'manage_woocommerce'`

Fires in: `src/Admin/Menu.php:37`

### `flexa_delivery/admin/script_data`

Filter. Filter the data object handed to the React admin app.

Arguments: `$data`

Fires in: `src/Admin/Assets.php:106`

### `flexa_delivery/holidays/pre_fetch`

Filter. Filter the holiday API base request arguments, or short-circuit it entirely.

Arguments: `null`, `$url`

Fires in: `src/Rest/HolidaysController.php:214`

### `flexa_delivery/settings`

Filter. Filter the fully-resolved settings array on every read.

Arguments: `$resolved`

Fires in: `src/Support/Settings.php:251`

### `flexa_delivery/settings/reset`

Action. Fires after every setting is returned to its default from the Advanced tab.

Fires in: `src/Rest/SettingsController.php:93`

### `flexa_delivery/settings/saved`

Action. Fires after settings are persisted.

Arguments: `$all`, `array_keys( $partial )`

Fires in: `src/Support/Settings.php:292`

## REST API

### `flexa_delivery/rest/manage_capability`

Filter. Settings routes: whoever may configure WooCommerce may configure this.

Arguments: `'manage_woocommerce'`

Fires in: `src/Rest/BaseController.php:39`

### `flexa_delivery/rest/public_permission`

Filter. Filter access to the public storefront routes.

Arguments: `true`

Fires in: `src/Rest/BaseController.php:34`

### `flexa_delivery/rest/routes_registered`

Action. Fires after the core REST routes are registered.

Fires in: `src/Plugin.php:104`

### `flexa_delivery/rest/settings_response`

Filter. Filter the settings REST response. Lets an extension add its own fields.

Arguments: `$payload`, `$request`

Fires in: `src/Rest/SettingsController.php:108`

## Storefront data

### `flexa_delivery/frontend/script_data`

Filter. Filter the data object handed to the storefront picker.

Arguments: `$data`

Fires in: `src/Frontend/Assets.php:137`

## Lifecycle

### `flexa_delivery/activated`

Action. Fires after the plugin is activated and its table is in place.

Fires in: `src/Support/Installer.php:36`

### `flexa_delivery/booted`

Action. Fires once every Flexa Delivery service is attached. Extensions hook in here.

Arguments: `$this`

Fires in: `src/Plugin.php:94`

### `flexa_delivery/deactivated`

Action. Fires after the plugin is deactivated and its scheduled events are cleared.

Fires in: `src/Support/Installer.php:43`

## JavaScript (@wordpress/hooks)

### `flexa_delivery.availability`

JS filter. Filter the availability payload in the browser before the picker draws the calendar.

Arguments: `data`

Fires in: `assets/js/flexa-delivery-picker.js:114`

### `flexa_delivery.picker.change`

JS action. Fires in the browser when the shopper changes the date, slot, or delivery/pickup choice.

Arguments: `payload`, `this`

Fires in: `assets/js/flexa-delivery-picker.js:854`

### `flexa_delivery.picker.ready`

JS action. Fires in the browser once a picker has loaded its first availability.

Arguments: `self`

Fires in: `assets/js/flexa-delivery-picker.js:234`
