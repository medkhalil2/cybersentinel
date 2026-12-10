#!/usr/bin/env python3
"""
Generate comprehensive test log files for CyberSentinel testing.
Uses snake_case field names to match the normalization service FIELD_MAPPINGS.
"""

import json
import csv
import random
from datetime import datetime, timedelta
from pathlib import Path

OUTPUT_DIR = Path("sample-data")
OUTPUT_DIR.mkdir(exist_ok=True)

# Configuration
USERS = [
    "admin", "john.doe", "jane.smith", "service_account", "backup_user",
    "devops", "monitoring", "ci-runner", "deploy-bot", "db-admin",
    "alice.wong", "bob.chen", "carol.martinez", "david.kim", "eve.johnson",
    "frank.miller", "grace.lee", "henry.wilson", "iris.taylor", "jack.anderson"
]

HOSTS = [
    "workstation-01", "laptop-05", "server-01", "dc-01", "web-01",
    "db-primary", "db-replica", "cache-01", "api-gateway", "load-balancer",
    "jenkins-01", "gitlab-01", "monitoring-01", "backup-01", "dev-01"
]

IPS_INTERNAL = [
    "192.0.2.10", "192.0.2.25", "192.0.2.50", "192.0.2.100", "192.0.2.200",
    "198.51.100.10", "198.51.100.25", "198.51.100.50", "203.0.113.45", "203.0.113.100"
]

IPS_EXTERNAL = [
    "203.0.113.45", "203.0.113.100", "198.51.100.200", "192.0.2.30",
    "203.0.113.200", "198.51.100.150", "203.0.113.150", "192.0.2.40"
]

def generate_timestamp(base_time, offset_minutes=0, jitter_seconds=0):
    return base_time + timedelta(minutes=offset_minutes, seconds=random.randint(0, jitter_seconds))

def write_jsonl(filename, events):
    with open(OUTPUT_DIR / filename, 'w') as f:
        for event in events:
            f.write(json.dumps(event) + '\n')
    print(f"Created {filename} with {len(events)} events")

def write_csv(filename, events):
    if not events:
        return
    fieldnames = events[0].keys()
    with open(OUTPUT_DIR / filename, 'w', newline='') as f:
        writer = csv.DictWriter(f, fieldnames=fieldnames)
        writer.writeheader()
        writer.writerows(events)
    print(f"Created {filename} with {len(events)} events")

def make_linux_auth_event(timestamp, event_type, user, ip, host, message, severity="medium", **extra):
    """Create linux-auth event with correct snake_case field names"""
    return {
        "timestamp": timestamp.isoformat() + "Z",
        "source": "linux-auth",
        "event_type": event_type,
        "severity": severity,
        "user": user,
        "source_ip": ip,
        "host": host,
        "message": message,
        "raw_event": {"user": user, "ip": ip, "host": host, "service": "sshd", **extra},
        "tags": ["authentication", "login"]
    }

def make_windows_auth_event(timestamp, event_type, user, ip, host, message, severity="medium", **extra):
    """Create windows-auth event with correct snake_case field names"""
    return {
        "timestamp": timestamp.isoformat() + "Z",
        "source": "windows-auth",
        "event_type": event_type,
        "severity": severity,
        "target_user": user,
        "source_ip": ip,
        "computer": host,
        "message": message,
        "raw_event": {"target_user": user, "ip_address": ip, "workstation": host, **extra},
        "tags": ["authentication", "windows"]
    }

def make_web_access_event(timestamp, event_type, user, ip, host, message, severity="informational", **extra):
    """Create web-access event with correct snake_case field names"""
    return {
        "timestamp": timestamp.isoformat() + "Z",
        "source": "web-access",
        "event_type": event_type,
        "severity": severity,
        "user": user,
        "client_ip": ip,
        "host": host,
        "message": message,
        "raw_event": {"user": user, "remote_addr": ip, **extra},
        "tags": ["web", "http"]
    }

