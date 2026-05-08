from datetime import datetime, timezone, timedelta

from app.energy_rules import recovered_energy_state


def test_energy_recovers_one_point_every_72_seconds_with_200_max():
    started = datetime(2026, 5, 8, 12, 0, tzinfo=timezone.utc)
    now = started + timedelta(seconds=72)

    energy, updated_at = recovered_energy_state(50, 200, started, now)

    assert energy == 51
    assert updated_at == now


def test_energy_fully_recovers_from_zero_in_four_hours():
    started = datetime(2026, 5, 8, 12, 0, tzinfo=timezone.utc)
    now = started + timedelta(hours=4)

    energy, updated_at = recovered_energy_state(0, 200, started, now)

    assert energy == 200
    assert updated_at == now


def test_energy_preserves_partial_recovery_remainder():
    started = datetime(2026, 5, 8, 12, 0, tzinfo=timezone.utc)
    now = started + timedelta(seconds=180)

    energy, updated_at = recovered_energy_state(10, 200, started, now)

    assert energy == 12
    assert updated_at == started + timedelta(seconds=144)
