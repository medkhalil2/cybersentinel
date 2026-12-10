# CyberSentinel Detection Rules

## Overview

CyberSentinel uses a transparent, rule-based detection engine. Each rule defines a specific pattern of suspicious activity. Rules are evaluated against incoming normalized events in real-time during log import.

All rules are **indicators for investigation**, not proof of malicious activity. Analysts must validate alerts before taking action.

## Rule Structure

```json
{
  "name": "Rule Name",
  "description": "What this rule detects",
  "eventType": "authentication_failure",
  "conditions": {
    "threshold": 5,
    "windowMinutes": 10
  },
  "severity": "high",
  "enabled": true,
  "investigationNotes": "Analyst guidance..."
}
```

## Built-in Detection Rules

### 1. Repeated Authentication Failures
**ID:** `repeated-auth-failures`

**Description:** Flags multiple failed authentication events for the same account or source IP within a time window.

**Event Type:** `authentication_failure`

**Conditions:**
```json
{
  "threshold": 5,
  "windowMinutes": 10
}
```

**Severity:** `high`

**Logic:**
- Groups events by username or sourceIp
- Sliding window checks if threshold exceeded within windowMinutes
- Creates single alert per user/IP per window

**Investigation Guidance:**
- Verify if affected accounts belong to legitimate users
- Check source IPs against threat intelligence
- Review for successful logins following failures
- Consider temporary account lockout if attack confirmed

**False Positives:**
- Legitimate users mistyping passwords
- Automated systems retrying failed connections
- Password managers with outdated credentials

---

### 2. Successful Login After Repeated Failures
**ID:** `success-after-failures`

**Description:** Detects successful authentication following a cluster of failures for the same account or IP.

**Event Types:** `authentication_failure`, `authentication_success`

**Conditions:**
```json
{
  "threshold": 3,
  "windowMinutes": 15
}
```

**Severity:** `high`

**Logic:**
- Identifies successful login events
- Looks back windowMinutes for failures from same username or sourceIp
- Alerts if failure count >= threshold before success

**Investigation Guidance:**
- Verify successful login was expected by account owner
- Check for subsequent suspicious activity from this account
- Review session activity after login
- Correlate with other alerts for same account/IP

**False Positives:**
- User finally remembers correct password
- Legitimate password reset followed by login

---

### 3. Unusual Login Time
**ID:** `unusual-login-time`

**Description:** Flags authentication activity outside configured business hours.

**Event Types:** `authentication_success`, `authentication_failure`

**Conditions:**
```json
{
  "timeRange": {
    "start": "08:00",
    "end": "18:00",
    "timezone": "UTC"
  }
}
```

**Severity:** `medium`

**Logic:**
- Checks event timestamp against configured time range
- Supports overnight ranges (e.g., 22:00 - 06:00)
- Uses UTC by default, configurable timezone

**Investigation Guidance:**
- Confirm if user typically works during these hours
- Check for VPN or remote access patterns
- Verify with user if activity was legitimate
- Consider time zone differences for remote workers

**False Positives:**
- Legitimate after-hours work
- Different time zones
- Scheduled maintenance/scripts

---

### 4. Disabled Account Activity
**ID:** `disabled-account-activity`

**Description:** Detects authentication attempts for disabled/locked accounts.

**Event Types:** `authentication_failure`, `authentication_success`

**Conditions:**
```json
{
  "disabledIndicators": ["disabled", "locked", "deactivated", "suspended"]
}
```

**Severity:** `high`

**Logic:**
- Checks username against list of disabled account indicators
- Matches substrings in username field
- Triggers on any authentication event for matching accounts

**Investigation Guidance:**
- Verify account status in identity management system
- Check if account was recently re-enabled
- Investigate source IP for unauthorized access attempts
- Review for privilege escalation attempts

**False Positives:**
- Usernames containing indicator words (e.g., "disabled-user" as a legitimate name)

---

### 5. Unusual Event Volume
**ID:** `unusual-event-volume`

**Description:** Detects sources producing abnormally high event volumes.

**Event Types:** All event types

**Conditions:**
```json
{
  "threshold": 100,
  "windowMinutes": 5
}
```

**Severity:** `medium`

**Logic:**
- Groups events by source
- Sliding window counts events per source
- Alerts when source exceeds threshold in window

**Investigation Guidance:**
- Identify source of volume spike
- Check for log forwarding issues
- Verify if new data source was added
- Look for DoS or scanning activity

**False Positives:**
- New log source onboarding
- Burst traffic from legitimate services
- Scheduled batch jobs

---

### 6. Privileged Account Change
**ID:** `privileged-account-change`

**Description:** Flags changes to privileged accounts or permissions.

**Event Types:** `privilege_escalation`, `permission_change`, `role_change`

**Conditions:**
```json
{
  "privilegedKeywords": ["admin", "root", "administrator", "sudo", "privilege", "role"]
}
```

