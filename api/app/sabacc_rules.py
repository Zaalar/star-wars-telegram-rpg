import random
from typing import Any


def sabacc_card(suit: str) -> dict[str, Any]:
    roll = random.randint(1, 100)
    if roll <= 8:
        return {"suit": suit, "value": 0, "special": "sylop"}
    if roll <= 14:
        value = random.randint(1, 6)
        return {"suit": suit, "value": 0, "special": "impostor", "dice": [random.randint(1, 6), value], "resolvedValue": value}
    return {"suit": suit, "value": random.randint(1, 6)}


def sabacc_values(hand: dict[str, Any]) -> dict[str, int]:
    sand = hand["sand"].get("resolvedValue") or hand["sand"].get("value", 0)
    blood = hand["blood"].get("resolvedValue") or hand["blood"].get("value", 0)
    if hand["sand"].get("special") == "sylop":
        sand = blood
    if hand["blood"].get("special") == "sylop":
        blood = sand
    return {"sand": sand, "blood": blood}


def sabacc_score(hand: dict[str, Any]) -> int:
    values = sabacc_values(hand)
    return abs(values["sand"] - values["blood"])


def sabacc_total(hand: dict[str, Any]) -> int:
    values = sabacc_values(hand)
    return values["sand"] + values["blood"]


def sabacc_round_tax(hand: dict[str, Any]) -> int:
    return sabacc_round_tax_detail(hand)["tax"]


def sabacc_round_tax_detail(hand: dict[str, Any]) -> dict[str, Any]:
    values = sabacc_values(hand)
    if values["sand"] == values["blood"]:
        value = max(1, values["sand"])
        return {"tax": value, "reason": f"Пара {values['sand']}/{values['blood']}: налог {value}"}
    diff = abs(values["sand"] - values["blood"])
    tax = diff + 2
    return {"tax": tax, "reason": f"Нет пары: разница {diff} + штраф 2"}


def sabacc_new_shift_tokens() -> dict[str, bool]:
    return {
        "freeDraw": False,
        "taxOpponent": False,
        "refundChip": False,
        "shieldTax": False,
        "peekTop": False,
        "rerollImpostor": False,
    }


def resolve_sabacc_pending_choice(session: dict[str, Any], hand: dict[str, Any], pending: dict[str, Any], take_new: bool) -> None:
    suit = pending["suit"]
    source = pending.get("source", "deck")
    card = pending["card"]
    discards = session.setdefault("sabaccDiscards", {})
    if take_new:
        discards[suit] = hand[suit]
        hand[suit] = card
    elif source == "deck":
        discards[suit] = card


def sabacc_compare(first_hand: dict[str, Any], second_hand: dict[str, Any]) -> int:
    first_score = sabacc_score(first_hand)
    second_score = sabacc_score(second_hand)
    if first_score != second_score:
        return -1 if first_score < second_score else 1

    first_total = sabacc_total(first_hand)
    second_total = sabacc_total(second_hand)
    if first_total != second_total:
        return -1 if first_total < second_total else 1

    return 0


def sabacc_ai_choose_suit(hand: dict[str, Any]) -> str | None:
    current = sabacc_score(hand)
    best_suit: str | None = None
    best_score = current
    for suit in ("sand", "blood"):
        for value in range(1, 7):
            simulated = {"sand": dict(hand["sand"]), "blood": dict(hand["blood"])}
            simulated[suit] = {"suit": suit, "value": value}
            score = sabacc_score(simulated)
            if score < best_score:
                best_score = score
                best_suit = suit
    return best_suit
