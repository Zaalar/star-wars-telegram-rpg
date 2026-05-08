# Sound Generation Batch Plan

Цель: сгенерировать оригинальные звуки с атмосферой KOTOR/SWTOR / Old Republic sci-fi RPG, без прямого копирования аудио из игр.

## Общие Настройки

Используй `kimi/sound-prompts.md` как основной список промптов.

Рекомендуемые генераторы:

- ElevenLabs Sound Effects: лучший вариант для коротких UI/SFX.
- Stable Audio: хороший вариант для ambience loops и длинных эффектов.
- Suno/Udio: использовать осторожно, только с пометкой `[SFX]`, чтобы не уходило в музыку.

Общие требования:

- Формат: `.ogg` если доступно, иначе `.mp3`.
- UI sounds: mono, 44.1 kHz, короткие, сухие, без длинного хвоста.
- Card/game sounds: stereo или mono, 44.1 kHz, лёгкий sci-fi tail допустим.
- Ambience: stereo, loopable, 30-60 seconds.
- Не использовать прямые samples из KOTOR/SWTOR/Star Wars.
- Итоговые имена файлов должны совпадать с `audio-manifest.json`.

Куда класть файлы:

```text
frontend/public/audio/sfx/*.ogg
frontend/public/audio/sfx/*.mp3
frontend/public/audio/ambience/*.ogg
frontend/public/audio/ambience/*.mp3
```

После добавления файлов обнови страницу игры через `Ctrl+F5`.

## Batch 1 - Минимальный Звуковой Скелет

Сначала сгенерируй эти 12 файлов. Их хватит, чтобы игра уже ощущалась живой:

```text
ui_click.ogg
ui_back.ogg
ui_open_modal.ogg
ui_error.ogg
ui_success.ogg
cantina_enter.ogg
cantina_match_found.ogg
pazaak_card_draw.ogg
pazaak_card_place.ogg
sabacc_draw_sand.ogg
sabacc_draw_blood.ogg
sabacc_stand.ogg
```

Проверка:

- клики слышны при переходах;
- ошибка звучит при failed action;
- Pazaak/Sabacc звучат при действиях;
- громкость не раздражает на телефоне.

## Batch 2 - Pazaak

```text
pazaak_side_card.ogg
pazaak_bust_warning.ogg
pazaak_stand.ogg
pazaak_round_win.ogg
pazaak_round_loss.ogg
pazaak_match_win.ogg
pazaak_match_loss.ogg
pazaak_deck_add.ogg
pazaak_deck_remove.ogg
pazaak_deck_save.ogg
```

Тональность:

- Pazaak должен звучать как сухой карточный терминал в кантине.
- Карты: короткий slide/tap.
- Победы: не фанфары, а короткие RPG-terminal stingers.

## Batch 3 - Sabacc

```text
sabacc_card_reveal.ogg
sabacc_chip_move.ogg
sabacc_shift_token_select.ogg
sabacc_shift_token_use.ogg
sabacc_shift_token_disabled.ogg
sabacc_dice_roll.ogg
sabacc_impostor_reveal.ogg
sabacc_sylop_effect.ogg
sabacc_round_win.ogg
sabacc_round_loss.ogg
sabacc_match_win.ogg
sabacc_match_loss.ogg
```

Тональность:

- Sabacc должен звучать чуть богаче и напряжённее, чем Pazaak.
- Shift Tokens: серебряный, механический, редкий звук.
- Impostor: короткий драматичный reveal.
- Sylop: мягкий мистический shimmer, но без магической фэнтези-нотки.

## Batch 4 - RPG/UI Остальное

```text
ui_close_modal.ogg
ui_locked.ogg
ui_tab_switch.ogg
ui_timer_tick.ogg
ui_timer_low.ogg
cantina_lobby_select.ogg
cantina_bet_change.ogg
credits_gain.ogg
job_complete.ogg
shop_buy.ogg
item_equip.ogg
travel_launch.ogg
travel_arrive.ogg
chat_message.ogg
```

## Batch 5 - Ambience

```text
cantina_ambience_loop.ogg
```

Требования:

- 45 секунд.
- Seamless loop.
- Distant alien cantina crowd, low machinery hum, glasses/chips.
- No melody.
- No recognizable Star Wars cantina music.
- Low volume, не мешает UI.

## Рекомендуемый Рабочий Процесс

1. Сгенерируй Batch 1.
2. Положи файлы в `frontend/public/audio/sfx`.
3. Открой игру и проверь громкость.
4. Если звук слишком громкий, лучше перегенерировать или нормализовать файл, а не сильно править код.
5. После Batch 1 переходи к Pazaak/Sabacc.

## Быстрая Нормализация Через Audacity

Если звук слишком громкий/тихий:

1. Открыть файл в Audacity.
2. Effect -> Loudness Normalization.
3. Для UI: около `-18 LUFS`.
4. Для game SFX: около `-16 LUFS`.
5. Для ambience: около `-28 LUFS`.
6. Export as OGG/MP3 с тем же именем.

