import { Injectable } from '@nestjs/common';
import { assertValid } from '../../common/http-errors';
import { DatabaseService } from '../../database/database.service';
import { AuthenticatedUser } from '../auth/auth.types';
import { CharactersService } from '../characters/characters.service';

@Injectable()
export class ChatService {
  constructor(
    private readonly db: DatabaseService,
    private readonly characters: CharactersService,
  ) {}

  async listLocal(user: AuthenticatedUser) {
    const character = await this.characters.requireMine(user);
    const result = await this.db.query(
      `
        select planet_chat_messages.*, characters.name as character_name
        from planet_chat_messages
        join characters on characters.id = planet_chat_messages.character_id
        where planet_chat_messages.planet_id = $1
        order by planet_chat_messages.created_at desc
        limit 50
      `,
      [character.planet_id],
    );
    return result.rows.reverse();
  }

  async postLocal(user: AuthenticatedUser, message: string) {
    const character = await this.characters.requireMine(user);
    const text = message?.trim() ?? '';
    assertValid(text.length > 0, 'Сообщение обязательно');
    assertValid(text.length <= 280, 'Message must be 280 characters or less');

    const result = await this.db.query(
      `
        with inserted as (
          insert into planet_chat_messages (planet_id, character_id, message)
          values ($1, $2, $3)
          returning *
        )
        select inserted.*, characters.name as character_name
        from inserted
        join characters on characters.id = inserted.character_id
      `,
      [character.planet_id, character.id, text],
    );

    return result.rows[0];
  }
}
