from app.pazaak_rules import (
    normalize_pazaak_side_deck,
    pazaak_label,
    apply_pazaak_side_card,
    sum_cards,
)


def test_normalize_pazaak_side_deck_filters_invalid_cards_and_limits_to_ten() -> None:
    source_deck = [-6, -5, -4, -3, -2, -1, 1, 2, 3, 4, 5, 999, 400]

    normalized = normalize_pazaak_side_deck(source_deck)

    assert normalized == [-6, -5, -4, -3, -2, -1, 1, 2, 3, 4]


def test_sum_cards_counts_double_card_as_last_numeric_value() -> None:
    cards = [2, 9, 400]

    score = sum_cards(cards)

    assert score == 20


def test_sum_cards_ignores_flip_cards_after_they_are_played() -> None:
    cards = [5, 204, 6, 306]

    score = sum_cards(cards)

    assert score == 11


def test_apply_plus_minus_card_uses_explicit_plus_sign() -> None:
    cards = [9, 7]

    played_card = apply_pazaak_side_card(cards, 103, "plus")

    assert played_card == 3
    assert cards == [9, 7, 3]
    assert sum_cards(cards) == 19


def test_apply_plus_minus_card_uses_explicit_minus_sign() -> None:
    cards = [10, 9]

    played_card = apply_pazaak_side_card(cards, 103, "minus")

    assert played_card == -3
    assert cards == [10, 9, -3]
    assert sum_cards(cards) == 16


def test_apply_plus_minus_card_legacy_fallback_avoids_bust() -> None:
    cards = [10, 9]

    played_card = apply_pazaak_side_card(cards, 103)

    assert played_card == -3
    assert cards == [10, 9, -3]
    assert sum_cards(cards) == 16


def test_apply_two_four_flip_card_changes_matching_numeric_signs_once() -> None:
    cards = [2, -4, 3, 6]

    played_card = apply_pazaak_side_card(cards, 204)

    assert played_card == 204
    assert cards == [-2, 4, 3, 6, 204]
    assert sum_cards(cards) == 11


def test_apply_three_six_flip_card_changes_matching_numeric_signs_once() -> None:
    cards = [2, -3, 4, 6]

    played_card = apply_pazaak_side_card(cards, 306)

    assert played_card == 306
    assert cards == [2, 3, 4, -6, 306]
    assert sum_cards(cards) == 3


def test_pazaak_label_renders_side_and_special_cards() -> None:
    labels = [pazaak_label(card) for card in [-3, 4, 103, 204, 306, 400]]

    assert labels == ["-3", "+4", "+/-3", "2&4", "3&6", "D"]
