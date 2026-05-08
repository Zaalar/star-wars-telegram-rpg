from app.jobs_travel_rules import effective_job_risk, job_risk_credit_penalty, job_skill_key, travel_effective_risk


def test_guard_job_uses_strength_and_endurance_to_reduce_risk():
    job = {
        "name": "Охрана влаговой фермы",
        "description": "Защити фермерский караван от налётчиков.",
        "risk_chance": 20,
        "alignment_delta": 1,
    }
    character = {"strength": 8, "endurance": 4, "luck": 1, "agility": 1}

    assert job_skill_key(job) == "strength"
    assert effective_job_risk(job, character) == 15


def test_smuggling_job_uses_agility_to_reduce_risk():
    job = {
        "name": "Сопровождение контрабанды",
        "description": "Проведи груз через спорный док.",
        "risk_chance": 22,
        "alignment_delta": -2,
    }
    character = {"strength": 2, "endurance": 6, "luck": 3, "agility": 10}

    assert job_skill_key(job) == "agility"
    assert effective_job_risk(job, character) == 16


def test_job_risk_credit_penalty_is_mitigated_by_endurance():
    sturdy_character = {"endurance": 12}
    fragile_character = {"endurance": 2}

    assert job_risk_credit_penalty(200, sturdy_character) == 46
    assert job_risk_credit_penalty(200, fragile_character) == 66


def test_travel_risk_uses_agility_and_luck():
    planet = {"travel_risk_chance": 18}
    character = {"agility": 9, "luck": 8}

    assert travel_effective_risk(planet, character) == 13
