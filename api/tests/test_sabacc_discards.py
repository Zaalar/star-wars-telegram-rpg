from app.sabacc_rules import resolve_sabacc_pending_choice


def test_closed_deck_keep_draw_places_new_card_on_discard() -> None:
    session = {
        "sabaccPlayerStock": 2,
        "sabaccStockPot": 0,
        "sabaccDiscards": {"sand": {"suit": "sand", "value": 4}, "blood": {"suit": "blood", "value": 5}},
    }
    hand = {
        "sand": {"suit": "sand", "value": 1},
        "blood": {"suit": "blood", "value": 6},
    }
    pending = {"suit": "sand", "source": "deck", "card": {"suit": "sand", "value": 3}}

    resolve_sabacc_pending_choice(session, hand, pending, False)

    assert hand["sand"] == {"suit": "sand", "value": 1}
    assert session["sabaccDiscards"]["sand"] == {"suit": "sand", "value": 3}


def test_take_draw_places_replaced_card_on_discard() -> None:
    session = {
        "sabaccDiscards": {"sand": {"suit": "sand", "value": 4}, "blood": {"suit": "blood", "value": 5}},
    }
    hand = {
        "sand": {"suit": "sand", "value": 1},
        "blood": {"suit": "blood", "value": 6},
    }
    pending = {"suit": "sand", "source": "discard", "card": {"suit": "sand", "value": 4}}

    resolve_sabacc_pending_choice(session, hand, pending, True)

    assert hand["sand"] == {"suit": "sand", "value": 4}
    assert session["sabaccDiscards"]["sand"] == {"suit": "sand", "value": 1}


def test_keep_discard_draw_leaves_visible_card_in_place() -> None:
    session = {
        "sabaccDiscards": {"sand": {"suit": "sand", "value": 4}, "blood": {"suit": "blood", "value": 5}},
    }
    hand = {
        "sand": {"suit": "sand", "value": 1},
        "blood": {"suit": "blood", "value": 6},
    }
    pending = {"suit": "sand", "source": "discard", "card": {"suit": "sand", "value": 4}}

    resolve_sabacc_pending_choice(session, hand, pending, False)

    assert hand["sand"] == {"suit": "sand", "value": 1}
    assert session["sabaccDiscards"]["sand"] == {"suit": "sand", "value": 4}
