// Detection logic a rule runs. A rule picks one by id, so renaming a rule never
// changes what it does. `field_match` is the user-configurable generic matcher.
export const DETECTORS = [
  'repeated_failures',
  'success_after_failures',
  'unusual_login_time',
  'disabled_account_activity',
  'unusual_volume',
  'privileged_change',
  'new_source',
  'field_match',
];

// Rules stored before the `detector` field existed were dispatched by name.
export const LEGACY_DETECTOR_BY_NAME = {
  'Repeated Authentication Failures': 'repeated_failures',
  'Successful Login After Repeated Failures': 'success_after_failures',
  'Unusual Login Time': 'unusual_login_time',
  'Disabled Account Activity': 'disabled_account_activity',
  'Unusual Event Volume': 'unusual_volume',
  'Privileged Account Change': 'privileged_change',
  'New Source for Account': 'new_source',
};
