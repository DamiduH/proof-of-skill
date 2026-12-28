/** The 25 districts, by province order. */
export const DISTRICTS = [
  'Colombo', 'Gampaha', 'Kalutara', 'Kandy', 'Matale', 'Nuwara Eliya', 'Galle', 'Matara', 'Hambantota',
  'Jaffna', 'Kilinochchi', 'Mannar', 'Vavuniya', 'Mullaitivu', 'Batticaloa', 'Ampara', 'Trincomalee',
  'Kurunegala', 'Puttalam', 'Anuradhapura', 'Polonnaruwa', 'Badulla', 'Monaragala', 'Ratnapura', 'Kegalle',
] as const

/** The districts in the worker's language. The English name is what is stored. */
export const DISTRICT_NAMES: Record<(typeof DISTRICTS)[number], { si: string; ta: string }> = {
  Colombo: { si: 'කොළඹ', ta: 'கொழும்பு' },
  Gampaha: { si: 'ගම්පහ', ta: 'கம்பஹா' },
  Kalutara: { si: 'කළුතර', ta: 'களுத்துறை' },
  Kandy: { si: 'මහනුවර', ta: 'கண்டி' },
  Matale: { si: 'මාතලේ', ta: 'மாத்தளை' },
  'Nuwara Eliya': { si: 'නුවරඑළිය', ta: 'நுவரெலியா' },
  Galle: { si: 'ගාල්ල', ta: 'காலி' },
  Matara: { si: 'මාතර', ta: 'மாத்தறை' },
  Hambantota: { si: 'හම්බන්තොට', ta: 'அம்பாந்தோட்டை' },
  Jaffna: { si: 'යාපනය', ta: 'யாழ்ப்பாணம்' },
  Kilinochchi: { si: 'කිලිනොච්චි', ta: 'கிளிநொச்சி' },
  Mannar: { si: 'මන්නාරම', ta: 'மன்னார்' },
  Vavuniya: { si: 'වවුනියාව', ta: 'வவுனியா' },
  Mullaitivu: { si: 'මුලතිව්', ta: 'முல்லைத்தீவு' },
  Batticaloa: { si: 'මඩකලපුව', ta: 'மட்டக்களப்பு' },
  Ampara: { si: 'අම්පාර', ta: 'அம்பாறை' },
  Trincomalee: { si: 'ත්‍රිකුණාමලය', ta: 'திருகோணமலை' },
  Kurunegala: { si: 'කුරුණෑගල', ta: 'குருநாகல்' },
  Puttalam: { si: 'පුත්තලම', ta: 'புத்தளம்' },
  Anuradhapura: { si: 'අනුරාධපුරය', ta: 'அனுராதபுரம்' },
  Polonnaruwa: { si: 'පොළොන්නරුව', ta: 'பொலன்னறுவை' },
  Badulla: { si: 'බදුල්ල', ta: 'பதுளை' },
  Monaragala: { si: 'මොණරාගල', ta: 'மொனராகலை' },
  Ratnapura: { si: 'රත්නපුරය', ta: 'இரத்தினபுரி' },
  Kegalle: { si: 'කෑගල්ල', ta: 'கேகாலை' },
}