def generate_timestamp(base_time, offset_minutes=0, jitter_seconds=0):
    return base_time + timedelta(minutes=offset_minutes, seconds=random.randint(0, jitter_seconds))

def write_jsonl(filename, events):
    with open(OUTPUT_DIR / filename, 'w') as f:
        for event in events:
            f.write(json.dumps(event) + '\n')
    print(f"Created {filename} with {len(events)} events")

def write_csv(filename, events):
    if not events:
        return
    fieldnames = events[0].keys()
    with open(OUTPUT_DIR / filename, 'w', newline='') as f:
        writer = csv.DictWriter(f, fieldnames=fieldnames)
        writer.writeheader()
        writer.writerows(events)
    print(f"Created {filename} with {len(events)} events")

# ============================================================================
# SCENARIO 1: Brute Force Attack (Multiple IPs, Multiple Users)
# ============================================================================
def generate_brute_force():
    events = []
    base = datetime(2026, 1, 15, 20, 0, 0)
    
    for i, ip in enumerate(IPS_EXTERNAL):
        target_user = random.choice(USERS)
        for attempt in range(random.randint(5, 15)):
            ts = generate_timestamp(base, offset_minutes=i*2, jitter_seconds=30)
            events.append(make_linux_auth_event(
                timestamp=ts,
                event_type="authentication_failure",
                user=target_user,
                ip=ip,
                host=random.choice(HOSTS),
                message=f"Failed password for {target_user} from {ip}",
                severity="medium"
            ))
        # Occasional success after many failures
        if random.random() < 0.3:
            ts = generate_timestamp(base, offset_minutes=i*2+1)
            events.append(make_linux_auth_event(
                timestamp=ts,
                event_type="authentication_success",
                user=target_user,
                ip=ip,
                host=random.choice(HOSTS),
                message=f"Accepted password for {target_user} from {ip}",
                severity="low"
            ))
    
    write_jsonl("brute-force-attack.jsonl", events)

# ============================================================================
# SCENARIO 2: Unusual Login Times (After Hours)
# ============================================================================
def generate_unusual_times():
    events = []
    base = datetime(2026, 1, 15, 2, 0, 0)  # 2 AM
    
    for user in random.sample(USERS, 8):
        for day in range(7):
            ts = base + timedelta(days=day, hours=random.randint(0, 5), minutes=random.randint(0, 59))
            events.append(make_linux_auth_event(
                timestamp=ts,
                event_type="authentication_success",
                user=user,
                ip=random.choice(IPS_INTERNAL),
                host=random.choice(HOSTS),
                message=f"Accepted password for {user} from {random.choice(IPS_INTERNAL)}",
                severity="low"
            ))
    
    write_jsonl("unusual-login-times.jsonl", events)

# ============================================================================
# SCENARIO 3: Privileged Account Changes
# ============================================================================
def generate_privileged_changes():
    events = []
    base = datetime(2026, 1, 15, 14, 0, 0)
    
    privileged_actions = [
        ("user_added_to_sudoers", "User added to sudoers", "high"),
        ("ssh_key_added", "New SSH key added for root", "critical"),
        ("password_changed_root", "Root password changed", "critical"),
        ("sudoers_modified", "/etc/sudoers modified", "high"),
        ("new_admin_user", "New admin user created", "critical"),
        ("service_account_created", "Service account created with admin rights", "high"),
    ]
    
    for action, msg, severity in privileged_actions:
        for _ in range(random.randint(1, 3)):
            ts = generate_timestamp(base, jitter_seconds=3600)
            events.append(make_linux_auth_event(
                timestamp=ts,
                event_type=action,
                user="root",
                ip=random.choice(IPS_INTERNAL),
                host=random.choice(HOSTS),
                message=msg,
                severity=severity
            ))
    
    write_jsonl("privileged-account-changes.jsonl", events)

