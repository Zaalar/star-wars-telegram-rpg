import asyncio
import json
import os
import random
from datetime import datetime, timezone
from typing import Any, Literal

import asyncpg
import socketio
from app.energy_rules import DEFAULT_MAX_ENERGY, recovered_energy_state
from app.jobs_travel_rules import effective_job_risk, job_risk_credit_penalty, job_skill_key, job_skill_label, travel_effective_risk
from app.pazaak_rules import apply_pazaak_side_card, pazaak_card, pazaak_label, pazaak_side_hand, sum_cards
from app.sabacc_rules import resolve_sabacc_pending_choice, sabacc_ai_choose_suit, sabacc_card, sabacc_compare, sabacc_new_shift_tokens, sabacc_round_tax, sabacc_round_tax_detail, sabacc_score, sabacc_total, sabacc_values
from fastapi import Depends, FastAPI, Header, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field


DATABASE_URL = os.getenv("DATABASE_URL", "postgres://starwars:starwars@localhost:5432/starwars_rpg")
DEV_AUTH_ENABLED = os.getenv("DEV_AUTH_ENABLED", "true").lower() == "true"

STARTING_STAT_POINTS = 20
MIN_STARTING_STAT = 1
MAX_STARTING_STAT = 15
STARTING_CREDITS = 250
STARTING_LEVEL = 7
BASE_MAX_ENERGY = DEFAULT_MAX_ENERGY
BASE_HP = 80
HP_PER_ENDURANCE = 10
EXP_PER_LEVEL = 1000
STARTING_EXP = (STARTING_LEVEL - 1) * EXP_PER_LEVEL
JOB_LUCKY_BONUS_CHANCE_PER_LUCK = 2
JOB_LUCKY_BONUS_MAX_CHANCE = 30
JOB_LUCKY_BONUS_MIN = 10
JOB_LUCKY_BONUS_MAX = 35
PVP_MAX_ROUNDS = 12
PVP_STEAL_PERCENT = 0.1
PVP_STEAL_MIN = 20
PVP_STEAL_MAX = 75


app = FastAPI(title="Star Wars RPG API")
sio = socketio.AsyncServer(async_mode="asgi", cors_allowed_origins="*")
socket_character_ids: dict[str, int] = {}
character_socket_counts: dict[int, int] = {}
disconnect_surrender_tasks: dict[int, asyncio.Task[Any]] = {}
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
async def startup() -> None:
    async def init_connection(conn: asyncpg.Connection) -> None:
        await conn.set_type_codec("json", encoder=json.dumps, decoder=json.loads, schema="pg_catalog")
        await conn.set_type_codec("jsonb", encoder=json.dumps, decoder=json.loads, schema="pg_catalog")

    app.state.pool = await asyncpg.create_pool(DATABASE_URL, min_size=1, max_size=10, init=init_connection)


@app.on_event("shutdown")
async def shutdown() -> None:
    await app.state.pool.close()


def row_to_dict(row: asyncpg.Record | None) -> dict[str, Any] | None:
    return dict(row) if row else None


async def fetchrow(query: str, *args: Any) -> dict[str, Any] | None:
    async with app.state.pool.acquire() as conn:
        return row_to_dict(await conn.fetchrow(query, *args))


async def fetch(query: str, *args: Any) -> list[dict[str, Any]]:
    async with app.state.pool.acquire() as conn:
        return [dict(row) for row in await conn.fetch(query, *args)]


async def execute(query: str, *args: Any) -> str:
    async with app.state.pool.acquire() as conn:
        return await conn.execute(query, *args)


def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def max_hp_from_endurance(endurance: int) -> int:
    return BASE_HP + endurance * HP_PER_ENDURANCE


