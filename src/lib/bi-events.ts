export type RentalFlowStandardBiEventName =
  | 'APP_DASHBOARD_LOADED'
  | 'PRIMARY_ACTION_PERFORMED';

export type RentalFlowCustomBiEventName =
  | 'rentalflow_first_asset_created'
  | 'rentalflow_reservation_created'
  | 'rentalflow_online_booking_created';

export type RentalFlowBiEventInput =
  | { eventName: RentalFlowStandardBiEventName }
  | { eventName: 'CUSTOM'; customEventName: RentalFlowCustomBiEventName };

/**
 * Accept only events currently defined by RentalFlow. Never forward arbitrary
 * event data or setup-completion events: these can contain merchant information
 * or change the app's onboarding behavior in Wix.
 */
export function normalizeBiEventInput(value: unknown): RentalFlowBiEventInput | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  if (!('eventName' in value)) return null;
  const { eventName } = value;
  if ('eventData' in value) return null;

  if (eventName === 'APP_DASHBOARD_LOADED' || eventName === 'PRIMARY_ACTION_PERFORMED') {
    if ('customEventName' in value) return null;
    return { eventName };
  }

  if (eventName !== 'CUSTOM' || !('customEventName' in value)) return null;
  const { customEventName } = value;
  switch (customEventName) {
    case 'rentalflow_first_asset_created':
    case 'rentalflow_reservation_created':
    case 'rentalflow_online_booking_created':
      return { eventName, customEventName };
    default:
      return null;
  }
}
