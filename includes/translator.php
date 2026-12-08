<?php
// Sinhala -> English indexing helper for server-side SQLite bilingual search

function translateToEnglishSearch(?string $text): string
{
    if ($text === null || $text === '') {
        return '';
    }

    static $townMap = [
        "කොළඹ (පිටකොටුව)" => "Colombo (Pettah)",
        "කොළඹ" => "Colombo",
        "පිටකොටුව" => "Pettah",
        "පිටකොටුව බැස්ටියන් මාවත" => "Pettah Bastian Mawatha",
        "පිටකොටුව මධ්‍යම බස් නැවතුම්පොළ (CBS)" => "Pettah Central Bus Stand (CBS)",
        "මහනුවර" => "Kandy",
        "මාතලේ" => "Matale",
        "කෑගල්ල" => "Kegalle",
        "මාවනැල්ල" => "Mawanella",
        "අනුරාධපුර" => "Anuradhapura",
        "වව්නියාව" => "Vavuniya",
        "යාපනය" => "Jaffna",
        "ත්‍රිකුණාමලය" => "Trincomalee",
        "ගාල්ල" => "Galle",
        "කරාපිටිය" => "Karapitiya",
        "කතරගම" => "Kataragama",
        "ඇල්පිටිය" => "Elpitiya",
        "අම්බලන්ගොඩ" => "Ambalangoda",
        "දෙනියාය" => "Deniyaya",
        "නෙළුව" => "Neluwa",
        "බදුල්ල" => "Badulla",
        "මොනරාගල" => "Monaragala",
        "දෙහිඅත්තකණ්ඩිය" => "Dehiattakandiya",
        "අරලගංවිල" => "Aralaganwila",
        "වැලිකන්ද" => "Welikanda",
        "කුරුලුබැද්ද" => "Kurulubedda",
        "හැටන්" => "Hatton",
        "බලංගොඩ" => "Balangoda",
        "පඹහින්න" => "Pambahinna",
        "සබරගමුව විශ්වවිද්‍යාලය" => "Sabaragamuwa University",
        "පානදුර" => "Panadura",
        "මීගමුව" => "Negombo",
        "හොරණ" => "Horana",
        "කටුනායක" => "Katunayake",
        "අලුත්ගම" => "Aluthgama",
        "හලාවත" => "Chilaw",
        "මාකුඹුර" => "Makumbura",
        "කඩවත" => "Kadawatha",
        "කඩුවෙල" => "Kaduwela",
        "නුගේගොඩ" => "Nugegoda",
        "මහරගම" => "Maharagama",
        "මහරගම අපේක්ෂා රෝහල" => "Apeksha Hospital Maharagama",
        "ඇඹිලිපිටිය" => "Embilipitiya",
        "පැල්මඩුල්ල" => "Pelmadulla",
        "රත්නපුර" => "Ratnapura",
        "ඇහැලියගොඩ" => "Eheliyagoda",
        "අවිස්සාවේල්ල" => "Avissawella",
        "කළුඅග්ගල" => "Kaluaggala",
        "හංවැල්ල" => "Hanwella",
        "තණමල්විල" => "Thanamalwila",
        "තිස්සමහාරාම" => "Tissamaharama",
        "හම්බන්තොට" => "Hambantota",
        "අම්බලන්තොට" => "Ambalantota",
        "නෝනාගම" => "Nonagama",
        "හුංගම" => "Hungama",
        "රන්න" => "Ranna",
        "තංගල්ල" => "Tangalle",
        "දික්වැල්ල" => "Dikwella",
        "වැලිගම" => "Weligama",
        "මාතර" => "Matara",
        "මිද්දෙණිය" => "Middeniya",
        "වලස්මුල්ල" => "Walasmulla",
        "හක්මණ" => "Hakmana",
        "සූරියවැව" => "Sooriyawewa",
        "පදලංගල" => "Padalangala",
        "මොරකැටිය" => "Moraketiya",
        "උඩවලව" => "Udawalawa",
        "කොලොන්න" => "Kolonna",
        "කලවාන" => "Kalawana",
        "මතුගම" => "Mathugama",
        "බණ්ඩාරගම" => "Bandaragama",
        "කළුතර" => "Kalutara",
        "ඉංගිරිය" => "Ingiriya",
        "ගොඩකවෙල" => "Godakawela",
        "පල්ලෙබැද්ද" => "Pallebedda",
        "කහවත්ත" => "Kahawatta",
        "මාදම්පෙ" => "Madampe",
        "කුරුණෑගල" => "Kurunegala",
        "දඹුල්ල" => "Dambulla",
        "මිහින්තලේ" => "Mihintale",
        "කිලිනොච්චි" => "Kilinochchi",
        "චාවකච්චේරි" => "Chavakachcheri",
        "එප්පාවල" => "Eppawala",
        "තලාව" => "Thalawa",
        "පොළොන්නරුව" => "Polonnaruwa",
        "මින්නේරිය" => "Minneriya",
        "කදුරුවෙල" => "Kaduruwela",
        "මනම්පිටිය" => "Manampitiya",
        "කන්තලේ" => "Kanthale",
        "හබරණ" => "Habarana",
        "බිබිල" => "Bibile",
        "මහියංගනය" => "Mahiyanganaya",
        "වැල්ලවාය" => "Wellawaya",
        "බුත්තල" => "Buttala",
        "ඇල්ල" => "Ella",
        "ගම්පහ" => "Gampaha",
        "නිට්ටඹුව" => "Nittambuwa",
        "වේයන්ගොඩ" => "Veyangoda",
        "බොරැල්ල" => "Borella",
        "බත්තරමුල්ල" => "Battaramulla",
        "පෑලියගොඩ" => "Peliyagoda",
        "හෝමාගම" => "Homagama",
        "කොට්ටාව" => "Kottawa",
        "කටුවන" => "Katuwana",
        "තෝරකොළයාය" => "Thorakolayaya",
        "අඟුණුකොළපැලැස්ස" => "Agunukolapelessa",
        "බෙලිඅත්ත" => "Beliatta",
        "වීරකැටිය" => "Weeraketiya",
        "ඌරුබොක්ක" => "Urubokka",
        "සෙවනගල" => "Sewanagala",
        "බරවකුඹුක" => "Barawakumbuka",
        "රෝහල" => "Hospital",
        "කුඹුගොඩආර" => "Kumbugodaara",
        "නවනගරය" => "New Town",
        "පරණ පාර" => "Low-Level Road",
        "අලුත් පාර" => "High-Level Road",
        "අධිවේගී" => "Expressway",
    ];

    static $phraseMap = [
        "හරහා" => "via",
        "සිට" => "from",
        "දක්වා" => "to",
        "ඉරිදා හැර" => "Except Sundays",
        "සෙනසුරාදා හැර" => "Except Saturdays",
        "සතියේ දින" => "Weekdays only",
        "සෙනසුරාදා පමණි" => "Saturdays only",
        "ඉරිදා පමණි" => "Sundays only",
        "අර්ධ සුඛෝපභෝගී සේවාව" => "Semi-Luxury Service",
        "සුඛෝපභෝගී සේවාව" => "Luxury Service",
        "සාමාන්‍ය සේවා" => "Normal Service",
        "තාවකාලික" => "Temporary",
        "පරණ පාර ඔස්සේ" => "via Low-Level Road",
        "අලුත් පාර ඔස්සේ" => "via High-Level Road",
        "දක්ෂිණ අධිවේගී මාර්ගය ඔස්සේ" => "via Southern Expressway",
        "අධිවේගී මාර්ගය ඔස්සේ" => "via Southern Expressway",
        "බරවකුඹුක හුවමාරුව ඔස්සේ" => "via Barawakumbuka Interchange",
        "පෑලියගොඩ හුවමාරුව" => "Peliyagoda Interchange",
        "කොට්ටාව හුවමාරුව" => "Kottawa Interchange",
        "කඩුවෙල හුවමාරුව" => "Kaduwela Interchange",
        "අඟුණුකොළපැලැස්ස හුවමාරුව" => "Agunukolapelessa Interchange",
        "පිටත්වේ" => "departs",
        "පැමිණේ" => "arrives",
    ];

    $translated = strtr($text, $townMap);
    return strtr($translated, $phraseMap);
}

