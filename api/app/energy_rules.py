from datetime import datetime, timedelta


DEFAULT_MAX_ENERGY = 200
ENERGY_FULL_RECHARGE_SECONDS = 4 * 60 * 60


def recovered_energy_state(
    current_energy: int,
    max_energy: int,
    updated_at: datetime,
    now: datetime,
) -> tuple[int, datetime]:
    if max_energy <= 0 or current_energy >= max_energy:
        return current_energy, updated_at

    elapsed_seconds = max(0, int((now - updated_at).total_seconds()))
    seconds_per_point = ENERGY_FULL_RECHARGE_SECONDS / max_energy
    gained = int(elapsed_seconds // seconds_per_point)
    if gained <= 0:
        return current_energy, updated_at

    next_energy = min(max_energy, current_energy + gained)
    if next_energy >= max_energy:
        return next_energy, now

    next_updated_at = updated_at + timedelta(seconds=gained * seconds_per_point)
    return next_energy, next_updated_at