# ============================================================================
# SCENARIO 4: Disabled Account Activity
# ============================================================================
def generate_disabled_accounts():
    events = []
    base = datetime(2026, 1, 15, 10, 0, 0)
    disabled_users = ["ex-employee1", "ex-contractor", "old-service", "test-account", "deprecated-bot"]
    
    for user in disabled_users:
        for attempt in range(random.randint(3, 8)):
            ts = generate_timestamp(base, jitter_seconds=1800)
            events.append(make_linux_auth_event(
                timestamp=ts,
                event_type="authentication_failure",
                user=user,
                ip=random.choice(IPS_INTERNAL + IPS_EXTERNAL),
                host=random.choice(HOSTS),
                message=f"Failed password for {user} (account disabled)",
                severity="high",
                account_status="disabled"
            ))
    
    write_jsonl("disabled-account-activity.jsonl", events)

# ============================================================================
# SCENARIO 5: New Source for Account (Geo-impossible / New IP)
# ============================================================================
def generate_new_source():
    events = []
    base = datetime(2026, 1, 15, 9, 0, 0)
    
    for user in random.sample(USERS, 10):
        new_ips = random.sample(IPS_EXTERNAL, random.randint(1, 3))
        for ip in new_ips:
            ts = generate_timestamp(base, jitter_seconds=7200)
            events.append(make_web_access_event(
                timestamp=ts,
                event_type="vpn_connection",
                user=user,
                ip=ip,
                host="vpn-gateway-01",
                message=f"VPN connection from {ip} for user {user}",
                severity="informational"
            ))
            # Follow-up login
            ts2 = ts + timedelta(minutes=random.randint(1, 10))
            events.append(make_linux_auth_event(
                timestamp=ts2,
                event_type="authentication_success",
                user=user,
                ip=ip,
                host=random.choice(HOSTS),
                message=f"Accepted password for {user} from {ip}",
                severity="low"
            ))
    
    write_jsonl("new-source-logins.jsonl", events)

# ============================================================================
# SCENARIO 6: Unusual Event Volume (DDoS / Scan)
# ============================================================================
def generate_high_volume():
    events = []
    base = datetime(2026, 1, 15, 22, 0, 0)
    
    for i in range(200):
        ts = base + timedelta(seconds=i*3)
        events.append({
            "timestamp": ts.isoformat() + "Z",
            "source": "firewall",
            "event_type": "connection_blocked",
            "severity": "medium",
            "user": "-",
            "source_ip": random.choice(IPS_EXTERNAL),
            "host": "firewall-01",
            "message": f"Blocked connection from {random.choice(IPS_EXTERNAL)} to port {random.choice([22, 23, 3389, 445, 1433, 3306, 5432])}",
            "raw_event": {"action": "block", "src_ip": random.choice(IPS_EXTERNAL), "dst_port": random.choice([22, 23, 3389, 445, 1433, 3306, 5432]), "protocol": "TCP"},
            "tags": ["firewall", "scan", "reconnaissance"]
        })
    
    write_jsonl("high-volume-scan.jsonl", events)

# ============================================================================
# SCENARIO 7: Success After Failures (Credential Stuffing Success)
# ============================================================================
def generate_success_after_failures():
    events = []
    base = datetime(2026, 1, 15, 18, 0, 0)
    
    for user in ["admin", "john.doe", "service_account", "devops"]:
        attacker_ip = "203.0.113.99"
        for attempt in range(random.randint(10, 20)):
            ts = generate_timestamp(base, jitter_seconds=60)
            events.append(make_linux_auth_event(
                timestamp=ts,
                event_type="authentication_failure",
                user=user,
                ip=attacker_ip,
                host=random.choice(HOSTS),
                message=f"Failed password for {user} from {attacker_ip}",
                severity="medium"
            ))
        # Then success
        ts = generate_timestamp(base, offset_minutes=5)
        events.append(make_linux_auth_event(
            timestamp=ts,
            event_type="authentication_success",
            user=user,
            ip=attacker_ip,
            host=random.choice(HOSTS),
            message=f"Accepted password for {user} from {attacker_ip}",
            severity="low"
        ))
        base += timedelta(hours=2)
    
    write_jsonl("success-after-failures.jsonl", events)

