// Aircraft detection utilities

export interface AircraftInfo {
  type: 'helicopter' | 'aircraft';
  iconPath: string;
}

/**
 * Determines if the aircraft is a helicopter or airplane based on aircraft name/model
 */
export function getAircraftType(aircraftName: string): AircraftInfo {
  const name = aircraftName.toLowerCase();

  // Common helicopter identifiers
  const helicopterKeywords = [
    'helicopter', 'heli', 'chopper',
    'cabri', 'robinson', 'bell', 'airbus h', 'eurocopter',
    'apache', 'chinook', 'blackhawk', 'huey', 'cobra',
    'sea hawk', 'seahawk', 'little bird', 'kiowa',
    'ec120', 'ec130', 'ec135', 'ec145', 'h125', 'h130', 'h135', 'h145',
    'r22', 'r44', 'r66', // Robinson models
    'uh-', 'ah-', 'ch-', 'mh-', 'hh-', // Military helicopter prefixes
    'as350', 'as355', 'as365', // Airbus/Eurocopter models
    'md500', 'md520', 'md530', // MD Helicopters
    'ka-', 'mi-', // Russian helicopters
    'gazelle', 'lynx', 'merlin', 'wildcat', // European helicopters
    's-70', 's-76', 's-92', // Sikorsky models
    'aw139', 'aw169', 'aw609', // AgustaWestland
  ];

  // Check if any helicopter keyword is found in the aircraft name
  const isHelicopter = helicopterKeywords.some(keyword =>
    name.includes(keyword)
  );

  if (isHelicopter) {
    return {
      type: 'helicopter',
      iconPath: './heli.png'
    };
  } else {
    return {
      type: 'aircraft',
      iconPath: './aircraft.png'
    };
  }
}

/**
 * Gets the correct rotation offset for the aircraft icon
 * PNG assets are oriented with "up" as the flight direction
 */
export function getIconRotation(heading: number): number {
  // If the PNG icon has "up" as flight direction, no offset needed
  // Just use the heading directly
  return heading;
}