from typing import Any


JOB_RISK_MINIMUM = 1
JOB_RISK_STAT_DIVISOR = 2
TRAVEL_RISK_MINIMUM = 0


def clamp(value: int, minimum: int, maximum: int) -> int:
    return max(minimum, min(maximum, value))


def job_skill_key(job: dict[str, Any]) -> str:
    text = f"{job.get('name', '')} {job.get('description', '')}".lower()
    alignment_delta = int(job.get("alignment_delta") or 0)
    if alignment_delta < 0 or any(marker in text for marker in ["контраб", "долг", "скрыт", "док"]):
        return "agility"
    if alignment_delta > 0 or any(marker in text for marker in ["охрана", "защит", "страж"]):
        return "strength"
    return "luck"


def job_skill_label(skill_key: str) -> str:
    return {
        "strength": "Сила",
        "endurance": "Стойкость",
        "luck": "Удача",
        "agility": "Ловкость",
    }.get(skill_key, "Навык")


def effective_job_risk(job: dict[str, Any], character: dict[str, Any]) -> int:
    base_risk = int(job.get("risk_chance") or 0)
    if base_risk <= 0:
        return 0
    skill_key = job_skill_key(job)
    primary_stat = int(character.get(skill_key) or 0)
    endurance_buffer = int(character.get("endurance") or 0) // 4
    reduced = base_risk - primary_stat // JOB_RISK_STAT_DIVISOR - endurance_buffer
    return clamp(reduced, JOB_RISK_MINIMUM, 100)


def job_risk_credit_penalty(total_reward: int, character: dict[str, Any]) -> int:
    endurance = int(character.get("endurance") or 0)
    penalty_percent = clamp(35 - endurance, 10, 35)
    return min(total_reward, max(0, round(total_reward * penalty_percent / 100)))


def travel_effective_risk(planet: dict[str, Any], character: dict[str, Any]) -> int:
    base_risk = int(planet.get("travel_risk_chance") or 0)
    if base_risk <= 0:
        return 0
    reduction = int(character.get("agility") or 0) // 3 + int(character.get("luck") or 0) // 4
    return clamp(base_risk - reduction, TRAVEL_RISK_MINIMUM, 100)