**Severity:** `high`

**Logic:**
- Matches eventType against privileged event types
- Scans message and username for privileged keywords
- Broad detection for any privilege-related activity

**Investigation Guidance:**
- Verify change was authorized through change management
- Check requestor and approval chain
- Review new permissions for least privilege
- Monitor for subsequent suspicious activity

**False Positives:**
- Routine admin tasks
- Automated provisioning systems

---

### 7. New Source for Account
**ID:** `new-source-for-account`

**Description:** Detects accounts authenticating from previously unseen source IPs or hostnames.

**Event Types:** `authentication_success`, `authentication_failure`

**Conditions:**
```json
{}
```

**Severity:** `medium`

**Logic:**
- Queries historical events for account's known sources
- Compares current event sourceIp/hostname against known set
- Alerts on first occurrence of new source

**Investigation Guidance:**
- Verify if user is traveling or using new device
- Check if source IP is corporate VPN or known proxy
- Confirm with user if activity was expected
- Review for credential theft or account sharing

**False Positives:**
- Legitimate new device/location
- DHCP IP changes
- Corporate VPN with rotating IPs

---

## Creating Custom Rules

### Rule Configuration Fields

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| name | string | Yes | Unique descriptive name (2-100 chars) |
| description | string | Yes | What the rule detects (10-500 chars) |
| eventType | string | Yes | Event type to evaluate (1-50 chars) |
| conditions | object | Yes | Rule-specific parameters |
| severity | enum | Yes | informational, low, medium, high, critical |
| enabled | boolean | No | Default: true |
| investigationNotes | string | No | Analyst guidance (max 2000 chars) |

### Condition Parameters by Rule Type

#### Threshold-Based (Count in Window)
```json
{
  "threshold": 5,
  "windowMinutes": 10
}
```

#### Time Range
```json
{
  "timeRange": {
    "start": "22:00",
    "end": "06:00",
    "timezone": "America/New_York"
  }
}
```

#### Volume-Based
```json
{
  "threshold": 100,
  "windowMinutes": 5
}
```

#### Generic Field Match
```json
{
  "field": "sourceIp",
  "value": "192.0.2.100"
}
```

---

## Testing Rules

Use the test endpoint to validate rules against sample data:

```bash
POST /api/v1/rules/test
{
  "ruleConfig": { ... },
  "sampleEvents": [
    { "timestamp": "2026-01-15T10:00:00Z", "eventType": "authentication_failure", "username": "test", "sourceIp": "192.0.2.1" },
    ...
  ]
}
```

Response:
```json
{
  "matched": 3,
  "events": [...],
  "wouldTrigger": true
}
```

---

## Rule Management Best Practices

### 1. Start Conservative
- Begin with higher thresholds
- Tune down based on false positive rate
- Document rationale for each threshold

### 2. Version Control
- Rules are versioned automatically on update
- Keep audit trail of threshold changes
- Test before deploying to production

### 3. Regular Review
- Monthly review of alert volumes per rule
- Disable rules with excessive false positives
- Add new rules for emerging threats

### 4. Severity Calibration
- **Critical**: Immediate response required (active compromise)
- **High**: Investigation within 1 hour (likely attack)
- **Medium**: Investigation within 4 hours (suspicious pattern)
- **Low**: Investigation within 24 hours (anomalous but likely benign)
- **Informational**: No immediate action (contextual data)

### 5. Investigation Notes
Always include actionable guidance:
- Specific checks to perform
- Systems to query
- People to contact
- False positive indicators

---

## Rule Tuning Examples

### Reduce False Positives for Auth Failures
```json
{
  "threshold": 10,
  "windowMinutes": 15
}
```
*Increase threshold, widen window*

### Catch Slow Brute Force
```json
{
  "threshold": 3,
  "windowMinutes": 60
}
```
*Lower threshold, longer window*

### Business Hours Only
```json
{
  "timeRange": {
    "start": "18:00",
    "end": "08:00",
    "timezone": "UTC"
  }
}
```
*Alert only outside business hours*

---

## Extending Detection Engine

The detection engine supports adding new rule types by implementing evaluation logic in `DetectionService.evaluateRule()`. New rule types should:

1. Accept standard condition parameters
2. Return array of matched events
3. Be explainable (evidence-based)
4. Have configurable thresholds
5. Include investigation guidance

---

## Integration with MITRE ATT&CK

| Rule | ATT&CK Technique |
|------|------------------|
| Repeated Auth Failures | T1110.001 - Password Guessing |
| Success After Failures | T1110.001 - Password Guessing |
| Unusual Login Time | T1078 - Valid Accounts |
| Disabled Account Activity | T1078 - Valid Accounts |
| Unusual Event Volume | T1490 - Inhibit System Recovery |
| Privileged Account Change | T1098 - Account Manipulation |
| New Source for Account | T1078 - Valid Accounts |