def level_from_exp(exp: int) -> int:
    return max(1, 1 + exp // EXP_PER_LEVEL)


def clamp(value: int, minimum: int, maximum: int) -> int:
    return max(minimum, min(maximum, value))


def pvp_stolen_credits(defender_credits: int) -> int:
    if defender_credits <= 0:
        return 0
    scaled = int(defender_credits * PVP_STEAL_PERCENT)
    return min(defender_credits, clamp(scaled, PVP_STEAL_MIN, PVP_STEAL_MAX))


def normalize_bonuses(raw: Any) -> dict[str, int]:
    if not isinstance(raw, dict):
        return {}
    allowed = {"attack", "armor", "strength", "endurance", "luck", "agility", "hp", "energy"}
    return {key: int(value) for key, value in raw.items() if key in allowed and isinstance(value, (int, float))}


def travel_hp_loss(character: dict[str, Any]) -> int:
    endurance = int(character.get("endurance") or 0)
    return clamp(random.randint(7, 20) - endurance // 3, 1, 20)


def character_response(character: dict[str, Any] | None) -> dict[str, Any] | None:
    if not character:
        return None
    return {
        "id": int(character["id"]),
        "userId": int(character["user_id"]),
        "planetId": int(character["planet_id"]),
        "name": character["name"],
        "level": character["level"],
        "exp": character["exp"],
        "energy": character["energy"],
        "maxEnergy": character["max_energy"],
        "hp": character["hp"],
        "maxHp": character["max_hp"],
        "credits": character["credits"],
        "premiumCurrency": character["premium_currency"],
        "alignment": character["alignment"],
        "strength": character["strength"],
        "endurance": character["endurance"],
        "luck": character["luck"],
        "agility": character["agility"],
    }


def planet_response(planet: dict[str, Any]) -> dict[str, Any]:
    return {
        "id": int(planet["id"]),
        "slug": planet["slug"],
        "name": planet["name"],
        "unlockLevel": planet["unlock_level"],
        "travelCost": planet["travel_cost"],
        "travelRiskChance": planet["travel_risk_chance"],
        "economyModifiers": planet["economy_modifiers"] or {},
    }


def job_response(job: dict[str, Any]) -> dict[str, Any]:
    return {
        "id": int(job["id"]),
        "planetId": int(job["planet_id"]),
        "name": job["name"],
        "description": job["description"],
        "energyCost": job["energy_cost"],
        "rewardMin": job["reward_min"],
        "rewardMax": job["reward_max"],
        "expReward": job["exp_reward"],
        "riskChance": job["risk_chance"],
        "hpRiskLoss": job["hp_risk_loss"],
        "alignmentDelta": job["alignment_delta"],
    }


def job_response_for_character(job: dict[str, Any], character: dict[str, Any]) -> dict[str, Any]:
    response = job_response(job)
    skill_key = job_skill_key(job)
    response.update(
        {
            "effectiveRiskChance": effective_job_risk(job, character),
            "skill": skill_key,
            "skillLabel": job_skill_label(skill_key),
        }
    )
    return response


def travel_route_response(planet: dict[str, Any], character: dict[str, Any]) -> dict[str, Any]:
    locked_reason = None
    if int(planet["id"]) == int(character["planet_id"]):
        locked_reason = "current"
    elif character["level"] < planet["unlock_level"]:
        locked_reason = "level"
    elif character["credits"] < planet["travel_cost"]:
        locked_reason = "credits"

    return {
        **planet_response(planet),
        "isCurrent": int(planet["id"]) == int(character["planet_id"]),
        "canTravel": locked_reason is None,
        "lockedReason": locked_reason,
        "effectiveRiskChance": travel_effective_risk(planet, character),
    }


def item_response(item: dict[str, Any]) -> dict[str, Any]:
    return {
        "id": int(item["id"]),
        "planetId": None if item.get("planet_id") is None else int(item["planet_id"]),
        "name": item["name"],
        "type": item["type"],
        "price": item["price"],
        "statBonuses": item["stat_bonuses"] or {},
    }


def inventory_response(item: dict[str, Any]) -> dict[str, Any]:
    response = item_response(item)
    response.update(
        {
            "inventoryId": int(item.get("inventory_id") or item["id"]),
            "quantity": int(item.get("quantity") or 1),
            "isEquipped": bool(item["is_equipped"]),
            "equippedSlot": item.get("equipped_slot"),
        }
    )
    return response


def chat_response(message: dict[str, Any] | None) -> dict[str, Any] | None:
    if not message:
        return None
    created_at = message["created_at"]
    return {
        "id": int(message["id"]),
        "planetId": int(message["planet_id"]),
        "characterId": int(message["character_id"]),
        "characterName": message.get("character_name"),
        "message": message["message"],
        "createdAt": created_at.isoformat() if hasattr(created_at, "isoformat") else created_at,
    }


async def authenticate(
    x_dev_telegram_id: str | None = Header(default=None),
    x_telegram_init_data: str | None = Header(default=None),
) -> dict[str, Any]:
    telegram_id = x_dev_telegram_id if DEV_AUTH_ENABLED and x_dev_telegram_id else None
    username = "dev"
    if not telegram_id and x_telegram_init_data:
        # Minimal placeholder for Telegram Mini App separation. Production should validate initData hash.
        telegram_id = x_telegram_init_data
        username = None
    if not telegram_id:
        raise HTTPException(status_code=401, detail="Telegram auth required")

    user = await fetchrow(
        """
        insert into users (telegram_id, username)
        values ($1, $2)
        on conflict (telegram_id) do update set username = coalesce(excluded.username, users.username)
        returning *
        """,
        telegram_id,
        username,
    )
    return {"id": int(user["id"]), "telegramId": user["telegram_id"], "username": user["username"]}


async def get_character(user: dict[str, Any]) -> dict[str, Any] | None:
    return await refresh_character_energy(await fetchrow("select * from characters where user_id = $1", user["id"]))


async def refresh_character_energy(character: dict[str, Any] | None) -> dict[str, Any] | None:
    if not character:
        return None
    updated_at = character.get("energy_updated_at")
    if not isinstance(updated_at, datetime):
        return character
    if updated_at.tzinfo is None:
        updated_at = updated_at.replace(tzinfo=timezone.utc)
    next_energy, next_updated_at = recovered_energy_state(
        int(character["energy"]),
        int(character["max_energy"]),
        updated_at,
        datetime.now(timezone.utc),
    )
    if next_energy == int(character["energy"]) and next_updated_at == updated_at:
        return character
    refreshed = await fetchrow(
        "update characters set energy = $2, energy_updated_at = $3 where id = $1 returning *",
        character["id"],
        next_energy,
        next_updated_at,
    )
    return refreshed or character


async def require_character(user: dict[str, Any]) -> dict[str, Any]:
    character = await get_character(user)
    if not character:
        raise HTTPException(status_code=404, detail="Персонаж ещё не создан")
    return character


async def apply_credit_delta(character_id: int, delta: int) -> dict[str, Any]:
    result = await fetchrow("update characters set credits = credits + $2 where id = $1 returning *", character_id, delta)
    if not result:
        raise HTTPException(status_code=404, detail="Персонаж не найден")
    return result


class CreateCharacterDto(BaseModel):
    name: str = Field(min_length=2, max_length=32)
    planetId: int = Field(ge=1)
    strength: int = Field(ge=1, le=15)
    endurance: int = Field(ge=1, le=15)
    luck: int = Field(ge=1, le=15)
    agility: int = Field(ge=1, le=15)


class JobDto(BaseModel):
    jobId: int = Field(ge=1)


class InventoryDto(BaseModel):
    itemId: int | None = Field(default=None, ge=1)
    inventoryId: int | None = Field(default=None, ge=1)


class TravelDto(BaseModel):
    planetId: int = Field(ge=1)


class AttackDto(BaseModel):
    defenderId: int = Field(ge=1)


class ChatDto(BaseModel):
    message: str = Field(min_length=1, max_length=500)


class PazaakDto(BaseModel):
    bet: int | None = Field(default=None, ge=0)
    action: Literal["start", "status", "stand", "endTurn", "draw", "playSide", "nextRound"] = "start"
    sideCardIndex: int | None = Field(default=None, ge=0)
    sideCardSign: Literal["plus", "minus"] | None = None
    opponentMode: Literal["npc", "player"] = "npc"
    sideDeck: list[int] | None = None
    lobbyIntent: Literal["create", "join"] = "join"


class SabaccDto(BaseModel):
    bet: int | None = Field(default=None, ge=0)
    action: Literal[
        "start",
        "status",
        "stand",
        "drawSand",
        "drawBlood",
        "drawSandDiscard",
        "drawBloodDiscard",
        "keepDraw",
        "takeDraw",
        "nextRound",
        "useShiftToken",
        "cheatSwap",
    ] = "start"
    shiftToken: Literal["freeDraw", "taxOpponent", "refundChip", "shieldTax", "peekTop", "rerollImpostor"] | None = None
    suit: Literal["sand", "blood"] | None = None
    opponentMode: Literal["npc", "player"] = "npc"
    lobbyIntent: Literal["create", "join"] = "join"


@app.get("/api/health")
async def health() -> dict[str, Any]:
    started = datetime.now(timezone.utc)
    async with app.state.pool.acquire() as conn:
        await conn.fetchval("select 1")
    latency = int((datetime.now(timezone.utc) - started).total_seconds() * 1000)
    return {"status": "ok", "database": "ok", "latencyMs": latency, "timestamp": now_iso()}


@app.get("/api")
async def api_index() -> dict[str, Any]:
    return {
        "name": "Star Wars RPG API",
        "framework": "FastAPI",
        "health": "/api/health",
        "docs": "/docs",
    }


@app.get("/api/auth/me")
async def auth_me(user: dict[str, Any] = Depends(authenticate)) -> dict[str, Any]:
    return {"user": user}


@app.get("/api/planets")
async def planets(_: dict[str, Any] = Depends(authenticate)) -> list[dict[str, Any]]:
    rows = await fetch("select * from planets order by unlock_level, id")
    return [planet_response(row) for row in rows]


@app.get("/api/characters/me")
async def character_me(user: dict[str, Any] = Depends(authenticate)) -> dict[str, Any] | None:
    return character_response(await get_character(user))


@app.post("/api/characters")
async def create_character(dto: CreateCharacterDto, user: dict[str, Any] = Depends(authenticate)) -> dict[str, Any]:
    stats = [dto.strength, dto.endurance, dto.luck, dto.agility]
    if sum(stats) != STARTING_STAT_POINTS:
        raise HTTPException(status_code=400, detail=f"Сумма стартовых характеристик должна быть {STARTING_STAT_POINTS}")
    existing = await get_character(user)
    if existing:
        raise HTTPException(status_code=400, detail="Для одного Telegram-аккаунта разрешён только один персонаж")
    planet = await fetchrow("select id from planets where id = $1", dto.planetId)
    if not planet:
        raise HTTPException(status_code=404, detail="Стартовая планета не найдена")
    max_hp = max_hp_from_endurance(dto.endurance)
    row = await fetchrow(
        """
        insert into characters (
          user_id, name, planet_id, strength, endurance, luck, agility,
          max_hp, hp, max_energy, energy, credits, level, exp
        )
        values ($1,$2,$3,$4,$5,$6,$7,$8,$8,$9,$9,$10,$11,$12)
        returning *
        """,
        user["id"],
        dto.name.strip(),
        dto.planetId,
        dto.strength,
        dto.endurance,
        dto.luck,
        dto.agility,
        max_hp,
        BASE_MAX_ENERGY,
        STARTING_CREDITS,
        STARTING_LEVEL,
        STARTING_EXP,
    )
    return character_response(row)


@app.get("/api/jobs")
async def jobs(user: dict[str, Any] = Depends(authenticate)) -> list[dict[str, Any]]:
    character = await require_character(user)
    rows = await fetch("select * from jobs where planet_id = $1 order by energy_cost, id", character["planet_id"])
    return [job_response_for_character(row, character) for row in rows]


@app.post("/api/jobs/execute")
async def execute_job(dto: JobDto, user: dict[str, Any] = Depends(authenticate)) -> dict[str, Any]:
    character = await require_character(user)
    job = await fetchrow("select * from jobs where id = $1 and planet_id = $2", dto.jobId, character["planet_id"])
    if not job:
        raise HTTPException(status_code=404, detail="Работа не найдена на текущей планете")
    if character["energy"] < job["energy_cost"]:
        raise HTTPException(status_code=400, detail="Недостаточно энергии")

    reward = random.randint(job["reward_min"], job["reward_max"])
    lucky_chance = min(JOB_LUCKY_BONUS_MAX_CHANCE, character["luck"] * JOB_LUCKY_BONUS_CHANCE_PER_LUCK)
    lucky_bonus = random.randint(JOB_LUCKY_BONUS_MIN, JOB_LUCKY_BONUS_MAX) if random.randint(1, 100) <= lucky_chance else 0
    effective_risk = effective_job_risk(job, character)
    risk_happened = random.randint(1, 100) <= effective_risk
    hp_loss = job["hp_risk_loss"] if risk_happened else 0
    gross_credits = reward + lucky_bonus
    credit_penalty = job_risk_credit_penalty(gross_credits, character) if risk_happened else 0
    final_credits = max(0, gross_credits - credit_penalty)
    skill_key = job_skill_key(job)
    risk_narrative = (
        f"Осложнение на задании. {job_skill_label(skill_key)} и стойкость снизили риск до {effective_risk}%."
        if risk_happened
        else f"Задание прошло штатно. Рабочий риск после навыков: {effective_risk}%."
    )

    updated = await fetchrow(
        """
        update characters
        set energy = greatest(0, energy - $2),
            credits = credits + $3,
            exp = exp + $4,
            level = greatest(level, 1 + floor((exp + $4) / $7)::int),
            alignment = alignment + $5,
            hp = greatest(0, hp - $6),
            energy_updated_at = now()
        where id = $1
        returning *
        """,
        character["id"],
        job["energy_cost"],
        final_credits,
        job["exp_reward"],
        job["alignment_delta"],
        hp_loss,
        EXP_PER_LEVEL,
    )
    return {
        "job": job_response_for_character(job, character),
        "rewards": {
            "credits": final_credits,
            "baseCredits": reward,
            "exp": job["exp_reward"],
            "alignment": job["alignment_delta"],
            "luckyBonus": lucky_bonus,
            "riskPenalty": credit_penalty,
        },
        "risk": {
            "happened": risk_happened,
            "hpLoss": hp_loss,
            "effectiveChance": effective_risk,
            "mitigatedBy": job_skill_label(skill_key),
            "narrative": risk_narrative,
        },
        "character": character_response(updated),
    }


@app.get("/api/shop/items")
async def shop_items(user: dict[str, Any] = Depends(authenticate)) -> list[dict[str, Any]]:
    character = await require_character(user)
    rows = await fetch(
        "select * from items where planet_id is null or planet_id = $1 order by price, id",
        character["planet_id"],
    )
    return [item_response(row) for row in rows]


@app.get("/api/inventory")
async def inventory(user: dict[str, Any] = Depends(authenticate)) -> list[dict[str, Any]]:
    character = await require_character(user)
    rows = await fetch(
        """
        select items.*, inventory.id as inventory_id, inventory.quantity, inventory.is_equipped, inventory.equipped_slot
        from inventory
        join items on items.id = inventory.item_id
        where inventory.character_id = $1
        order by inventory.id desc
        """,
        character["id"],
    )
    return [inventory_response(row) for row in rows]


@app.post("/api/shop/buy")
async def buy_item(dto: InventoryDto, user: dict[str, Any] = Depends(authenticate)) -> dict[str, Any]:
    if not dto.itemId:
        raise HTTPException(status_code=400, detail="itemId обязателен")
    character = await require_character(user)
    item = await fetchrow("select * from items where id = $1 and (planet_id is null or planet_id = $2)", dto.itemId, character["planet_id"])
    if not item:
        raise HTTPException(status_code=404, detail="Предмет не найден")
    if character["credits"] < item["price"]:
        raise HTTPException(status_code=400, detail="Недостаточно кредитов")
    async with app.state.pool.acquire() as conn:
        async with conn.transaction():
            await conn.execute("update characters set credits = credits - $2 where id = $1", character["id"], item["price"])
            if item["type"] == "consumable":
                stack = await conn.fetchrow(
                    """
                    select inventory.id
                    from inventory
                    where character_id = $1
                      and item_id = $2
                      and is_equipped = false
                      and equipped_slot is null
                    order by id
                    limit 1
                    """,
                    character["id"],
                    item["id"],
                )
                if stack:
                    await conn.execute("update inventory set quantity = quantity + 1 where id = $1", stack["id"])
                else:
                    await conn.execute("insert into inventory (character_id, item_id, quantity) values ($1, $2, 1)", character["id"], item["id"])
            else:
                await conn.execute("insert into inventory (character_id, item_id, quantity) values ($1, $2, 1)", character["id"], item["id"])
    return {"item": item_response(item), "character": character_response(await get_character(user))}


@app.post("/api/inventory/equip")
async def equip_item(dto: InventoryDto, user: dict[str, Any] = Depends(authenticate)) -> dict[str, Any]:
    if not dto.inventoryId:
        raise HTTPException(status_code=400, detail="inventoryId обязателен")
    character = await require_character(user)
    item = await fetchrow(
        """
        select inventory.id as inventory_id, inventory.character_id, items.*
        from inventory join items on items.id = inventory.item_id
        where inventory.id = $1 and inventory.character_id = $2
        """,
        dto.inventoryId,
        character["id"],
    )
    if not item:
        raise HTTPException(status_code=404, detail="Предмет не найден в инвентаре")
    if item["type"] not in ("weapon", "armor"):
        raise HTTPException(status_code=400, detail="Этот предмет нельзя экипировать")
    slot = item["type"]
    await execute("update inventory set is_equipped = false, equipped_slot = null where character_id = $1 and equipped_slot = $2", character["id"], slot)
    await execute("update inventory set is_equipped = true, equipped_slot = $2 where id = $1", dto.inventoryId, slot)
    return {"character": character_response(await get_character(user))}


@app.post("/api/inventory/unequip")
async def unequip_item(dto: InventoryDto, user: dict[str, Any] = Depends(authenticate)) -> dict[str, Any]:
    if not dto.inventoryId:
        raise HTTPException(status_code=400, detail="inventoryId обязателен")
    character = await require_character(user)
    item = await fetchrow(
        """
        select inventory.id as inventory_id, inventory.character_id, inventory.is_equipped, inventory.equipped_slot, items.*
        from inventory join items on items.id = inventory.item_id
        where inventory.id = $1 and inventory.character_id = $2
        """,
        dto.inventoryId,
        character["id"],
    )
    if not item:
        raise HTTPException(status_code=404, detail="Предмет не найден в инвентаре")
    if item["type"] not in ("weapon", "armor"):
        raise HTTPException(status_code=400, detail="Этот предмет нельзя снимать как экипировку")
    if not item["is_equipped"]:
        raise HTTPException(status_code=400, detail="Предмет уже снят")
    await execute("update inventory set is_equipped = false, equipped_slot = null where id = $1", dto.inventoryId)
    return {"character": character_response(await get_character(user))}


@app.post("/api/inventory/use")
async def use_item(dto: InventoryDto, user: dict[str, Any] = Depends(authenticate)) -> dict[str, Any]:
    if not dto.inventoryId:
        raise HTTPException(status_code=400, detail="inventoryId обязателен")
    character = await require_character(user)
    item = await fetchrow(
        """
        select inventory.id as inventory_id, inventory.quantity, items.*
        from inventory join items on items.id = inventory.item_id
        where inventory.id = $1 and inventory.character_id = $2
        """,
        dto.inventoryId,
        character["id"],
    )
    if not item:
        raise HTTPException(status_code=404, detail="Предмет не найден в инвентаре")
    if item["type"] != "consumable":
        raise HTTPException(status_code=400, detail="Можно использовать только расходники")
    bonuses = normalize_bonuses(item["stat_bonuses"])
    hp = bonuses.get("hp", 0)
    energy = bonuses.get("energy", 0)
    if energy > 0 and hp <= 0 and character["energy"] >= character["max_energy"]:
        raise HTTPException(status_code=400, detail="Энергия уже полная")
    async with app.state.pool.acquire() as conn:
        async with conn.transaction():
            updated = await conn.fetchrow(
                """
                update characters
                set hp = least(max_hp, hp + $2),
                    energy = least(max_energy, energy + $3),
                    energy_updated_at = case when $3 > 0 then now() else energy_updated_at end
                where id = $1
                returning *
                """,
                character["id"],
                hp,
                energy,
            )
            if int(item["quantity"]) > 1:
                await conn.execute("update inventory set quantity = quantity - 1 where id = $1", dto.inventoryId)
            else:
                await conn.execute("delete from inventory where id = $1", dto.inventoryId)
    return character_response(dict(updated))


@app.post("/api/travel")
async def travel(dto: TravelDto, user: dict[str, Any] = Depends(authenticate)) -> dict[str, Any]:
    character = await require_character(user)
    planet = await fetchrow("select * from planets where id = $1", dto.planetId)
    if not planet:
        raise HTTPException(status_code=404, detail="Планета не найдена")
    if int(planet["id"]) == int(character["planet_id"]):
        raise HTTPException(status_code=400, detail="Персонаж уже находится на этой планете")
    if character["level"] < planet["unlock_level"]:
        raise HTTPException(status_code=400, detail="Недостаточный уровень для маршрута")
    if character["credits"] < planet["travel_cost"]:
        raise HTTPException(status_code=400, detail="Недостаточно кредитов для перелёта")
    effective_risk = travel_effective_risk(planet, character)
    risk = random.randint(1, 100) <= effective_risk
    hp_loss = travel_hp_loss(character) if risk else 0
    event = (
        "Маршрут осложнился: досмотр, пираты или отказ навигации потрепали экипаж."
        if risk
        else "Перелёт прошёл штатно, корабль вышел из гиперпространства по расписанию."
    )
    updated = await fetchrow(
        """
        update characters
        set planet_id = $2,
            credits = credits - $3,
            hp = greatest(0, hp - $4)
        where id = $1
        returning *
        """,
        character["id"],
        planet["id"],
        planet["travel_cost"],
        hp_loss,
    )
    return {
        "character": character_response(updated),
        "risk": {"happened": risk, "hpLoss": hp_loss, "effectiveChance": effective_risk, "event": event},
        "planet": travel_route_response(planet, updated),
    }


@app.get("/api/travel/routes")
async def travel_routes(user: dict[str, Any] = Depends(authenticate)) -> list[dict[str, Any]]:
    character = await require_character(user)
    rows = await fetch("select * from planets order by unlock_level, travel_cost, id")
    return [travel_route_response(row, character) for row in rows]


@app.get("/api/combat/targets")
async def combat_targets(user: dict[str, Any] = Depends(authenticate)) -> list[dict[str, Any]]:
    character = await require_character(user)
    rows = await fetch(
        """
        select id, name, level, credits, strength, endurance, luck, agility
        from characters
        where planet_id = $1 and id <> $2
        order by level desc, credits desc
        limit 20
        """,
        character["planet_id"],
        character["id"],
    )
    return [
        {
            "id": int(row["id"]),
            "name": row["name"],
            "level": row["level"],
            "credits": row["credits"],
            "strength": row["strength"],
            "endurance": row["endurance"],
            "luck": row["luck"],
            "agility": row["agility"],
        }
        for row in rows
    ]


@app.post("/api/combat/attack")
async def attack(dto: AttackDto, user: dict[str, Any] = Depends(authenticate)) -> dict[str, Any]:
    attacker = await require_character(user)
    defender = await fetchrow("select * from characters where id = $1 and planet_id = $2", dto.defenderId, attacker["planet_id"])
    if not defender or defender["id"] == attacker["id"]:
        raise HTTPException(status_code=404, detail="Цель не найдена")

    attacker_hp = attacker["hp"]
    defender_hp = defender["hp"]
    rounds: list[dict[str, Any]] = []
    for round_no in range(1, PVP_MAX_ROUNDS + 1):
        attack_roll = attacker["strength"] + random.randint(1, 10) + attacker["luck"] // 3
        defend_roll = defender["endurance"] + random.randint(1, 10)
        damage = max(1, attack_roll - defend_roll + 4)
        defender_hp = max(0, defender_hp - damage)
        rounds.append({"round": round_no, "actorId": attacker["id"], "targetId": defender["id"], "action": "strike", "damage": damage, "targetHp": defender_hp})
        if defender_hp <= 0:
            break
        counter_roll = defender["strength"] + random.randint(1, 8)
        armor_roll = attacker["endurance"] + random.randint(1, 8)
        counter_damage = max(1, counter_roll - armor_roll + 3)
        attacker_hp = max(0, attacker_hp - counter_damage)
        rounds.append({"round": round_no, "actorId": defender["id"], "targetId": attacker["id"], "action": "counter", "damage": counter_damage, "targetHp": attacker_hp})
        if attacker_hp <= 0:
            break

    winner_id = attacker["id"] if defender_hp <= 0 or attacker_hp >= defender_hp else defender["id"]
    stolen = pvp_stolen_credits(defender["credits"]) if winner_id == attacker["id"] else 0
    battle_log = {
        "attacker": {"id": attacker["id"], "name": attacker["name"]},
        "defender": {"id": defender["id"], "name": defender["name"]},
        "winnerId": winner_id,
        "rounds": rounds,
        "finalHp": {str(attacker["id"]): attacker_hp, str(defender["id"]): defender_hp},
    }
    async with app.state.pool.acquire() as conn:
        async with conn.transaction():
            if stolen:
                await conn.execute("update characters set credits = credits + $2 where id = $1", attacker["id"], stolen)
                await conn.execute("update characters set credits = greatest(0, credits - $2) where id = $1", defender["id"], stolen)
            row = await conn.fetchrow(
                "insert into combat_logs (attacker_id, defender_id, winner_id, stolen_credits, battle_log) values ($1,$2,$3,$4,$5) returning *",
                attacker["id"],
                defender["id"],
                winner_id,
                stolen,
                json.dumps(battle_log),
            )
    return battle_log_response(dict(row))


def battle_log_response(row: dict[str, Any]) -> dict[str, Any]:
    created_at = row["created_at"]
    battle_log = row["battle_log"]
    if isinstance(battle_log, str):
        battle_log = json.loads(battle_log)
    return {
        "id": int(row["id"]),
        "attackerId": int(row["attacker_id"]),
        "defenderId": int(row["defender_id"]),
        "winnerId": int(row["winner_id"]),
        "stolenCredits": row["stolen_credits"],
        "battleLog": battle_log,
        "createdAt": created_at.isoformat() if hasattr(created_at, "isoformat") else created_at,
    }


@app.get("/api/combat/logs")
async def combat_logs(user: dict[str, Any] = Depends(authenticate)) -> list[dict[str, Any]]:
    character = await require_character(user)
    rows = await fetch(
        """
        select * from combat_logs
        where attacker_id = $1 or defender_id = $1
        order by created_at desc
        limit 20
        """,
        character["id"],
    )
    return [battle_log_response(row) for row in rows]


@app.get("/api/chat/local")
async def chat_local(user: dict[str, Any] = Depends(authenticate)) -> list[dict[str, Any]]:
    character = await require_character(user)
    rows = await fetch(
        """
        select planet_chat_messages.*, characters.name as character_name
        from planet_chat_messages
        join characters on characters.id = planet_chat_messages.character_id
        where planet_chat_messages.planet_id = $1
        order by planet_chat_messages.created_at desc
        limit 50
        """,
        character["planet_id"],
    )
    return [chat_response(row) for row in reversed(rows)]


@app.post("/api/chat/local")
async def post_chat(dto: ChatDto, user: dict[str, Any] = Depends(authenticate)) -> dict[str, Any] | None:
    character = await require_character(user)
    row = await fetchrow(
        """
        insert into planet_chat_messages (planet_id, character_id, message)
        values ($1, $2, $3)
        returning *
        """,
        character["planet_id"],
        character["id"],
        dto.message.strip(),
    )
    row["character_name"] = character["name"]
    return chat_response(row)


pazaak_sessions: dict[str, dict[str, Any]] = {}
waiting_pazaak_sessions: dict[int, dict[str, Any]] = {}


def session_key(character_id: int, game: str) -> str:
    return f"{character_id}:{game}"


def pazaak_room(character_id: int) -> str:
    return f"pazaak:{character_id}"


def sabacc_room(character_id: int) -> str:
    return f"sabacc:{character_id}"


@sio.event
async def connect(sid: str, environ: dict[str, Any], auth: dict[str, Any] | None = None) -> None:
    return None


@sio.event
async def join_pazaak(sid: str, data: dict[str, Any]) -> None:
    character_id = int(data.get("characterId", 0) or 0)
    if character_id > 0:
        register_character_socket(sid, character_id)
        await sio.enter_room(sid, pazaak_room(character_id))


@sio.event
async def join_sabacc(sid: str, data: dict[str, Any]) -> None:
    character_id = int(data.get("characterId", 0) or 0)
    if character_id > 0:
        register_character_socket(sid, character_id)
        await sio.enter_room(sid, sabacc_room(character_id))


def register_character_socket(sid: str, character_id: int) -> None:
    previous_id = socket_character_ids.get(sid)
    if previous_id == character_id:
        return
    if previous_id is not None:
        character_socket_counts[previous_id] = max(0, character_socket_counts.get(previous_id, 1) - 1)
    socket_character_ids[sid] = character_id
    character_socket_counts[character_id] = character_socket_counts.get(character_id, 0) + 1
    pending = disconnect_surrender_tasks.pop(character_id, None)
    if pending and not pending.done():
        pending.cancel()


@sio.event
async def disconnect(sid: str) -> None:
    character_id = socket_character_ids.pop(sid, None)
    if character_id is None:
        return
    character_socket_counts[character_id] = max(0, character_socket_counts.get(character_id, 1) - 1)
    if character_socket_counts[character_id] > 0:
        return
    disconnect_surrender_tasks[character_id] = asyncio.create_task(surrender_after_disconnect(character_id))


async def surrender_after_disconnect(character_id: int) -> None:
    try:
        await asyncio.sleep(10)
    except asyncio.CancelledError:
        return
    if character_socket_counts.get(character_id, 0) > 0:
        return
    pazaak_session = pazaak_sessions.get(session_key(character_id, "pazaak"))
    if (
        pazaak_session
        and pazaak_session.get("status") == "active"
        and pazaak_session.get("pazaakOpponentMode") == "player"
        and not pazaak_session.get("pazaakWaitingForOpponent")
        and character_id in [int(value) for value in pazaak_session.get("pazaakPlayerIds", [])]
    ):
        await finish_pazaak_pvp_session(pazaak_session, forfeiter_id=character_id)
        await emit_pazaak_updates(pazaak_session)
    sabacc_session = sabacc_sessions.get(session_key(character_id, "sabacc"))
    if (
        sabacc_session
        and sabacc_session.get("status") == "active"
        and sabacc_session.get("sabaccOpponentMode") == "player"
        and not sabacc_session.get("sabaccWaitingForOpponent")
        and character_id in [int(value) for value in sabacc_session.get("sabaccPlayerIds", [])]
    ):
        await finish_sabacc_pvp_session(sabacc_session, forfeiter_id=character_id)
        await emit_sabacc_updates(sabacc_session)
    disconnect_surrender_tasks.pop(character_id, None)


async def emit_pazaak_updates(session: dict[str, Any]) -> None:
    if session.get("pazaakOpponentMode") != "player":
        return
    recipient_ids = [
        *session.get("pazaakPlayerIds", []),
        *session.get("pazaakSpectatorIds", []),
    ]
    for character_id in dict.fromkeys(int(value) for value in recipient_ids):
        character = await fetchrow("select * from characters where id = $1", int(character_id))
        await sio.emit("pazaak:update", pazaak_response(session, character), room=pazaak_room(int(character_id)))


async def emit_sabacc_updates(session: dict[str, Any]) -> None:
    if session.get("sabaccOpponentMode") != "player":
        return
    recipient_ids = [
        *session.get("sabaccPlayerIds", []),
        *session.get("sabaccSpectatorIds", []),
    ]
    for character_id in dict.fromkeys(int(value) for value in recipient_ids):
        character = await fetchrow("select * from characters where id = $1", int(character_id))
        await sio.emit("sabacc:update", sabacc_response(session, character), room=sabacc_room(int(character_id)))


def compare_to_twenty(player: int, npc: int) -> str:
    if player > 20 and npc > 20:
        return "draw"
    if player > 20:
        return "lose"
    if npc > 20:
        return "win"
    if player == npc:
        return "draw"
    return "win" if player > npc else "lose"


def pazaak_round_outcome(player_cards: list[int], npc_cards: list[int]) -> str:
    player_score = sum_cards(player_cards)
    npc_score = sum_cards(npc_cards)
    if len(player_cards) >= 9 and player_score <= 20 and len(npc_cards) >= 9 and npc_score <= 20:
        return "draw"
    if len(player_cards) >= 9 and player_score <= 20:
        return "win"
    if len(npc_cards) >= 9 and npc_score <= 20:
        return "lose"
    return compare_to_twenty(player_score, npc_score)


def require_pazaak_session(character_id: int) -> dict[str, Any]:
    session = pazaak_sessions.get(session_key(character_id, "pazaak"))
    if not session or session["status"] != "active":
        raise HTTPException(status_code=400, detail="Нет активной партии. Сначала начни новую раздачу.")
    return session


def active_pazaak_pvp_sessions() -> list[dict[str, Any]]:
    seen: set[int] = set()
    sessions: list[dict[str, Any]] = []
    for session in pazaak_sessions.values():
        if session.get("pazaakOpponentMode") != "player":
            continue
        marker = id(session)
        if marker in seen:
            continue
        seen.add(marker)
        sessions.append(session)
    return sessions


def pazaak_response(session: dict[str, Any], character: dict[str, Any] | None) -> dict[str, Any]:
    perspective_id = int(character["id"]) if character else None
    is_pvp = session.get("pazaakOpponentMode") == "player"
    player_ids = [int(player_id) for player_id in session.get("pazaakPlayerIds", [])]
    is_player_perspective = is_pvp and perspective_id in player_ids
    is_spectator = is_pvp and perspective_id is not None and perspective_id not in player_ids
    opponent_id = None
    if is_player_perspective and perspective_id is not None:
        opponent_id = next((pid for pid in player_ids if pid != perspective_id), None)
    elif is_spectator and player_ids:
        perspective_id = player_ids[0]
        opponent_id = player_ids[1] if len(player_ids) > 1 else None
    player_cards = session.get("pazaakHands", {}).get(str(perspective_id), []) if is_pvp and perspective_id else session["player"]
    npc_cards = session.get("pazaakHands", {}).get(str(opponent_id), []) if is_pvp and opponent_id else session["npc"]
    player_wins = session.get("pazaakWinsByCharacter", {}).get(str(perspective_id), 0) if is_pvp and perspective_id else session.get("pazaakRoundWins", {}).get("player", 0)
    npc_wins = session.get("pazaakWinsByCharacter", {}).get(str(opponent_id), 0) if is_pvp and opponent_id else session.get("pazaakRoundWins", {}).get("npc", 0)
    side_hand = session.get("pazaakSideHands", {}).get(str(perspective_id), []) if is_player_perspective and perspective_id else session.get("pazaakSideHand", [])
    played_side = session.get("pazaakPlayedSideHands", {}).get(str(perspective_id), []) if is_player_perspective and perspective_id else session.get("pazaakPlayedSideCards", [])
    opponent_side_count = len(session.get("pazaakSideHands", {}).get(str(opponent_id), [])) if is_pvp and opponent_id else len(session.get("pazaakNpcSideHand", []))
    outcome = session.get("outcome")
    if is_player_perspective and perspective_id and session["status"] == "finished":
        winner_id = session.get("pazaakWinnerId")
        if winner_id is not None:
            outcome = "win" if int(winner_id) == perspective_id else "lose"
        else:
            outcome = "win" if player_wins > npc_wins else "lose" if player_wins < npc_wins else "draw"
    credit_delta = session.get("pazaakCreditDeltaByCharacter", {}).get(str(perspective_id), session.get("creditDelta", 0)) if is_player_perspective and perspective_id else (0 if is_spectator else session.get("creditDelta", 0))
    pass_event = session.get("pazaakLastPassEvent")
    opponent_pass_event = None
    if is_player_perspective and perspective_id and pass_event and int(pass_event.get("actorId", 0)) != perspective_id:
        opponent_pass_event = pass_event
    return {
        "game": "pazaak",
        "bet": session["bet"],
        "status": session["status"],
        "player": player_cards,
        "npc": npc_cards,
        "playerScore": sum_cards(player_cards),
        "npcScore": sum_cards(npc_cards),
        "pazaakSideHand": side_hand,
        "pazaakNpcSideHandCount": opponent_side_count,
        "pazaakPlayedSideCards": played_side,
        "pazaakRound": session.get("pazaakRound", 1),
        "pazaakRoundWins": {"player": player_wins, "npc": npc_wins},
        "pazaakAwaitingBustSave": session.get("pazaakBustSaveByCharacter", {}).get(str(perspective_id), False) if is_player_perspective and perspective_id else session.get("pazaakAwaitingBustSave", False),
        "pazaakPlayerHasDrawn": session.get("pazaakHasDrawnByCharacter", {}).get(str(perspective_id), False) if is_player_perspective and perspective_id else session.get("pazaakPlayerHasDrawn", False),
        "pazaakPlayerStands": session.get("pazaakStandsByCharacter", {}).get(str(perspective_id), False) if is_player_perspective and perspective_id else session.get("pazaakPlayerStands", False),
        "pazaakNpcStands": session.get("pazaakStandsByCharacter", {}).get(str(opponent_id), False) if is_player_perspective and opponent_id else session.get("pazaakNpcStands", False),
        "pazaakPlayerPlayedSideThisTurn": session.get("pazaakPlayedSideThisTurnByCharacter", {}).get(str(perspective_id), False) if is_player_perspective and perspective_id else session.get("pazaakPlayerPlayedSideThisTurn", False),
        "pazaakRoundPending": session.get("pazaakRoundPending", False),
        "pazaakRoundReady": session.get("pazaakRoundReadyByCharacter", {}).get(str(perspective_id), False) if is_player_perspective and perspective_id else False,
        "pazaakOpponentMode": session.get("pazaakOpponentMode", "npc"),
        "pazaakWaitingForOpponent": session.get("pazaakWaitingForOpponent", False),
        "pazaakIsMyTurn": session.get("pazaakActiveCharacterId") == perspective_id if is_player_perspective and perspective_id else (False if is_spectator else True),
        "pazaakSpectator": is_spectator,
        "pazaakHostCharacterId": player_ids[0] if player_ids else None,
        "pazaakWinnerId": session.get("pazaakWinnerId"),
        "pazaakForfeiterId": session.get("pazaakForfeiterId"),
        "pazaakWinnerName": pazaak_pvp_label(session, int(session["pazaakWinnerId"])) if is_pvp and session.get("pazaakWinnerId") is not None else None,
        "pazaakForfeiterName": pazaak_pvp_label(session, int(session["pazaakForfeiterId"])) if is_pvp and session.get("pazaakForfeiterId") is not None else None,
        "pazaakOpponentPassEvent": opponent_pass_event,
        "outcome": outcome,
        "creditDelta": credit_delta,
        "log": session["log"],
        "character": character_response(character),
    }


def start_next_pazaak_round(session: dict[str, Any]) -> None:
    if session.get("pazaakOpponentMode") == "player":
        ids = [int(player_id) for player_id in session.get("pazaakPlayerIds", [])]
        session["pazaakRound"] = session.get("pazaakRound", 1) + 1
        session["pazaakHands"] = {str(player_id): [pazaak_card()] for player_id in ids}
        session["pazaakBustSaveByCharacter"] = {str(player_id): False for player_id in ids}
        session["pazaakHasDrawnByCharacter"] = {str(player_id): True for player_id in ids}
        session["pazaakStandsByCharacter"] = {str(player_id): False for player_id in ids}
        session["pazaakPlayedSideThisTurnByCharacter"] = {str(player_id): False for player_id in ids}
        session["pazaakRoundPending"] = False
        session["pazaakRoundReadyByCharacter"] = {str(player_id): False for player_id in ids}
        session["pazaakActiveCharacterId"] = ids[0] if ids else None
        first_label = pazaak_pvp_label(session, ids[0]) if ids else "игрок у левой панели"
        session["log"].append(f"Раунд {session['pazaakRound']} начался. Первым ходит {first_label}.")
        return
    session["pazaakRound"] = session.get("pazaakRound", 1) + 1
    session["player"] = [pazaak_card()]
    session["npc"] = [pazaak_card()]
    session["pazaakAwaitingBustSave"] = False
    session["pazaakPlayerHasDrawn"] = True
    session["pazaakPlayerStands"] = False
    session["pazaakNpcStands"] = False
    session["pazaakPlayerPlayedSideThisTurn"] = False
    session["pazaakRoundPending"] = False
    session["log"].append(f"Раунд {session['pazaakRound']} начался. Боковые карты не пополняются.")


def pazaak_pvp_opponent_id(session: dict[str, Any], character_id: int) -> int | None:
    return next((int(player_id) for player_id in session.get("pazaakPlayerIds", []) if int(player_id) != character_id), None)


def pazaak_pvp_hand(session: dict[str, Any], character_id: int) -> list[int]:
    return session.setdefault("pazaakHands", {}).setdefault(str(character_id), [])


def pazaak_pvp_label(session: dict[str, Any], character_id: int) -> str:
    names = session.setdefault("pazaakPlayerNames", {})
    return names.get(str(character_id), f"Игрок {character_id}")


def mark_pazaak_pass_event(session: dict[str, Any], character_id: int) -> None:
    session["pazaakLastPassEvent"] = {
        "id": len(session.get("log", [])),
        "actorId": character_id,
        "actorName": pazaak_pvp_label(session, character_id),
    }


def pazaak_pvp_auto_draw(session: dict[str, Any], character_id: int) -> None:
    key = str(character_id)
    if session.get("status") != "active" or session.get("pazaakRoundPending") or session.get("pazaakWaitingForOpponent"):
        return
    if session.setdefault("pazaakStandsByCharacter", {}).get(key) or session.setdefault("pazaakHasDrawnByCharacter", {}).get(key):
        return
    cards = pazaak_pvp_hand(session, character_id)
    if len(cards) >= 9:
        return
    cards.append(pazaak_card())
    session["pazaakHasDrawnByCharacter"][key] = True
    player_name = pazaak_pvp_label(session, character_id)
    session["log"].append(f"{player_name} берёт карту: {cards[-1]}.")
    score = sum_cards(cards)
    if score > 20:
        session.setdefault("pazaakBustSaveByCharacter", {})[key] = True
        session["log"].append(f"У {player_name} перебор. Можно спасти раунд боковой картой.")
    elif score == 20:
        session.setdefault("pazaakStandsByCharacter", {})[key] = True
        session["log"].append(f"У {player_name} ровно 20. Автоматический пас.")
        mark_pazaak_pass_event(session, character_id)


def pazaak_pvp_player_done(session: dict[str, Any], character_id: int) -> bool:
    cards = pazaak_pvp_hand(session, character_id)
    return (
        session.setdefault("pazaakStandsByCharacter", {}).get(str(character_id), False)
        or sum_cards(cards) > 20
        or len(cards) >= 9
    )


async def finish_pazaak_pvp_session(session: dict[str, Any], forfeiter_id: int | None = None) -> None:
    ids = [int(player_id) for player_id in session.get("pazaakPlayerIds", [])]
    wins = session.get("pazaakWinsByCharacter", {})
    if len(ids) < 2:
        return
    first_wins = int(wins.get(str(ids[0]), 0))
    second_wins = int(wins.get(str(ids[1]), 0))
    deltas = {str(ids[0]): -session["bet"], str(ids[1]): -session["bet"]}
    if forfeiter_id is not None:
        winner_id = next((player_id for player_id in ids if player_id != forfeiter_id), None)
        if winner_id is None:
            return
        winner_name = pazaak_pvp_label(session, winner_id)
        forfeiter_name = pazaak_pvp_label(session, forfeiter_id)
        await apply_credit_delta(winner_id, session["bet"] * 2)
        deltas[str(winner_id)] = session["bet"]
        deltas[str(forfeiter_id)] = -session["bet"]
        session["outcome"] = "win"
        session["pazaakWinnerId"] = winner_id
        session["pazaakForfeiterId"] = forfeiter_id
        session["log"].append(f"{forfeiter_name} сдался. Победил {winner_name}.")
    elif first_wins == second_wins:
        for player_id in ids:
            await apply_credit_delta(player_id, session["bet"])
            deltas[str(player_id)] = 0
        session["outcome"] = "draw"
        session["pazaakWinnerId"] = None
        session["log"].append("Партия завершена ничьей. Ставки возвращены.")
    else:
        winner_id = ids[0] if first_wins > second_wins else ids[1]
        loser_id = ids[1] if winner_id == ids[0] else ids[0]
        await apply_credit_delta(winner_id, session["bet"] * 2)
        deltas[str(winner_id)] = session["bet"]
        deltas[str(loser_id)] = -session["bet"]
        session["outcome"] = "win"
        session["pazaakWinnerId"] = winner_id
        session["log"].append(f"Партия завершена. Победил {pazaak_pvp_label(session, winner_id)}.")
    session["status"] = "finished"
    session["pazaakCreditDeltaByCharacter"] = deltas
    for player_id in ids:
        pazaak_sessions.pop(session_key(player_id, "pazaak"), None)


async def resolve_pazaak_pvp_round(session: dict[str, Any]) -> None:
    ids = [int(player_id) for player_id in session.get("pazaakPlayerIds", [])]
    if len(ids) < 2:
        return
    first_id, second_id = ids
    first_outcome = pazaak_round_outcome(pazaak_pvp_hand(session, first_id), pazaak_pvp_hand(session, second_id))
    wins = session.setdefault("pazaakWinsByCharacter", {str(first_id): 0, str(second_id): 0})
    if first_outcome == "win":
        wins[str(first_id)] = wins.get(str(first_id), 0) + 1
        session["log"].append(f"Раунд {session.get('pazaakRound', 1)}: победил {pazaak_pvp_label(session, first_id)}.")
    elif first_outcome == "lose":
        wins[str(second_id)] = wins.get(str(second_id), 0) + 1
        session["log"].append(f"Раунд {session.get('pazaakRound', 1)}: победил {pazaak_pvp_label(session, second_id)}.")
    else:
        session["log"].append(f"Раунд {session.get('pazaakRound', 1)}: ничья, очко не засчитано.")
    session["pazaakRoundPending"] = True
    session["pazaakBustSaveByCharacter"] = {str(player_id): False for player_id in ids}
    session["pazaakHasDrawnByCharacter"] = {str(player_id): False for player_id in ids}
    session["pazaakStandsByCharacter"] = {str(player_id): False for player_id in ids}
    session["pazaakPlayedSideThisTurnByCharacter"] = {str(player_id): False for player_id in ids}
    session["pazaakRoundReadyByCharacter"] = {str(player_id): False for player_id in ids}
    if any(int(wins.get(str(player_id), 0)) >= 3 for player_id in ids):
        await finish_pazaak_pvp_session(session)


async def advance_pazaak_pvp_after_auto_stand(session: dict[str, Any]) -> None:
    while session.get("status") == "active" and not session.get("pazaakRoundPending"):
        active_id = session.get("pazaakActiveCharacterId")
        if not active_id:
            return
        active_id = int(active_id)
        if not session.setdefault("pazaakStandsByCharacter", {}).get(str(active_id), False):
            return

        opponent_id = pazaak_pvp_opponent_id(session, active_id)
        if opponent_id is None:
            return
        if pazaak_pvp_player_done(session, opponent_id):
            await resolve_pazaak_pvp_round(session)
            return

        session["pazaakActiveCharacterId"] = opponent_id
        if not session.setdefault("pazaakHasDrawnByCharacter", {}).get(str(opponent_id), False):
            pazaak_pvp_auto_draw(session, opponent_id)
            continue
        return


async def end_pazaak_pvp_turn(session: dict[str, Any], character_id: int, stand: bool) -> None:
    key = str(character_id)
    opponent_id = pazaak_pvp_opponent_id(session, character_id)
    if opponent_id is None:
        return
    if stand:
        session.setdefault("pazaakStandsByCharacter", {})[key] = True
        session["log"].append(f"{pazaak_pvp_label(session, character_id)} пасует.")
        mark_pazaak_pass_event(session, character_id)
    else:
        session["log"].append(f"{pazaak_pvp_label(session, character_id)} заканчивает ход.")
    session.setdefault("pazaakHasDrawnByCharacter", {})[key] = False
    session.setdefault("pazaakBustSaveByCharacter", {})[key] = False
    hand = pazaak_pvp_hand(session, character_id)
    opponent_key = str(opponent_id)
    opponent_done = pazaak_pvp_player_done(session, opponent_id)
    if sum_cards(hand) > 20 or len(hand) >= 9 or (session["pazaakStandsByCharacter"].get(key) and opponent_done):
        await resolve_pazaak_pvp_round(session)
        return
    session.setdefault("pazaakPlayedSideThisTurnByCharacter", {})[key] = False
    if not session["pazaakStandsByCharacter"].get(opponent_key):
        session["pazaakActiveCharacterId"] = opponent_id
        pazaak_pvp_auto_draw(session, opponent_id)
    else:
        session["pazaakActiveCharacterId"] = character_id
        pazaak_pvp_auto_draw(session, character_id)
    await advance_pazaak_pvp_after_auto_stand(session)
    if session.get("pazaakRoundPending") or session.get("status") == "finished":
        return
    if all(session["pazaakStandsByCharacter"].get(str(player_id)) for player_id in session.get("pazaakPlayerIds", [])):
        await resolve_pazaak_pvp_round(session)


def pazaak_npc_side(session: dict[str, Any], predicate: Any) -> bool:
    cards = session["npc"]
    side = session.get("pazaakNpcSideHand", [])
    current = sum_cards(cards)
    best_index = -1
    best_score = current
    for i, card in enumerate(side):
        simulated = [*cards]
        apply_pazaak_side_card(simulated, card)
        next_score = sum_cards(simulated)
        if predicate(next_score, card) and (best_index == -1 or abs(20 - next_score) < abs(20 - best_score)):
            best_index = i
            best_score = next_score
    if best_index == -1 or len(cards) >= 9:
        return False
    card = side.pop(best_index)
    played_card = apply_pazaak_side_card(cards, card)
    session["pazaakNpcPlayedSideCards"] = [*session.get("pazaakNpcPlayedSideCards", []), card]
    session["log"].append(f"Дилер кладёт боковую карту: {pazaak_label(played_card)}.")
    return True


def pazaak_npc_tick(session: dict[str, Any]) -> None:
    if session.get("pazaakNpcStands"):
        return
    npc_cards = session["npc"]
    player_cards = session["player"]
    npc_score = sum_cards(npc_cards)
    player_score = sum_cards(player_cards)
    if npc_score > 20:
        pazaak_npc_side(session, lambda score, card: card < 0 and score <= 20)
        if sum_cards(npc_cards) > 20:
            session["pazaakNpcStands"] = True
            session["log"].append("Дилер не смог спасти перебор.")
        return
    if npc_score < 20 and player_score <= 20:
        improved = pazaak_npc_side(session, lambda score, card: card > 0 and score <= 20 and (score >= player_score or score == 20))
        npc_score = sum_cards(npc_cards)
        if improved and (npc_score >= 18 or npc_score >= player_score):
            session["pazaakNpcStands"] = True
            session["log"].append("Дилер пасует.")
            return
    if npc_score < 17 or (player_score <= 20 and npc_score < player_score and npc_score < 20):
        npc_cards.append(pazaak_card())
        session["log"].append(f"Дилер берёт карту: {npc_cards[-1]}.")
        pazaak_npc_side(session, lambda score, card: card < 0 and score <= 20)
        if sum_cards(npc_cards) >= 20:
            session["pazaakNpcStands"] = True
            session["log"].append("Дилер пасует.")
        return
    session["pazaakNpcStands"] = True
    session["log"].append("Дилер пасует.")


async def finish_pazaak_session(user: dict[str, Any], session: dict[str, Any], outcome: str) -> dict[str, Any]:
    payout = session["bet"] * 2 if outcome == "win" else session["bet"] if outcome == "draw" else 0
    if payout:
        await apply_credit_delta(session["characterId"], payout)
    session["status"] = "finished"
    session["outcome"] = outcome
    session["creditDelta"] = session["bet"] if outcome == "win" else 0 if outcome == "draw" else -session["bet"]
    session["log"].append(f"Партия завершена: {outcome}.")
    pazaak_sessions.pop(session_key(session["characterId"], "pazaak"), None)
    return pazaak_response(session, await get_character(user))


async def resolve_pazaak_round(user: dict[str, Any], session: dict[str, Any]) -> dict[str, Any]:
    while not session.get("pazaakNpcStands") and sum_cards(session["npc"]) < 17 and sum_cards(session["player"]) <= 20 and session.get("pazaakOpponentMode") != "player":
        pazaak_npc_tick(session)
    outcome = pazaak_round_outcome(session["player"], session["npc"])
    wins = session.setdefault("pazaakRoundWins", {"player": 0, "npc": 0})
    if outcome == "win":
        wins["player"] += 1
        session["log"].append(f"Раунд {session.get('pazaakRound', 1)}: победа игрока.")
    elif outcome == "lose":
        wins["npc"] += 1
        session["log"].append(f"Раунд {session.get('pazaakRound', 1)}: победа дилера.")
    else:
        session["log"].append(f"Раунд {session.get('pazaakRound', 1)}: ничья, очко не засчитано.")
    session["pazaakAwaitingBustSave"] = False
    session["pazaakPlayerHasDrawn"] = False
    session["pazaakPlayerStands"] = False
    session["pazaakNpcStands"] = False
    session["pazaakPlayerPlayedSideThisTurn"] = False
    session["pazaakRoundPending"] = True
    if wins["player"] >= 3 or wins["npc"] >= 3:
        return await finish_pazaak_session(user, session, "win" if wins["player"] >= 3 else "lose")
    return pazaak_response(session, await get_character(user))


def pazaak_auto_draw(session: dict[str, Any]) -> None:
    if session["status"] != "active" or session.get("pazaakPlayerStands") or session.get("pazaakPlayerHasDrawn") or session.get("pazaakAwaitingBustSave"):
        return
    cards = session["player"]
    if len(cards) >= 9:
        return
    cards.append(pazaak_card())
    session["pazaakPlayerHasDrawn"] = True
    session["log"].append(f"Ты берёшь карту: {cards[-1]}.")
    score = sum_cards(cards)
    if score > 20:
        session["pazaakAwaitingBustSave"] = True
        session["log"].append("Перебор. Можно сыграть боковую карту, чтобы спасти раунд.")
    elif score == 20:
        session["pazaakPlayerStands"] = True
        session["log"].append("Ровно 20. Автоматический пас до конца раунда.")
    else:
        session["log"].append("Теперь можно сыграть боковую карту, завершить ход или пасовать.")


async def end_pazaak_turn(user: dict[str, Any], session: dict[str, Any], stand: bool) -> dict[str, Any]:
    if stand:
        session["pazaakPlayerStands"] = True
        session["log"].append("Ты пасуешь.")
    else:
        session["log"].append("Ты заканчиваешь ход.")
    session["pazaakPlayerHasDrawn"] = False
    if sum_cards(session["player"]) > 20 or len(session["player"]) >= 9 or session.get("pazaakPlayerStands"):
        session["pazaakAwaitingBustSave"] = False
        return await resolve_pazaak_round(user, session)
    session["pazaakPlayerPlayedSideThisTurn"] = False
    pazaak_npc_tick(session)
    if sum_cards(session["npc"]) >= 20 or len(session["npc"]) >= 9 or (session.get("pazaakPlayerStands") and session.get("pazaakNpcStands")):
        return await resolve_pazaak_round(user, session)
    pazaak_auto_draw(session)
    return pazaak_response(session, await get_character(user))


@app.post("/api/minigames/pazaak")
async def pazaak(dto: PazaakDto, user: dict[str, Any] = Depends(authenticate)) -> dict[str, Any]:
    character = await require_character(user)
    key = session_key(character["id"], "pazaak")
    if dto.action == "start":
        if dto.bet is None:
            raise HTTPException(status_code=400, detail="Ставка обязательна для начала партии")
        if dto.bet > character["credits"]:
            raise HTTPException(status_code=400, detail="Недостаточно кредитов для ставки")
        pazaak_sessions.pop(key, None)
        for bet_key, waiting_session in list(waiting_pazaak_sessions.items()):
            if character["id"] in waiting_session.get("pazaakPlayerIds", []):
                waiting_pazaak_sessions.pop(bet_key, None)
        if dto.opponentMode == "player":
            waiting = waiting_pazaak_sessions.get(dto.bet)
            if waiting and waiting.get("status") == "active" and waiting.get("pazaakWaitingForOpponent") and character["id"] not in waiting.get("pazaakPlayerIds", []):
                if dto.lobbyIntent != "join":
                    raise HTTPException(status_code=400, detail="Стол с такой ставкой уже ждёт игрока. Выбери его в списке или измени ставку.")
                await apply_credit_delta(character["id"], -dto.bet)
                first_id = int(waiting["pazaakPlayerIds"][0])
                second_id = int(character["id"])
                waiting["pazaakPlayerIds"] = [first_id, second_id]
                waiting["pazaakHands"][str(second_id)] = [pazaak_card()]
                waiting["pazaakSideHands"][str(second_id)] = pazaak_side_hand(dto.sideDeck)
                waiting["pazaakPlayedSideHands"][str(second_id)] = []
                waiting["pazaakWinsByCharacter"][str(second_id)] = 0
                waiting["pazaakBustSaveByCharacter"][str(second_id)] = False
                waiting["pazaakHasDrawnByCharacter"][str(second_id)] = True
                waiting["pazaakStandsByCharacter"][str(second_id)] = False
                waiting["pazaakPlayedSideThisTurnByCharacter"][str(second_id)] = False
                waiting.setdefault("pazaakRoundReadyByCharacter", {})[str(second_id)] = False
                waiting["pazaakWaitingForOpponent"] = False
                waiting["pazaakActiveCharacterId"] = first_id
                waiting.setdefault("pazaakPlayerNames", {})[str(second_id)] = character["name"]
                waiting["log"].append(f"{character['name']} присоединяется. Матч начался.")
                pazaak_sessions[session_key(second_id, "pazaak")] = waiting
                waiting_pazaak_sessions.pop(dto.bet, None)
                await emit_pazaak_updates(waiting)
                return pazaak_response(waiting, await get_character(user))

            await apply_credit_delta(character["id"], -dto.bet)
            session = {
                "characterId": character["id"],
                "game": "pazaak",
                "bet": dto.bet,
                "player": [],
                "npc": [],
                "status": "active",
                "creditDelta": -dto.bet,
                "log": [f"Ставка внесена: {dto.bet} кредитов.", "Ожидание второго игрока с такой же ставкой."],
                "pazaakRound": 1,
                "pazaakRoundPending": False,
                "pazaakOpponentMode": "player",
                "pazaakWaitingForOpponent": True,
                "pazaakPlayerIds": [character["id"]],
                "pazaakHands": {str(character["id"]): [pazaak_card()]},
                "pazaakSideHands": {str(character["id"]): pazaak_side_hand(dto.sideDeck)},
                "pazaakPlayedSideHands": {str(character["id"]): []},
                "pazaakWinsByCharacter": {str(character["id"]): 0},
                "pazaakBustSaveByCharacter": {str(character["id"]): False},
                "pazaakHasDrawnByCharacter": {str(character["id"]): True},
                "pazaakStandsByCharacter": {str(character["id"]): False},
                "pazaakPlayedSideThisTurnByCharacter": {str(character["id"]): False},
                "pazaakRoundReadyByCharacter": {str(character["id"]): False},
                "pazaakActiveCharacterId": character["id"],
                "pazaakSpectatorIds": [],
                "pazaakPlayerNames": {str(character["id"]): character["name"]},
            }
            pazaak_sessions[key] = session
            waiting_pazaak_sessions[dto.bet] = session
            await emit_pazaak_updates(session)
            return pazaak_response(session, await get_character(user))

        await apply_credit_delta(character["id"], -dto.bet)
        session = {
            "characterId": character["id"],
            "game": "pazaak",
            "bet": dto.bet,
            "player": [pazaak_card()],
            "npc": [pazaak_card()] if dto.opponentMode == "npc" else [],
            "status": "active",
            "creditDelta": -dto.bet,
            "log": [f"Ставка внесена: {dto.bet} кредитов."],
            "pazaakSideHand": pazaak_side_hand(dto.sideDeck),
            "pazaakPlayedSideCards": [],
            "pazaakNpcSideHand": pazaak_side_hand(),
            "pazaakNpcPlayedSideCards": [],
            "pazaakRound": 1,
            "pazaakRoundWins": {"player": 0, "npc": 0},
            "pazaakAwaitingBustSave": False,
            "pazaakPlayerHasDrawn": True,
            "pazaakPlayerStands": False,
            "pazaakNpcStands": False,
            "pazaakPlayerPlayedSideThisTurn": False,
            "pazaakRoundPending": False,
            "pazaakOpponentMode": dto.opponentMode,
            "pazaakWaitingForOpponent": False,
        }
        pazaak_sessions[key] = session
        return pazaak_response(session, await get_character(user))

    session = require_pazaak_session(character["id"])
    if dto.action == "status":
        return pazaak_response(session, character)
    if session.get("pazaakOpponentMode") == "player":
        if session.get("pazaakWaitingForOpponent"):
            raise HTTPException(status_code=400, detail="Ожидание второго игрока.")
        if session.get("pazaakRoundPending"):
            if dto.action != "nextRound":
                raise HTTPException(status_code=400, detail="Раунд завершён. Перейди к следующему раунду.")
            player_ids = [int(player_id) for player_id in session.get("pazaakPlayerIds", [])]
            ready = session.setdefault("pazaakRoundReadyByCharacter", {str(player_id): False for player_id in player_ids})
            if not ready.get(str(character["id"]), False):
                ready[str(character["id"])] = True
                session["log"].append(f"{pazaak_pvp_label(session, character['id'])} готов к следующему раунду.")
            if player_ids and all(ready.get(str(player_id), False) for player_id in player_ids):
                start_next_pazaak_round(session)
            await emit_pazaak_updates(session)
            return pazaak_response(session, character)
        if session.get("pazaakActiveCharacterId") != character["id"]:
            raise HTTPException(status_code=400, detail="Сейчас ход соперника.")
        player_key = str(character["id"])
        if dto.action == "draw":
            if session.get("pazaakHasDrawnByCharacter", {}).get(player_key):
                raise HTTPException(status_code=400, detail="Карта уже выложена. Заверши ход или сыграй боковую карту.")
            pazaak_pvp_auto_draw(session, character["id"])
            await advance_pazaak_pvp_after_auto_stand(session)
            await emit_pazaak_updates(session)
            return pazaak_response(session, character)
        if dto.action == "playSide":
            if session.get("pazaakStandsByCharacter", {}).get(player_key):
                raise HTTPException(status_code=400, detail="После паса нельзя класть карты на стол")
            if not session.get("pazaakHasDrawnByCharacter", {}).get(player_key):
                raise HTTPException(status_code=400, detail="Сначала возьми карту из основной колоды")
            if session.get("pazaakPlayedSideThisTurnByCharacter", {}).get(player_key):
                raise HTTPException(status_code=400, detail="За один ход можно сыграть только одну боковую карту")
            hand = session.setdefault("pazaakSideHands", {}).setdefault(player_key, [])
            if dto.sideCardIndex is None or dto.sideCardIndex >= len(hand):
                raise HTTPException(status_code=400, detail="Выбери боковую карту из руки")
            card = hand.pop(dto.sideCardIndex)
            if 101 <= card <= 106 and dto.sideCardSign is None:
                hand.insert(dto.sideCardIndex, card)
                raise HTTPException(status_code=400, detail="Выбери знак для плюс-минус карты")
            played_card = apply_pazaak_side_card(pazaak_pvp_hand(session, character["id"]), card, dto.sideCardSign)
            session.setdefault("pazaakPlayedSideThisTurnByCharacter", {})[player_key] = True
            session.setdefault("pazaakPlayedSideHands", {}).setdefault(player_key, []).append(card)
            session["log"].append(f"{pazaak_pvp_label(session, character['id'])} кладёт боковую карту: {pazaak_label(played_card)}.")
            session.setdefault("pazaakBustSaveByCharacter", {})[player_key] = sum_cards(pazaak_pvp_hand(session, character["id"])) > 20
            if sum_cards(pazaak_pvp_hand(session, character["id"])) == 20:
                session.setdefault("pazaakStandsByCharacter", {})[player_key] = True
                session["log"].append(f"У {pazaak_pvp_label(session, character['id'])} ровно 20. Автоматический пас.")
                await end_pazaak_pvp_turn(session, character["id"], False)
            await emit_pazaak_updates(session)
            return pazaak_response(session, character)
        if dto.action in ("stand", "endTurn"):
            if not session.get("pazaakHasDrawnByCharacter", {}).get(player_key):
                raise HTTPException(status_code=400, detail="Сначала возьми карту из основной колоды")
            await end_pazaak_pvp_turn(session, character["id"], dto.action == "stand")
            await emit_pazaak_updates(session)
            return pazaak_response(session, character)
        raise HTTPException(status_code=400, detail="Неизвестное действие Pazaak")
    if session.get("pazaakRoundPending"):
        if dto.action != "nextRound":
            raise HTTPException(status_code=400, detail="Раунд завершён. Перейди к следующему раунду.")
        start_next_pazaak_round(session)
        return pazaak_response(session, character)
    if dto.action == "draw":
        if session.get("pazaakPlayerHasDrawn"):
            raise HTTPException(status_code=400, detail="Карта уже выложена. Заверши ход или сыграй боковую карту.")
        pazaak_auto_draw(session)
        return pazaak_response(session, character)
    if dto.action == "playSide":
        if session.get("pazaakPlayerStands"):
            raise HTTPException(status_code=400, detail="После паса нельзя класть карты на стол")
        if not session.get("pazaakPlayerHasDrawn"):
            raise HTTPException(status_code=400, detail="Сначала возьми карту из основной колоды")
        if session.get("pazaakPlayerPlayedSideThisTurn"):
            raise HTTPException(status_code=400, detail="За один ход можно сыграть только одну боковую карту")
        hand = session.get("pazaakSideHand", [])
        if dto.sideCardIndex is None or dto.sideCardIndex >= len(hand):
            raise HTTPException(status_code=400, detail="Выбери боковую карту из руки")
        card = hand.pop(dto.sideCardIndex)
        if 101 <= card <= 106 and dto.sideCardSign is None:
            hand.insert(dto.sideCardIndex, card)
            raise HTTPException(status_code=400, detail="Выбери знак для плюс-минус карты")
        played_card = apply_pazaak_side_card(session["player"], card, dto.sideCardSign)
        session["pazaakPlayerPlayedSideThisTurn"] = True
        session["pazaakPlayedSideCards"] = [*session.get("pazaakPlayedSideCards", []), card]
        session["log"].append(f"Ты кладёшь боковую карту: {pazaak_label(played_card)}.")
        session["pazaakAwaitingBustSave"] = sum_cards(session["player"]) > 20
        if sum_cards(session["player"]) == 20:
            session["pazaakPlayerStands"] = True
            session["log"].append("Ровно 20. Автоматический пас до конца раунда.")
            return await end_pazaak_turn(user, session, False)
        return pazaak_response(session, character)
    if dto.action in ("stand", "endTurn"):
        if not session.get("pazaakPlayerHasDrawn"):
            raise HTTPException(status_code=400, detail="Сначала возьми карту из основной колоды")
        return await end_pazaak_turn(user, session, dto.action == "stand")
    raise HTTPException(status_code=400, detail="Неизвестное действие Pazaak")


@app.get("/api/minigames/pazaak/lobby")
async def pazaak_lobby(user: dict[str, Any] = Depends(authenticate)) -> list[dict[str, Any]]:
    character = await require_character(user)
    rows: list[dict[str, Any]] = []
    for bet, session in sorted(waiting_pazaak_sessions.items(), key=lambda item: item[0]):
        if session.get("status") != "active" or not session.get("pazaakWaitingForOpponent"):
            continue
        host_id = int(session.get("pazaakPlayerIds", [0])[0])
        host = await fetchrow("select id, name from characters where id = $1", host_id)
        rows.append(
            {
                "id": f"pazaak:{bet}:{host_id}",
                "bet": bet,
                "hostCharacterId": host_id,
                "hostName": host["name"] if host else f"Игрок {host_id}",
                "players": len(session.get("pazaakPlayerIds", [])),
                "maxPlayers": 2,
                "isMine": host_id == character["id"],
                "state": "waiting",
                "opponentName": None,
                "spectators": len(session.get("pazaakSpectatorIds", [])),
                "canWatch": False,
                "isSpectating": character["id"] in session.get("pazaakSpectatorIds", []),
            }
        )
    for session in active_pazaak_pvp_sessions():
        if session.get("status") != "active" or session.get("pazaakWaitingForOpponent"):
            continue
        player_ids = [int(player_id) for player_id in session.get("pazaakPlayerIds", [])]
        if not player_ids:
            continue
        host_id = player_ids[0]
        opponent_id = player_ids[1] if len(player_ids) > 1 else None
        host = await fetchrow("select id, name from characters where id = $1", host_id)
        opponent = await fetchrow("select id, name from characters where id = $1", opponent_id) if opponent_id else None
        spectator_ids = [int(spectator_id) for spectator_id in session.get("pazaakSpectatorIds", [])]
        rows.append(
            {
                "id": f"pazaak:active:{host_id}",
                "bet": session["bet"],
                "hostCharacterId": host_id,
                "hostName": host["name"] if host else f"Игрок {host_id}",
                "opponentName": opponent["name"] if opponent else None,
                "players": len(player_ids),
                "maxPlayers": 2,
                "isMine": character["id"] in player_ids,
                "state": "active",
                "spectators": len(spectator_ids),
                "canWatch": character["id"] not in player_ids,
                "isSpectating": character["id"] in spectator_ids,
            }
        )
    return rows


@app.post("/api/minigames/pazaak/spectate/{host_character_id}")
async def spectate_pazaak(host_character_id: int, user: dict[str, Any] = Depends(authenticate)) -> dict[str, Any]:
    character = await require_character(user)
    session = pazaak_sessions.get(session_key(host_character_id, "pazaak"))
    if not session or session.get("pazaakOpponentMode") != "player":
        raise HTTPException(status_code=404, detail="Матч Pazaak не найден.")
    if session.get("status") != "active" or session.get("pazaakWaitingForOpponent"):
        raise HTTPException(status_code=400, detail="Этот стол пока нельзя смотреть.")
    player_ids = [int(player_id) for player_id in session.get("pazaakPlayerIds", [])]
    if character["id"] not in player_ids:
        spectators = session.setdefault("pazaakSpectatorIds", [])
        if character["id"] not in spectators:
            spectators.append(character["id"])
            session.setdefault("log", []).append(f"{character['name']} подключается к просмотру раунда {session.get('pazaakRound', 1)}.")
            await emit_pazaak_updates(session)
    return pazaak_response(session, character)


@app.post("/api/minigames/pazaak/spectate/leave/{host_character_id}")
async def leave_pazaak_spectate(host_character_id: int, user: dict[str, Any] = Depends(authenticate)) -> dict[str, str]:
    character = await require_character(user)
    session = pazaak_sessions.get(session_key(host_character_id, "pazaak"))
    if session and session.get("pazaakOpponentMode") == "player":
        spectators = session.setdefault("pazaakSpectatorIds", [])
        session["pazaakSpectatorIds"] = [spectator_id for spectator_id in spectators if int(spectator_id) != character["id"]]
    return {"status": "ok"}


@app.post("/api/minigames/pazaak/surrender")
async def surrender_pazaak(user: dict[str, Any] = Depends(authenticate)) -> dict[str, Any]:
    character = await require_character(user)
    session = require_pazaak_session(character["id"])
    if session.get("pazaakOpponentMode") != "player":
        session["log"].append("Игрок сдался.")
        return await finish_pazaak_session(user, session, "lose")
    if session.get("pazaakWaitingForOpponent"):
        waiting_pazaak_sessions.pop(session["bet"], None)
        pazaak_sessions.pop(session_key(character["id"], "pazaak"), None)
        session["status"] = "finished"
        session["outcome"] = "lose"
        session["pazaakForfeiterId"] = character["id"]
        session["pazaakWinnerId"] = None
        session["pazaakCreditDeltaByCharacter"] = {str(character["id"]): -session["bet"]}
        session["log"].append("Стол закрыт до начала матча.")
        return pazaak_response(session, character)
    await finish_pazaak_pvp_session(session, forfeiter_id=character["id"])
    await emit_pazaak_updates(session)
    return pazaak_response(session, character)


sabacc_sessions: dict[str, dict[str, Any]] = {}
waiting_sabacc_sessions: dict[int, dict[str, Any]] = {}


def sabacc_response(session: dict[str, Any], character: dict[str, Any] | None) -> dict[str, Any]:
    is_pvp = session.get("sabaccOpponentMode") == "player"
    player_ids = [int(player_id) for player_id in session.get("sabaccPlayerIds", [])]
    perspective_id = int(character["id"]) if character else None
    is_spectator = bool(perspective_id and perspective_id in [int(value) for value in session.get("sabaccSpectatorIds", [])])
    is_player = bool(perspective_id and perspective_id in player_ids)
    opponent_id = None
    if is_pvp and is_player and perspective_id:
        opponent_id = next((player_id for player_id in player_ids if player_id != perspective_id), None)
    elif is_pvp and is_spectator and player_ids:
        perspective_id = player_ids[0]
        opponent_id = player_ids[1] if len(player_ids) > 1 else None

    player_hand = session.get("sabaccHands", {}).get(str(perspective_id), session.get("player")) if is_pvp else session["player"]
    npc_hand = session.get("sabaccHands", {}).get(str(opponent_id), session.get("npc")) if is_pvp and opponent_id else session["npc"]
    player_wins = session.get("sabaccWinsByCharacter", {}).get(str(perspective_id), 0) if is_pvp and perspective_id else session.get("sabaccRoundWins", {}).get("player", 0)
    npc_wins = session.get("sabaccWinsByCharacter", {}).get(str(opponent_id), 0) if is_pvp and opponent_id else session.get("sabaccRoundWins", {}).get("npc", 0)
    player_stock = session.get("sabaccStockByCharacter", {}).get(str(perspective_id), 8) if is_pvp and perspective_id else session.get("sabaccPlayerStock", 8)
    npc_stock = session.get("sabaccStockByCharacter", {}).get(str(opponent_id), 8) if is_pvp and opponent_id else session.get("sabaccNpcStock", 8)
    player_name = sabacc_pvp_label(session, perspective_id) if is_pvp and perspective_id else (character["name"] if character else "Игрок")
    npc_name = sabacc_pvp_label(session, opponent_id) if is_pvp and opponent_id else "Дилер"
    shift_tokens = session.get("sabaccShiftTokensByCharacter", {}).get(str(character["id"]), {}) if is_pvp and is_player and character else session.get("sabaccShiftTokens", sabacc_new_shift_tokens())
    outcome = session.get("outcome")
    if is_pvp and is_player and character and session["status"] == "finished":
        winner_id = session.get("sabaccWinnerId")
        if winner_id is None:
            outcome = "draw"
        else:
            outcome = "win" if int(winner_id) == character["id"] else "lose"
    credit_delta = session.get("sabaccCreditDeltaByCharacter", {}).get(str(character["id"]), 0) if is_pvp and is_player and character else (0 if is_spectator else session.get("creditDelta", 0))
    pass_event = session.get("sabaccLastPassEvent")
    opponent_pass_event = None
    if is_pvp and is_player and character and pass_event and int(pass_event.get("actorId", 0)) != character["id"]:
        opponent_pass_event = pass_event
    round_settlement = sabacc_settlement_response(session, perspective_id, opponent_id, is_pvp)
    return {
        "game": "sabacc",
        "variant": "kessel",
        "bet": session["bet"],
        "status": session["status"],
        "player": player_hand,
        "npc": npc_hand,
        "playerScore": sabacc_score(player_hand),
        "npcScore": sabacc_score(npc_hand),
        "playerTotal": sabacc_total(player_hand),
        "npcTotal": sabacc_total(npc_hand),
        "sabaccPlayerName": player_name,
        "sabaccNpcName": npc_name,
        "sabaccRound": session.get("sabaccRound", 1),
        "sabaccMaxRounds": None,
        "sabaccRoundWins": {"player": player_wins, "npc": npc_wins},
        "sabaccPlayerStock": player_stock,
        "sabaccNpcStock": npc_stock,
        "sabaccStockPot": session.get("sabaccStockPot", 0),
        "sabaccRoundSettlement": round_settlement,
        "sabaccDiscards": session.get("sabaccDiscards", {}),
        "sabaccShiftTokens": shift_tokens,
        "sabaccPeek": session.get("sabaccPeekByCharacter", {}).get(str(character["id"])) if is_pvp and is_player and character else session.get("sabaccPeek"),
        "sabaccNpcProfile": session.get("sabaccNpcProfile"),
        "sabaccCheatRisk": session.get("sabaccCheatRisk", 35),
        "sabaccTurn": min(session.get("sabaccTurnByCharacter", {}).get(str(character["id"]), 1), 3) if is_pvp and is_player and character else min(session.get("sabaccTurn", 1), 3),
        "sabaccMaxTurns": 3,
        "sabaccPlayerStands": session.get("sabaccStandsByCharacter", {}).get(str(character["id"]), False) if is_pvp and is_player and character else session.get("sabaccPlayerStands", False),
        "sabaccNpcStands": session.get("sabaccStandsByCharacter", {}).get(str(opponent_id), False) if is_pvp and opponent_id else session.get("sabaccNpcStands", False),
        "sabaccPendingDraw": session.get("sabaccPendingDrawByCharacter", {}).get(str(character["id"])) if is_pvp and is_player and character else session.get("sabaccPendingDraw"),
        "sabaccRoundPending": session.get("sabaccRoundPending", False),
        "sabaccRoundReady": session.get("sabaccRoundReadyByCharacter", {}).get(str(character["id"]), False) if is_pvp and is_player and character else False,
        "sabaccOpponentMode": session.get("sabaccOpponentMode", "npc"),
        "sabaccWaitingForOpponent": session.get("sabaccWaitingForOpponent", False),
        "sabaccIsMyTurn": session.get("sabaccActiveCharacterId") == character["id"] if is_pvp and is_player and character else (False if is_spectator else True),
        "sabaccSpectator": is_spectator,
        "sabaccHostCharacterId": player_ids[0] if player_ids else None,
        "sabaccWinnerId": session.get("sabaccWinnerId"),
        "sabaccForfeiterId": session.get("sabaccForfeiterId"),
        "sabaccWinnerName": sabacc_pvp_label(session, int(session["sabaccWinnerId"])) if is_pvp and session.get("sabaccWinnerId") is not None else None,
        "sabaccForfeiterName": sabacc_pvp_label(session, int(session["sabaccForfeiterId"])) if is_pvp and session.get("sabaccForfeiterId") is not None else None,
        "sabaccOpponentPassEvent": opponent_pass_event,
        "outcome": outcome,
        "creditDelta": credit_delta,
        "log": session["log"],
        "character": character_response(character),
    }


def sabacc_settlement_response(session: dict[str, Any], perspective_id: int | None, opponent_id: int | None, is_pvp: bool) -> dict[str, Any] | None:
    settlement = session.get("sabaccRoundSettlement")
    if not settlement:
        return None
    if is_pvp and perspective_id is not None:
        player_key = str(perspective_id)
        npc_key = str(opponent_id) if opponent_id is not None else ""
        winner_id = settlement.get("winnerId")
        winner = "draw"
        if winner_id is not None:
            winner = "player" if int(winner_id) == perspective_id else "npc"
        return {
            "round": settlement.get("round"),
            "winner": winner,
            "winnerName": settlement.get("winnerName"),
            "loserName": settlement.get("loserName"),
            "playerTax": settlement.get("taxByCharacter", {}).get(player_key, 0),
            "npcTax": settlement.get("taxByCharacter", {}).get(npc_key, 0),
            "playerTaxReason": settlement.get("taxReasonByCharacter", {}).get(player_key),
            "npcTaxReason": settlement.get("taxReasonByCharacter", {}).get(npc_key),
            "playerStockBefore": settlement.get("stockBeforeByCharacter", {}).get(player_key, 0),
            "playerStockAfter": settlement.get("stockAfterByCharacter", {}).get(player_key, 0),
            "npcStockBefore": settlement.get("stockBeforeByCharacter", {}).get(npc_key, 0),
            "npcStockAfter": settlement.get("stockAfterByCharacter", {}).get(npc_key, 0),
            "potAfter": settlement.get("potAfter", session.get("sabaccStockPot", 0)),
        }
    return settlement


def active_sabacc_pvp_sessions() -> list[dict[str, Any]]:
    seen: set[int] = set()
    sessions: list[dict[str, Any]] = []
    for session in sabacc_sessions.values():
        if session.get("sabaccOpponentMode") != "player":
            continue
        marker = id(session)
        if marker in seen:
            continue
        seen.add(marker)
        sessions.append(session)
    return sessions


def require_sabacc_session(character_id: int) -> dict[str, Any]:
    session = sabacc_sessions.get(session_key(character_id, "sabacc"))
    if not session:
        raise HTTPException(status_code=400, detail="Нет активной партии. Сначала начни новую раздачу.")
    return session


def sabacc_new_hand() -> dict[str, Any]:
    return {"sand": sabacc_card("sand"), "blood": sabacc_card("blood")}


def sabacc_new_discards() -> dict[str, Any]:
    return {"sand": sabacc_card("sand"), "blood": sabacc_card("blood")}


def sabacc_npc_profile() -> str:
    return random.choice(["cautious", "aggressive", "risky", "cheater"])


def sabacc_discard_top(session: dict[str, Any], suit: str) -> dict[str, Any]:
    discards = session.setdefault("sabaccDiscards", sabacc_new_discards())
    if not discards.get(suit):
        discards[suit] = sabacc_card(suit)
    return discards[suit]


def sabacc_pending_card(session: dict[str, Any], suit: str, source: str, owner: str, character_id: int | None = None) -> dict[str, Any]:
    if source == "deck":
        spend_sabacc_stock(session, owner, character_id)
        return {"suit": suit, "source": source, "card": sabacc_card(suit)}
    return {"suit": suit, "source": source, "card": dict(sabacc_discard_top(session, suit))}


def start_next_sabacc_round(session: dict[str, Any]) -> None:
    session["sabaccRound"] = session.get("sabaccRound", 1) + 1
    session["sabaccTurn"] = 1
    session["player"] = sabacc_new_hand()
    session["npc"] = sabacc_new_hand()
    session["sabaccDiscards"] = sabacc_new_discards()
    session["sabaccPlayerStands"] = False
    session["sabaccNpcStands"] = False
    session["sabaccPendingDraw"] = None
    session["sabaccRoundPending"] = False
    session["sabaccRoundSettlement"] = None
    session["log"].append(f"Раунд {session['sabaccRound']} Sabacc начался.")


def start_next_sabacc_pvp_round(session: dict[str, Any]) -> None:
    ids = [int(player_id) for player_id in session.get("sabaccPlayerIds", [])]
    session["sabaccRound"] = session.get("sabaccRound", 1) + 1
    session["sabaccHands"] = {str(player_id): sabacc_new_hand() for player_id in ids}
    session["sabaccDiscards"] = sabacc_new_discards()
    session["sabaccTurnByCharacter"] = {str(player_id): 1 for player_id in ids}
    session["sabaccStandsByCharacter"] = {str(player_id): False for player_id in ids}
    session["sabaccPendingDrawByCharacter"] = {str(player_id): None for player_id in ids}
    session["sabaccRoundReadyByCharacter"] = {str(player_id): False for player_id in ids}
    session["sabaccActiveCharacterId"] = ids[0] if ids else None
    session["sabaccRoundPending"] = False
    session["sabaccRoundSettlement"] = None
    session["log"].append(f"Раунд {session['sabaccRound']} Sabacc начался.")


def spend_sabacc_stock(session: dict[str, Any], owner: str, character_id: int | None = None) -> None:
    if owner == "player":
        if session.get("sabaccPlayerStock", 0) <= 0:
            raise HTTPException(status_code=400, detail="Нет жёлтых жетонов для обмена карты")
        session["sabaccPlayerStock"] -= 1
    elif owner == "npc":
        if session.get("sabaccNpcStock", 0) <= 0:
            raise HTTPException(status_code=400, detail="У дилера нет жетонов для обмена карты")
        session["sabaccNpcStock"] -= 1
    elif owner == "pvp" and character_id is not None:
        stock = session.setdefault("sabaccStockByCharacter", {})
        key = str(character_id)
        if stock.get(key, 0) <= 0:
            raise HTTPException(status_code=400, detail="Нет жёлтых жетонов для обмена карты")
        stock[key] -= 1
    session["sabaccStockPot"] = session.get("sabaccStockPot", 0) + 1


def sabacc_pvp_label(session: dict[str, Any], character_id: int) -> str:
    names = session.setdefault("sabaccPlayerNames", {})
    return names.get(str(character_id), f"Игрок {character_id}")


def mark_sabacc_pass_event(session: dict[str, Any], character_id: int) -> None:
    session["sabaccLastPassEvent"] = {
        "id": len(session.get("log", [])),
        "actorId": character_id,
        "actorName": sabacc_pvp_label(session, character_id),
    }


def sabacc_pvp_opponent_id(session: dict[str, Any], character_id: int) -> int | None:
    return next((int(player_id) for player_id in session.get("sabaccPlayerIds", []) if int(player_id) != character_id), None)


def sabacc_cheat_swap_hand(hand: dict[str, Any]) -> str:
    values = sabacc_values(hand)
    suit = "sand" if values["sand"] >= values["blood"] else "blood"
    hand[suit] = {"suit": suit, "value": max(1, min(6, values["blood" if suit == "sand" else "sand"]))}
    return suit


def sabacc_reroll_impostor(hand: dict[str, Any]) -> str | None:
    for suit in ("sand", "blood"):
        card = hand.get(suit, {})
        if card.get("special") == "impostor":
            card["resolvedValue"] = random.randint(1, 6)
            card["dice"] = [random.randint(1, 6), card["resolvedValue"]]
            return suit
    return None


def apply_sabacc_stock_tax(session: dict[str, Any], loser: str, loser_hand: dict[str, Any], character_id: int | None = None) -> tuple[int, int, int]:
    tax = sabacc_round_tax(loser_hand)
    if loser == "player":
        before = session.get("sabaccPlayerStock", 0)
        if session.get("sabaccShiftTokens", {}).get("shieldTax"):
            return before, 0, before
        paid = min(before, tax)
        session["sabaccPlayerStock"] = before - paid
        after = session["sabaccPlayerStock"]
    elif loser == "npc":
        before = session.get("sabaccNpcStock", 0)
        paid = min(before, tax)
        session["sabaccNpcStock"] = before - paid
        after = session["sabaccNpcStock"]
    elif loser == "pvp" and character_id is not None:
        stock = session.setdefault("sabaccStockByCharacter", {})
        key = str(character_id)
        before = stock.get(key, 0)
        if session.get("sabaccShiftTokensByCharacter", {}).get(key, {}).get("shieldTax"):
            return before, 0, before
        paid = min(before, tax)
        stock[key] = before - paid
        after = stock[key]
    else:
        before = 0
        paid = 0
        after = 0
    session["sabaccStockPot"] = session.get("sabaccStockPot", 0) + paid
    return before, paid, after


def sabacc_npc_tick(session: dict[str, Any]) -> None:
    if session.get("sabaccNpcStands"):
        return
    hand = session["npc"]
    profile = session.get("sabaccNpcProfile", "cautious")
    stand_score = 0 if profile == "aggressive" else 1 if profile in ("cautious", "cheater") else 2
    if profile == "cheater" and sabacc_score(hand) >= 3 and random.randint(1, 100) <= 28:
        sabacc_cheat_swap_hand(hand)
        return
    if sabacc_score(hand) <= stand_score:
        session["sabaccNpcStands"] = True
        session["log"].append("Дилер пасует в Sabacc.")
        return
    suit = sabacc_ai_choose_suit(hand)
    if suit is None or (session.get("sabaccTurn", 1) >= 3 and profile != "risky"):
        session["sabaccNpcStands"] = True
        session["log"].append("Дилер пасует в Sabacc.")
        return
    if session.get("sabaccNpcStock", 0) <= 0:
        session["sabaccNpcStands"] = True
        session["log"].append("У дилера закончились жетоны. Дилер пасует.")
        return
    spend_sabacc_stock(session, "npc")
    old_card = hand[suit]
    hand[suit] = sabacc_card(suit)
    session.setdefault("sabaccDiscards", sabacc_new_discards())[suit] = old_card
    session["log"].append(f"Дилер меняет {suit}.")


async def finish_sabacc_pvp_session(session: dict[str, Any], forfeiter_id: int | None = None, winner_id: int | None = None) -> None:
    ids = [int(player_id) for player_id in session.get("sabaccPlayerIds", [])]
    if len(ids) < 2:
        return
    wins = session.get("sabaccWinsByCharacter", {})
    deltas = {str(ids[0]): -session["bet"], str(ids[1]): -session["bet"]}
    if forfeiter_id is not None or winner_id is not None:
        resolved_winner_id = winner_id
        if resolved_winner_id is None and forfeiter_id is not None:
            resolved_winner_id = next((player_id for player_id in ids if player_id != forfeiter_id), None)
        if resolved_winner_id is None:
            return
        loser_id = forfeiter_id or next((player_id for player_id in ids if player_id != resolved_winner_id), None)
        await apply_credit_delta(resolved_winner_id, session["bet"] * 2)
        deltas[str(resolved_winner_id)] = session["bet"]
        if loser_id is not None:
            deltas[str(loser_id)] = -session["bet"]
        session["outcome"] = "win"
        session["sabaccWinnerId"] = resolved_winner_id
        session["sabaccForfeiterId"] = forfeiter_id
        if forfeiter_id is not None:
            session["log"].append(f"{sabacc_pvp_label(session, forfeiter_id)} сдался. Победил {sabacc_pvp_label(session, resolved_winner_id)}.")
        else:
            session["log"].append(f"Sabacc завершён: {sabacc_pvp_label(session, resolved_winner_id)} остался с жетонами.")
    else:
        first_wins = int(wins.get(str(ids[0]), 0))
        second_wins = int(wins.get(str(ids[1]), 0))
        if first_wins == second_wins:
            for player_id in ids:
                await apply_credit_delta(player_id, session["bet"])
                deltas[str(player_id)] = 0
            session["outcome"] = "draw"
            session["sabaccWinnerId"] = None
            session["log"].append("Sabacc завершён ничьей. Ставки возвращены.")
        else:
            winner_id = ids[0] if first_wins > second_wins else ids[1]
            loser_id = ids[1] if winner_id == ids[0] else ids[0]
            await apply_credit_delta(winner_id, session["bet"] * 2)
            deltas[str(winner_id)] = session["bet"]
            deltas[str(loser_id)] = -session["bet"]
            session["outcome"] = "win"
            session["sabaccWinnerId"] = winner_id
            session["log"].append(f"Sabacc завершён. Победил {sabacc_pvp_label(session, winner_id)}.")
    session["status"] = "finished"
    session["sabaccCreditDeltaByCharacter"] = deltas
    for player_id in ids:
        sabacc_sessions.pop(session_key(player_id, "sabacc"), None)


async def resolve_sabacc_pvp_round(session: dict[str, Any]) -> None:
    ids = [int(player_id) for player_id in session.get("sabaccPlayerIds", [])]
    if len(ids) < 2:
        return
    first_id, second_id = ids
    result = sabacc_compare(session["sabaccHands"][str(first_id)], session["sabaccHands"][str(second_id)])
    wins = session.setdefault("sabaccWinsByCharacter", {str(first_id): 0, str(second_id): 0})
    stock = session.setdefault("sabaccStockByCharacter", {})
    stock_before = {str(player_id): stock.get(str(player_id), 0) for player_id in ids}
    tax_by_character = {str(first_id): 0, str(second_id): 0}
    winner_id = None
    loser_id = None
    if result < 0:
        winner_id = first_id
        loser_id = second_id
        wins[str(first_id)] = wins.get(str(first_id), 0) + 1
        _, paid, _ = apply_sabacc_stock_tax(session, "pvp", session["sabaccHands"][str(second_id)], second_id)
        tax_by_character[str(second_id)] = paid
        session["log"].append(f"Раунд {session['sabaccRound']}: победил {sabacc_pvp_label(session, first_id)}.")
    elif result > 0:
        winner_id = second_id
        loser_id = first_id
        wins[str(second_id)] = wins.get(str(second_id), 0) + 1
        _, paid, _ = apply_sabacc_stock_tax(session, "pvp", session["sabaccHands"][str(first_id)], first_id)
        tax_by_character[str(first_id)] = paid
        session["log"].append(f"Раунд {session['sabaccRound']}: победил {sabacc_pvp_label(session, second_id)}.")
    else:
        session["log"].append(f"Раунд {session['sabaccRound']}: ничья.")
    stock_after = {str(player_id): stock.get(str(player_id), 0) for player_id in ids}
    if loser_id is not None and tax_by_character.get(str(loser_id), 0) > 0:
        session["log"].append(f"{sabacc_pvp_label(session, loser_id)} платит {tax_by_character[str(loser_id)]} жет. в банк.")
    session["sabaccRoundSettlement"] = {
        "round": session["sabaccRound"],
        "winnerId": winner_id,
        "winnerName": sabacc_pvp_label(session, winner_id) if winner_id is not None else None,
        "loserName": sabacc_pvp_label(session, loser_id) if loser_id is not None else None,
        "taxByCharacter": tax_by_character,
        "taxReasonByCharacter": {
            str(first_id): sabacc_round_tax_detail(session["sabaccHands"][str(first_id)])["reason"],
            str(second_id): sabacc_round_tax_detail(session["sabaccHands"][str(second_id)])["reason"],
        },
        "stockBeforeByCharacter": stock_before,
        "stockAfterByCharacter": stock_after,
        "potAfter": session.get("sabaccStockPot", 0),
    }
    if winner_id is not None and loser_id is not None and stock_after.get(str(loser_id), 0) <= 0:
        await finish_sabacc_pvp_session(session, winner_id=winner_id)
        return
    session["sabaccRoundPending"] = True
    session["sabaccPendingDrawByCharacter"] = {str(player_id): None for player_id in ids}
    session["sabaccRoundReadyByCharacter"] = {str(player_id): False for player_id in ids}


async def maybe_finish_sabacc_pvp_round(session: dict[str, Any]) -> None:
    ids = [int(player_id) for player_id in session.get("sabaccPlayerIds", [])]
    if len(ids) < 2:
        return
    stands = session.setdefault("sabaccStandsByCharacter", {})
    turns = session.setdefault("sabaccTurnByCharacter", {})
    if all(stands.get(str(player_id), False) or int(turns.get(str(player_id), 1)) > 3 for player_id in ids):
        await resolve_sabacc_pvp_round(session)


def advance_sabacc_pvp_turn(session: dict[str, Any], character_id: int) -> None:
    opponent_id = sabacc_pvp_opponent_id(session, character_id)
    if opponent_id is None:
        return
    if not session.setdefault("sabaccStandsByCharacter", {}).get(str(opponent_id), False) and int(session.setdefault("sabaccTurnByCharacter", {}).get(str(opponent_id), 1)) <= 3:
        session["sabaccActiveCharacterId"] = opponent_id
    elif not session["sabaccStandsByCharacter"].get(str(character_id), False) and int(session["sabaccTurnByCharacter"].get(str(character_id), 1)) <= 3:
        session["sabaccActiveCharacterId"] = character_id


async def finish_sabacc(user: dict[str, Any], session: dict[str, Any]) -> dict[str, Any]:
    result = sabacc_compare(session["player"], session["npc"])
    wins = session.setdefault("sabaccRoundWins", {"player": 0, "npc": 0})
    player_stock_before = session.get("sabaccPlayerStock", 0)
    npc_stock_before = session.get("sabaccNpcStock", 0)
    player_tax = 0
    npc_tax = 0
    winner = "draw"
    if result < 0:
        winner = "player"
        wins["player"] += 1
        _, npc_tax, _ = apply_sabacc_stock_tax(session, "npc", session["npc"])
        session["log"].append(f"Раунд {session['sabaccRound']}: победа игрока.")
    elif result > 0:
        winner = "npc"
        wins["npc"] += 1
        _, player_tax, _ = apply_sabacc_stock_tax(session, "player", session["player"])
        session["log"].append(f"Раунд {session['sabaccRound']}: победа дилера.")
    else:
        session["log"].append(f"Раунд {session['sabaccRound']}: ничья.")
    if player_tax:
        session["log"].append(f"Игрок платит {player_tax} жет. в банк.")
    if npc_tax:
        session["log"].append(f"Дилер платит {npc_tax} жет. в банк.")
    session["sabaccRoundSettlement"] = {
        "round": session["sabaccRound"],
        "winner": winner,
        "winnerName": "Игрок" if winner == "player" else "Дилер" if winner == "npc" else None,
        "loserName": "Дилер" if winner == "player" else "Игрок" if winner == "npc" else None,
        "playerTax": player_tax,
        "npcTax": npc_tax,
        "playerTaxReason": sabacc_round_tax_detail(session["player"])["reason"],
        "npcTaxReason": sabacc_round_tax_detail(session["npc"])["reason"],
        "playerStockBefore": player_stock_before,
        "playerStockAfter": session.get("sabaccPlayerStock", 0),
        "npcStockBefore": npc_stock_before,
        "npcStockAfter": session.get("sabaccNpcStock", 0),
        "potAfter": session.get("sabaccStockPot", 0),
    }
    stock_finished = (result < 0 and session.get("sabaccNpcStock", 0) <= 0) or (result > 0 and session.get("sabaccPlayerStock", 0) <= 0)
    if stock_finished:
        outcome = "win" if result < 0 else "lose"
        payout = session["bet"] * 2 if outcome == "win" else session["bet"] if outcome == "draw" else 0
        if payout:
            await apply_credit_delta(session["characterId"], payout)
        session["status"] = "finished"
        session["outcome"] = outcome
        session["creditDelta"] = session["bet"] if outcome == "win" else 0 if outcome == "draw" else -session["bet"]
        sabacc_sessions.pop(session_key(session["characterId"], "sabacc"), None)
        return sabacc_response(session, await get_character(user))
    session["sabaccRoundPending"] = True
    session["sabaccPendingDraw"] = None
    return sabacc_response(session, await get_character(user))


@app.post("/api/minigames/sabacc")
async def sabacc(dto: SabaccDto, user: dict[str, Any] = Depends(authenticate)) -> dict[str, Any]:
    character = await require_character(user)
    key = session_key(character["id"], "sabacc")
    if dto.action == "start":
        if dto.bet is None:
            raise HTTPException(status_code=400, detail="Ставка обязательна для начала партии")
        if dto.bet > character["credits"]:
            raise HTTPException(status_code=400, detail="Недостаточно кредитов для ставки")
        sabacc_sessions.pop(key, None)
        for bet_key, waiting_session in list(waiting_sabacc_sessions.items()):
            if character["id"] in waiting_session.get("sabaccPlayerIds", []):
                waiting_sabacc_sessions.pop(bet_key, None)
        if dto.opponentMode == "player":
            waiting = waiting_sabacc_sessions.get(dto.bet)
            if waiting and waiting.get("status") == "active" and waiting.get("sabaccWaitingForOpponent") and character["id"] not in waiting.get("sabaccPlayerIds", []):
                if dto.lobbyIntent != "join":
                    raise HTTPException(status_code=400, detail="Sabacc-стол с такой ставкой уже ждёт игрока. Выбери его в списке или измени ставку.")
                await apply_credit_delta(character["id"], -dto.bet)
                first_id = int(waiting["sabaccPlayerIds"][0])
                second_id = int(character["id"])
                waiting["sabaccPlayerIds"] = [first_id, second_id]
                waiting["sabaccHands"][str(second_id)] = sabacc_new_hand()
                waiting["sabaccWinsByCharacter"][str(second_id)] = 0
                waiting["sabaccTurnByCharacter"][str(second_id)] = 1
                waiting["sabaccStandsByCharacter"][str(second_id)] = False
                waiting["sabaccStockByCharacter"][str(second_id)] = 8
                waiting.setdefault("sabaccPendingDrawByCharacter", {})[str(second_id)] = None
                waiting["sabaccShiftTokensByCharacter"][str(second_id)] = sabacc_new_shift_tokens()
                waiting.setdefault("sabaccRoundReadyByCharacter", {})[str(second_id)] = False
                waiting["sabaccWaitingForOpponent"] = False
                waiting["sabaccActiveCharacterId"] = first_id
                waiting.setdefault("sabaccPlayerNames", {})[str(second_id)] = character["name"]
                waiting["log"].append(f"{character['name']} присоединяется. Sabacc начался.")
                sabacc_sessions[session_key(second_id, "sabacc")] = waiting
                waiting_sabacc_sessions.pop(dto.bet, None)
                await emit_sabacc_updates(waiting)
                return sabacc_response(waiting, await get_character(user))

            await apply_credit_delta(character["id"], -dto.bet)
            session = {
                "characterId": character["id"],
                "game": "sabacc",
                "bet": dto.bet,
                "status": "active",
                "creditDelta": -dto.bet,
                "player": sabacc_new_hand(),
                "npc": sabacc_new_hand(),
                "sabaccOpponentMode": "player",
                "sabaccWaitingForOpponent": True,
                "sabaccPlayerIds": [character["id"]],
                "sabaccHands": {str(character["id"]): sabacc_new_hand()},
                "sabaccWinsByCharacter": {str(character["id"]): 0},
                "sabaccTurnByCharacter": {str(character["id"]): 1},
                "sabaccStandsByCharacter": {str(character["id"]): False},
                "sabaccStockByCharacter": {str(character["id"]): 8},
                "sabaccPendingDrawByCharacter": {str(character["id"]): None},
                "sabaccShiftTokensByCharacter": {str(character["id"]): sabacc_new_shift_tokens()},
                "sabaccRoundReadyByCharacter": {str(character["id"]): False},
                "sabaccSpectatorIds": [],
                "sabaccPlayerNames": {str(character["id"]): character["name"]},
                "sabaccActiveCharacterId": character["id"],
                "sabaccRound": 1,
                "sabaccStockPot": 0,
                "sabaccDiscards": sabacc_new_discards(),
                "log": [f"Ставка внесена: {dto.bet} кредитов.", "Ожидание второго игрока в Sabacc."],
            }
            sabacc_sessions[key] = session
            waiting_sabacc_sessions[dto.bet] = session
            await emit_sabacc_updates(session)
            return sabacc_response(session, await get_character(user))

        await apply_credit_delta(character["id"], -dto.bet)
        session = {
            "characterId": character["id"],
            "bet": dto.bet,
            "status": "active",
            "creditDelta": -dto.bet,
            "player": sabacc_new_hand(),
            "npc": sabacc_new_hand(),
            "sabaccRound": 1,
            "sabaccRoundWins": {"player": 0, "npc": 0},
            "sabaccTurn": 1,
            "sabaccPlayerStock": 8,
            "sabaccNpcStock": 8,
            "sabaccStockPot": 0,
            "sabaccDiscards": sabacc_new_discards(),
            "sabaccShiftTokens": sabacc_new_shift_tokens(),
            "sabaccNpcProfile": sabacc_npc_profile(),
            "sabaccCheatRisk": 35,
            "sabaccPlayerStands": False,
            "sabaccNpcStands": False,
            "sabaccPendingDraw": None,
            "sabaccRoundPending": False,
            "log": [f"Ставка внесена: {dto.bet} кредитов.", "Раунд 1 Sabacc начался."],
        }
        sabacc_sessions[key] = session
        return sabacc_response(session, await get_character(user))
    session = require_sabacc_session(character["id"])
    if dto.action == "status":
        return sabacc_response(session, character)
    if not session or session["status"] != "active":
        raise HTTPException(status_code=400, detail="Нет активной партии. Сначала начни новую раздачу.")
    if session.get("sabaccOpponentMode") == "player":
        if session.get("sabaccWaitingForOpponent"):
            raise HTTPException(status_code=400, detail="Ожидание второго игрока.")
        if session.get("sabaccRoundPending"):
            if dto.action != "nextRound":
                raise HTTPException(status_code=400, detail="Раунд завершён. Перейди к следующему раунду.")
            player_ids = [int(player_id) for player_id in session.get("sabaccPlayerIds", [])]
            ready = session.setdefault("sabaccRoundReadyByCharacter", {str(player_id): False for player_id in player_ids})
            if not ready.get(str(character["id"]), False):
                ready[str(character["id"])] = True
                session["log"].append(f"{sabacc_pvp_label(session, character['id'])} готов к следующему раунду.")
            if player_ids and all(ready.get(str(player_id), False) for player_id in player_ids):
                start_next_sabacc_pvp_round(session)
            await emit_sabacc_updates(session)
            return sabacc_response(session, character)
        if session.get("sabaccActiveCharacterId") != character["id"]:
            raise HTTPException(status_code=400, detail="Сейчас ход соперника.")
        hand = session.setdefault("sabaccHands", {}).setdefault(str(character["id"]), sabacc_new_hand())
        pending_by_character = session.setdefault("sabaccPendingDrawByCharacter", {})
        pending = pending_by_character.get(str(character["id"]))
        if dto.action == "useShiftToken":
            if not dto.shiftToken:
                raise HTTPException(status_code=400, detail="shiftToken обязателен")
            tokens = session.setdefault("sabaccShiftTokensByCharacter", {}).setdefault(str(character["id"]), sabacc_new_shift_tokens())
            if tokens.get(dto.shiftToken):
                raise HTTPException(status_code=400, detail="Shift Token уже использован")
            tokens[dto.shiftToken] = True
            if dto.shiftToken == "freeDraw":
                suit = dto.suit or "sand"
                hand[suit] = sabacc_card(suit)
            elif dto.shiftToken == "taxOpponent":
                opponent_id = sabacc_pvp_opponent_id(session, character["id"])
                if opponent_id is not None:
                    stock = session.setdefault("sabaccStockByCharacter", {})
                    stock[str(opponent_id)] = max(0, stock.get(str(opponent_id), 8) - 1)
                    session["sabaccStockPot"] = session.get("sabaccStockPot", 0) + 1
            elif dto.shiftToken == "refundChip" and session.get("sabaccStockPot", 0) > 0:
                session["sabaccStockPot"] -= 1
                stock = session.setdefault("sabaccStockByCharacter", {})
                stock[str(character["id"])] = stock.get(str(character["id"]), 8) + 1
            elif dto.shiftToken == "peekTop":
                session.setdefault("sabaccPeekByCharacter", {})[str(character["id"])] = {
                    "sand": sabacc_card("sand"),
                    "blood": sabacc_card("blood"),
                }
            elif dto.shiftToken == "rerollImpostor":
                suit = sabacc_reroll_impostor(hand)
                if suit is None:
                    raise HTTPException(status_code=400, detail="В руке нет Impostor для переброса")
            session["log"].append(f"{sabacc_pvp_label(session, character['id'])} использует Shift Token: {dto.shiftToken}.")
            await emit_sabacc_updates(session)
            return sabacc_response(session, character)
        if dto.action == "cheatSwap":
            if pending:
                raise HTTPException(status_code=400, detail="Сначала выбери текущую или новую карту")
            caught = random.randint(1, 100) <= session.get("sabaccCheatRisk", 35)
            if caught:
                stock = session.setdefault("sabaccStockByCharacter", {})
                key = str(character["id"])
                penalty = min(stock.get(key, 0), 2)
                stock[key] = stock.get(key, 0) - penalty
                session["sabaccStockPot"] = session.get("sabaccStockPot", 0) + penalty
                session["log"].append(f"{sabacc_pvp_label(session, character['id'])} пойман на мухлеже и платит {penalty} жет.")
            else:
                sabacc_cheat_swap_hand(hand)
            await emit_sabacc_updates(session)
            return sabacc_response(session, character)
        if dto.action in ("drawSand", "drawBlood", "drawSandDiscard", "drawBloodDiscard"):
            if session.setdefault("sabaccStandsByCharacter", {}).get(str(character["id"]), False):
                raise HTTPException(status_code=400, detail="После паса нельзя менять карты")
            if pending:
                raise HTTPException(status_code=400, detail="Сначала выбери текущую или новую карту")
            suit = "sand" if "Sand" in dto.action else "blood"
            source = "discard" if dto.action.endswith("Discard") else "deck"
            pending_by_character[str(character["id"])] = sabacc_pending_card(session, suit, source, "pvp", character["id"])
            source_label = "из открытого сброса" if source == "discard" else "из закрытой колоды"
            session["log"].append(f"{sabacc_pvp_label(session, character['id'])} берёт карту {suit} {source_label}. Нужно выбрать карту.")
            await emit_sabacc_updates(session)
            return sabacc_response(session, character)
        if dto.action in ("keepDraw", "takeDraw"):
            if not pending:
                raise HTTPException(status_code=400, detail="Нет карты для выбора")
            suit = pending["suit"]
            if dto.action == "takeDraw":
                resolve_sabacc_pending_choice(session, hand, pending, True)
                session["log"].append(f"{sabacc_pvp_label(session, character['id'])} оставляет новую карту {suit}.")
            else:
                resolve_sabacc_pending_choice(session, hand, pending, False)
                session["log"].append(f"{sabacc_pvp_label(session, character['id'])} оставляет текущую карту {suit}.")
            pending_by_character[str(character["id"])] = None
            turns = session.setdefault("sabaccTurnByCharacter", {})
            turns[str(character["id"])] = int(turns.get(str(character["id"],), 1)) + 1
            advance_sabacc_pvp_turn(session, character["id"])
            await maybe_finish_sabacc_pvp_round(session)
            await emit_sabacc_updates(session)
            return sabacc_response(session, character)
        if dto.action == "stand":
            if pending:
                raise HTTPException(status_code=400, detail="Сначала выбери текущую или новую карту")
            session.setdefault("sabaccStandsByCharacter", {})[str(character["id"])] = True
            session["log"].append(f"{sabacc_pvp_label(session, character['id'])} пасует в Sabacc.")
            mark_sabacc_pass_event(session, character["id"])
            advance_sabacc_pvp_turn(session, character["id"])
            await maybe_finish_sabacc_pvp_round(session)
            await emit_sabacc_updates(session)
            return sabacc_response(session, character)
        raise HTTPException(status_code=400, detail="Неизвестное действие Sabacc")
    if session.get("sabaccRoundPending"):
        if dto.action != "nextRound":
            raise HTTPException(status_code=400, detail="Раунд завершён. Перейди к следующему раунду.")
        start_next_sabacc_round(session)
        return sabacc_response(session, character)
    if dto.action == "useShiftToken":
        if not dto.shiftToken:
            raise HTTPException(status_code=400, detail="shiftToken обязателен")
        if session["sabaccShiftTokens"].get(dto.shiftToken):
            raise HTTPException(status_code=400, detail="Shift Token уже использован")
        session["sabaccShiftTokens"][dto.shiftToken] = True
        if dto.shiftToken == "freeDraw":
            suit = dto.suit or "sand"
            session["player"][suit] = sabacc_card(suit)
        elif dto.shiftToken == "taxOpponent":
            session["sabaccNpcStock"] = max(0, session["sabaccNpcStock"] - 1)
            session["sabaccStockPot"] += 1
        elif dto.shiftToken == "refundChip" and session["sabaccStockPot"] > 0:
            session["sabaccStockPot"] -= 1
            session["sabaccPlayerStock"] += 1
        elif dto.shiftToken == "peekTop":
            session["sabaccPeek"] = {"sand": sabacc_card("sand"), "blood": sabacc_card("blood")}
        elif dto.shiftToken == "rerollImpostor":
            suit = sabacc_reroll_impostor(session["player"])
            if suit is None:
                raise HTTPException(status_code=400, detail="В руке нет Impostor для переброса")
        session["log"].append(f"Использован Shift Token: {dto.shiftToken}.")
        return sabacc_response(session, character)
    if dto.action == "cheatSwap":
        if session.get("sabaccPendingDraw"):
            raise HTTPException(status_code=400, detail="Сначала выбери текущую или новую карту")
        caught = random.randint(1, 100) <= session.get("sabaccCheatRisk", 35)
        if caught:
            penalty = min(session.get("sabaccPlayerStock", 0), 2)
            session["sabaccPlayerStock"] -= penalty
            session["sabaccStockPot"] += penalty
            session["log"].append(f"Игрок пойман на мухлеже и платит {penalty} жет.")
        else:
            sabacc_cheat_swap_hand(session["player"])
        return sabacc_response(session, character)
    if dto.action in ("drawSand", "drawBlood", "drawSandDiscard", "drawBloodDiscard"):
        if session.get("sabaccPendingDraw"):
            raise HTTPException(status_code=400, detail="Сначала выбери текущую или новую карту")
        if session.get("sabaccPlayerStands"):
            raise HTTPException(status_code=400, detail="После паса нельзя менять карты")
        suit = "sand" if "Sand" in dto.action else "blood"
        source = "discard" if dto.action.endswith("Discard") else "deck"
        session["sabaccPendingDraw"] = sabacc_pending_card(session, suit, source, "player")
        source_label = "из открытого сброса" if source == "discard" else "из закрытой колоды"
        session["log"].append(f"Игрок берёт карту {suit} {source_label}. Нужно выбрать карту.")
        return sabacc_response(session, character)
    if dto.action in ("keepDraw", "takeDraw"):
        pending = session.get("sabaccPendingDraw")
        if not pending:
            raise HTTPException(status_code=400, detail="Нет карты для выбора")
        suit = pending["suit"]
        if dto.action == "takeDraw":
            resolve_sabacc_pending_choice(session, session["player"], pending, True)
            session["log"].append(f"Игрок оставляет новую карту {suit}.")
        else:
            resolve_sabacc_pending_choice(session, session["player"], pending, False)
            session["log"].append(f"Игрок оставляет текущую карту {suit}.")
        session["sabaccPendingDraw"] = None
        session["sabaccTurn"] += 1
        sabacc_npc_tick(session)
        if session["sabaccTurn"] > 3:
            return await finish_sabacc(user, session)
        return sabacc_response(session, character)
    if dto.action == "stand":
        if session.get("sabaccPendingDraw"):
            raise HTTPException(status_code=400, detail="Сначала выбери текущую или новую карту")
        session["sabaccPlayerStands"] = True
        session["log"].append("Игрок пасует в Sabacc.")
        return await finish_sabacc(user, session)
    return sabacc_response(session, character)


@app.get("/api/minigames/sabacc/lobby")
async def sabacc_lobby(user: dict[str, Any] = Depends(authenticate)) -> list[dict[str, Any]]:
    character = await require_character(user)
    rows: list[dict[str, Any]] = []
    for bet, session in sorted(waiting_sabacc_sessions.items(), key=lambda item: item[0]):
        if session.get("status") != "active" or not session.get("sabaccWaitingForOpponent"):
            continue
        host_id = int(session.get("sabaccPlayerIds", [0])[0])
        host = await fetchrow("select id, name from characters where id = $1", host_id)
        rows.append(
            {
                "id": f"sabacc:{bet}:{host_id}",
                "bet": bet,
                "hostCharacterId": host_id,
                "hostName": host["name"] if host else f"Игрок {host_id}",
                "players": len(session.get("sabaccPlayerIds", [])),
                "maxPlayers": 2,
                "isMine": host_id == character["id"],
                "state": "waiting",
                "opponentName": None,
                "spectators": len(session.get("sabaccSpectatorIds", [])),
                "canWatch": False,
                "isSpectating": character["id"] in session.get("sabaccSpectatorIds", []),
            }
        )
    for session in active_sabacc_pvp_sessions():
        if session.get("status") != "active" or session.get("sabaccWaitingForOpponent"):
            continue
        player_ids = [int(player_id) for player_id in session.get("sabaccPlayerIds", [])]
        if not player_ids:
            continue
        host_id = player_ids[0]
        opponent_id = player_ids[1] if len(player_ids) > 1 else None
        host = await fetchrow("select id, name from characters where id = $1", host_id)
        opponent = await fetchrow("select id, name from characters where id = $1", opponent_id) if opponent_id else None
        spectator_ids = [int(spectator_id) for spectator_id in session.get("sabaccSpectatorIds", [])]
        rows.append(
            {
                "id": f"sabacc:active:{host_id}",
                "bet": session["bet"],
                "hostCharacterId": host_id,
                "hostName": host["name"] if host else f"Игрок {host_id}",
                "opponentName": opponent["name"] if opponent else None,
                "players": len(player_ids),
                "maxPlayers": 2,
                "isMine": character["id"] in player_ids,
                "state": "active",
                "spectators": len(spectator_ids),
                "canWatch": character["id"] not in player_ids,
                "isSpectating": character["id"] in spectator_ids,
            }
        )
    return rows


@app.post("/api/minigames/sabacc/spectate/{host_character_id}")
async def spectate_sabacc(host_character_id: int, user: dict[str, Any] = Depends(authenticate)) -> dict[str, Any]:
    character = await require_character(user)
    session = sabacc_sessions.get(session_key(host_character_id, "sabacc"))
    if not session or session.get("sabaccOpponentMode") != "player":
        raise HTTPException(status_code=404, detail="Матч Sabacc не найден.")
    if session.get("status") != "active" or session.get("sabaccWaitingForOpponent"):
        raise HTTPException(status_code=400, detail="Этот стол пока нельзя смотреть.")
    player_ids = [int(player_id) for player_id in session.get("sabaccPlayerIds", [])]
    if character["id"] not in player_ids:
        spectators = session.setdefault("sabaccSpectatorIds", [])
        if character["id"] not in spectators:
            spectators.append(character["id"])
            session.setdefault("log", []).append(f"{character['name']} подключается к просмотру раунда {session.get('sabaccRound', 1)}.")
            await emit_sabacc_updates(session)
    return sabacc_response(session, character)


@app.post("/api/minigames/sabacc/spectate/leave/{host_character_id}")
async def leave_sabacc_spectate(host_character_id: int, user: dict[str, Any] = Depends(authenticate)) -> dict[str, str]:
    character = await require_character(user)
    session = sabacc_sessions.get(session_key(host_character_id, "sabacc"))
    if session and session.get("sabaccOpponentMode") == "player":
        spectators = session.setdefault("sabaccSpectatorIds", [])
        session["sabaccSpectatorIds"] = [spectator_id for spectator_id in spectators if int(spectator_id) != character["id"]]
    return {"status": "ok"}


@app.post("/api/minigames/sabacc/surrender")
async def surrender_sabacc(user: dict[str, Any] = Depends(authenticate)) -> dict[str, Any]:
    character = await require_character(user)
    session = require_sabacc_session(character["id"])
    if session.get("sabaccOpponentMode") != "player":
        session["log"].append("Игрок сдался в Sabacc.")
        session["status"] = "finished"
        session["outcome"] = "lose"
        session["creditDelta"] = -session["bet"]
        sabacc_sessions.pop(session_key(character["id"], "sabacc"), None)
        return sabacc_response(session, character)
    if session.get("sabaccWaitingForOpponent"):
        waiting_sabacc_sessions.pop(session["bet"], None)
        sabacc_sessions.pop(session_key(character["id"], "sabacc"), None)
        session["status"] = "finished"
        session["outcome"] = "lose"
        session["sabaccForfeiterId"] = character["id"]
        session["sabaccWinnerId"] = None
        session["sabaccCreditDeltaByCharacter"] = {str(character["id"]): -session["bet"]}
        session["log"].append("Sabacc-стол закрыт до начала матча.")
        return sabacc_response(session, character)
    await finish_sabacc_pvp_session(session, forfeiter_id=character["id"])
    await emit_sabacc_updates(session)
    return sabacc_response(session, character)


asgi_app = socketio.ASGIApp(sio, other_asgi_app=app, socketio_path="socket.io")