function buildBusSearchEn(array $bus): string
{
    $direction = (string)($bus['direction'] ?? 'from_embilipitiya');
    $parts = [
        translateToEnglishSearch($bus['destination'] ?? ''),
        translateToEnglishSearch($bus['via'] ?? ''),
        translateToEnglishSearch($bus['busName'] ?? $bus['bus_name'] ?? ''),
        (string)($bus['serviceType'] ?? $bus['service_type'] ?? ''),
        (string)($bus['operator'] ?? ''),
    ];

    // For inbound buses returning to Embilipitiya, allow searching by their departure city (before any parenthetical feeder note)
    if ($direction === 'to_embilipitiya') {
        $rawOrigin = trim((string)($bus['origin'] ?? ''));
        $baseOrigin = trim((string)preg_replace('/\s*\([^)]*\)/u', '', $rawOrigin));
        if ($baseOrigin !== '') {
            $parts[] = translateToEnglishSearch($baseOrigin);
        }
    }

    // Keep schedule-tag keywords from notes without indexing upstream/return town names ("... සිට", "... ආපසු")
    $notes = (string)($bus['notes'] ?? '');
    if ($notes !== '') {
        $tagMap = [
            'ඉරිදා හැර' => 'Except Sundays',
            'සෙනසුරාදා හැර' => 'Except Saturdays',
            'සතියේ දින' => 'Weekdays only',
            'සෙනසුරාදා පමණි' => 'Saturdays only',
            'ඉරිදා පමණි' => 'Sundays only',
            'අර්ධ සුඛෝපභෝගී' => 'Semi-Luxury Service',
            'සුඛෝපභෝගී' => 'Luxury Service',
            'තාවකාලික' => 'Temporary',
            'rotation' => 'rotation',
            'CBS' => 'CBS',
        ];
        foreach ($tagMap as $k => $v) {
            if (stripos($notes, $k) !== false) {
                $parts[] = $v;
            }
        }
    }

    return trim(preg_replace('/\s+/', ' ', implode(' ', array_filter($parts))));
}

function buildFareSearchEn(array $fare): string
{
    return trim(translateToEnglishSearch($fare['segment'] ?? ''));
}
