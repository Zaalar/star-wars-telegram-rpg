import random


PAZAAK_DEFAULT_SIDE_DECK = [-6, -5, -4, -3, -2, -1, 1, 2, 3, 4, 5, 6]
PAZAAK_ALLOWED_SIDE_CARDS = {
    *PAZAAK_DEFAULT_SIDE_DECK,
    101, 102, 103, 104, 105, 106,
    204, 306, 400,
}


def pazaak_card() -> int:
    return random.randint(1, 10)


def normalize_pazaak_side_deck(deck: list[int] | None) -> list[int]:
    if not deck:
        return PAZAAK_DEFAULT_SIDE_DECK
    normalized = [int(card) for card in deck if int(card) in PAZAAK_ALLOWED_SIDE_CARDS]
    return normalized[:10] or PAZAAK_DEFAULT_SIDE_DECK


def pazaak_side_hand(deck: list[int] | None = None) -> list[int]:
    side_deck = normalize_pazaak_side_deck(deck)
    if len(side_deck) <= 4:
        return [*side_deck]
    return random.sample(side_deck, 4)


def pazaak_label(card: int) -> str:
    if 101 <= card <= 106:
        return f"+/-{card - 100}"
    if card == 204:
        return "2&4"
    if card == 306:
        return "3&6"
    if card == 400:
        return "D"
    return f"+{card}" if card > 0 else str(card)


def sum_cards(cards: list[int]) -> int:
    total = 0
    last_numeric = 0
    for card in cards:
        if card == 400:
            total += last_numeric
            continue
        if card > 100:
            continue
        total += card
        last_numeric = card
    return total


def resolve_pazaak_plus_minus(card: int, cards: list[int]) -> int:
    value = card - 100
    current = sum_cards(cards)
    plus_score = current + value
    minus_score = current - value
    if plus_score <= 20 and abs(20 - plus_score) <= abs(20 - minus_score):
        return value
    return -value


def apply_pazaak_flip_card(cards: list[int], card: int) -> None:
    targets = {2, 4} if card == 204 else {3, 6}
    for index, value in enumerate(cards):
        if value <= 100 and abs(value) in targets:
            cards[index] = -value


def apply_pazaak_side_card(cards: list[int], card: int, sign: str | None = None) -> int:
    if 101 <= card <= 106:
        if sign == "plus":
            resolved = card - 100
        elif sign == "minus":
            resolved = -(card - 100)
        else:
            resolved = resolve_pazaak_plus_minus(card, cards)
        cards.append(resolved)
        return resolved
    if card in (204, 306):
        apply_pazaak_flip_card(cards, card)
        cards.append(card)
        return card
    cards.append(card)
    return card
