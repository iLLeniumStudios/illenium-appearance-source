// Names of the game's heritage faces (head blend indices 0-45), as the GTA Online creator shows them
const PARENT_NAMES = [
  'Benjamin', 'Daniel', 'Joshua', 'Noah', 'Andrew', 'Juan', 'Alex', 'Isaac', 'Evan', 'Ethan', 'Vincent',
  'Angel', 'Diego', 'Adrian', 'Gabriel', 'Michael', 'Santiago', 'Kevin', 'Louis', 'Samuel', 'Anthony',
  'Hannah', 'Audrey', 'Jasmine', 'Giselle', 'Amelia', 'Isabella', 'Zoe', 'Ava', 'Camila', 'Violet',
  'Sophia', 'Evelyn', 'Nicole', 'Ashley', 'Grace', 'Brianna', 'Natalie', 'Olivia', 'Elizabeth', 'Charlotte',
  'Emma', 'Claude', 'Niko', 'John', 'Misty',
];

/** "Hannah", or the number for faces past the base game's (addon heritage) */
export const parentName = (index: number): string => PARENT_NAMES[index] ?? `#${index}`;