# ============================================================================
# SCENARIO 8: Comprehensive Mixed Dataset (for general testing)
# ============================================================================
def generate_comprehensive_mixed():
    events = []
    base = datetime(2026, 1, 15, 0, 0, 0)
    
    for day in range(7):
        day_base = base + timedelta(days=day)
        
        # Normal business hours activity
        for hour in range(8, 18):
            hour_base = day_base + timedelta(hours=hour)
            for _ in range(random.randint(10, 30)):
                ts = hour_base + timedelta(minutes=random.randint(0, 59), seconds=random.randint(0, 59))
                user = random.choice(USERS)
                event_type = random.choice(["authentication_success", "authentication_failure", "file_access", "process_start"])
                severity = "low" if event_type == "authentication_success" else random.choice(["low", "medium"])
                
                events.append(make_linux_auth_event(
                    timestamp=ts,
                    event_type=event_type,
                    user=user,
                    ip=random.choice(IPS_INTERNAL),
                    host=random.choice(HOSTS),
                    message=f"{event_type.replace('_', ' ').title()} for {user}",
                    severity=severity
                ))
        
        # After hours activity (lower volume)
        for hour in [0, 1, 2, 3, 4, 5, 6, 7, 18, 19, 20, 21, 22, 23]:
            hour_base = day_base + timedelta(hours=hour)
            for _ in range(random.randint(1, 5)):
                ts = hour_base + timedelta(minutes=random.randint(0, 59), seconds=random.randint(0, 59))
                user = random.choice(USERS)
                events.append(make_linux_auth_event(
                    timestamp=ts,
                    event_type="authentication_success",
                    user=user,
                    ip=random.choice(IPS_INTERNAL),
                    host=random.choice(HOSTS),
                    message=f"Accepted password for {user} from {random.choice(IPS_INTERNAL)}",
                    severity="low"
                ))
    
    # Add some attack patterns
    events.extend(_generate_attack_patterns())
    
    random.shuffle(events)
    write_jsonl("comprehensive-mixed.jsonl", events)
    write_csv("comprehensive-mixed.csv", events)

def _generate_attack_patterns():
    """Helper to generate embedded attack patterns"""
    events = []
    base = datetime(2026, 1, 18, 3, 0, 0)  # Weekend early morning
    
    # Brute force on weekend
    for attempt in range(25):
        ts = base + timedelta(minutes=attempt*2)
        events.append(make_linux_auth_event(
            timestamp=ts,
            event_type="authentication_failure",
            user="admin",
            ip="198.51.100.200",
            host="server-01",
            message="Failed password for admin from 198.51.100.200",
            severity="medium"
        ))
    # Then success
    events.append(make_linux_auth_event(
        timestamp=base + timedelta(minutes=55),
        event_type="authentication_success",
        user="admin",
        ip="198.51.100.200",
        host="server-01",
        message="Accepted password for admin from 198.51.100.200",
        severity="low"
    ))
    return events

# ============================================================================
# MAIN
# ============================================================================
if __name__ == "__main__":
    print("Generating test log files (snake_case field names)...")
    print("=" * 50)
    
    generate_brute_force()
    generate_unusual_times()
    generate_privileged_changes()
    generate_disabled_accounts()
    generate_new_source()
    generate_high_volume()
    generate_success_after_failures()
    generate_comprehensive_mixed()
    
    print("=" * 50)
    print("All test log files generated in sample-data/")
    print("\nFiles created:")
    for f in sorted(OUTPUT_DIR.glob("*")):
        size = f.stat().st_size / 1024
        print(f"  {f.name} ({size:.1f} KB)")