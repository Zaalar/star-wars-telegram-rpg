from app.sabacc_rules import sabacc_ai_choose_suit, sabacc_compare, sabacc_new_shift_tokens, sabacc_round_tax, sabacc_round_tax_detail, sabacc_score, sabacc_total, sabacc_values


def test_sabacc_values_resolves_sylop_to_opposite_card() -> None:
    hand = {
        "sand": {"suit": "sand", "value": 0, "special": "sylop"},
        "blood": {"suit": "blood", "value": 5},
    }

    values = sabacc_values(hand)

    assert values == {"sand": 5, "blood": 5}
    assert sabacc_score(hand) == 0
    assert sabacc_total(hand) == 10


def test_sabacc_values_uses_impostor_resolved_value() -> None:
    hand = {
        "sand": {"suit": "sand", "value": 0, "special": "impostor", "dice": [2, 6], "resolvedValue": 6},
        "blood": {"suit": "blood", "value": 2},
    }

    values = sabacc_values(hand)

    assert values == {"sand": 6, "blood": 2}
    assert sabacc_score(hand) == 4
    assert sabacc_total(hand) == 8


def test_sabacc_compare_uses_lower_total_as_tie_breaker() -> None:
    player_hand = {
        "sand": {"suit": "sand", "value": 1},
        "blood": {"suit": "blood", "value": 1},
    }
    opponent_hand = {
        "sand": {"suit": "sand", "value": 2},
        "blood": {"suit": "blood", "value": 2},
    }

    assert sabacc_score(player_hand) == 0
    assert sabacc_score(opponent_hand) == 0
    assert sabacc_compare(player_hand, opponent_hand) == -1
    assert sabacc_compare(opponent_hand, player_hand) == 1


def test_sabacc_round_tax_for_pair_uses_pair_value() -> None:
    hand = {
        "sand": {"suit": "sand", "value": 4},
        "blood": {"suit": "blood", "value": 4},
    }

    assert sabacc_round_tax(hand) == 4
    assert sabacc_round_tax_detail(hand) == {"tax": 4, "reason": "Пара 4/4: налог 4"}


def test_sabacc_round_tax_adds_penalty_for_non_pair() -> None:
    hand = {
        "sand": {"suit": "sand", "value": 2},
        "blood": {"suit": "blood", "value": 5},
    }

    assert sabacc_round_tax(hand) == 5
    assert sabacc_round_tax_detail(hand) == {"tax": 5, "reason": "Нет пары: разница 3 + штраф 2"}


def test_sabacc_new_shift_tokens_are_match_scoped_full_set() -> None:
    tokens = sabacc_new_shift_tokens()

    assert tokens == {
        "freeDraw": False,
        "taxOpponent": False,
        "refundChip": False,
        "shieldTax": False,
        "peekTop": False,
        "rerollImpostor": False,
    }


def test_sabacc_ai_replaces_first_card_that_can_improve_difference() -> None:
    hand = {
        "sand": {"suit": "sand", "value": 6},
        "blood": {"suit": "blood", "value": 1},
    }

    suit = sabacc_ai_choose_suit(hand)

    assert suit == "sand"


def test_sabacc_ai_stands_when_hand_cannot_be_improved() -> None:
    hand = {
        "sand": {"suit": "sand", "value": 3},
        "blood": {"suit": "blood", "value": 3},
    }

    suit = sabacc_ai_choose_suit(hand)

    assert suit is None
