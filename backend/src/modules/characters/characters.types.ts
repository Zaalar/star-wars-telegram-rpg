export interface Character {
  id: number;
  user_id: number;
  planet_id: number;
  name: string;
  level: number;
  exp: number;
  energy: number;
  max_energy: number;
  hp: number;
  max_hp: number;
  credits: number;
  premium_currency: number;
  alignment: number;
  strength: number;
  endurance: number;
  luck: number;
  agility: number;
  energy_updated_at: Date;
  created_at: Date;
}
